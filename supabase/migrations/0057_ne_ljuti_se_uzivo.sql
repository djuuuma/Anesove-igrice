-- Anesove igrice — Ne ljuti se: igra uživo (2–4 igrača, soba s kodom), rang-lista pobjeda i četiri značke.
-- Plan: docs/plan-ne-ljuti-se.md (§6, §8).
--
-- Pokreni jednom u Supabase SQL editoru, NAKON 0056 i PRIJE objave verzije s igrom uživo (push na main).
-- Starim verzijama aplikacije ne smeta. Može se pokrenuti ponovo; ako se 0047, 0052, 0054, 0055 ili 0056
-- ikad pokrenu ponovo, poslije njih pokreni i ovu (sve pišu _dostignuca_sve_mjere).
--
-- Kako radi: baza ne zna pravila igre. Čuva samo redom upisane odluke (nlj_potezi) i uz svaku svjež slučajni
-- broj, a svaki telefon iz njih računa istu partiju (src/games/ne-ljuti-se/logic/uzivo.ts). Slučajni broj se
-- izvuče tek kad je odluka upisana, pa niko ne zna unaprijed šta će pasti. Baza pazi da svako upisuje samo za
-- sebe, redom i dok partija traje.
-- Kraj: svaki telefon pošalje svoj sažetak partije. Prvi se upiše u nlj_rezultati, a ako se neki kasniji ne
-- slaže s njim, partija se ne broji nikome. Zato se i poslije prvog sažetka smije igrati do kraja: lažan
-- „kraj“ ne može nikome prekinuti partiju.
--
-- mjesta = niz od 4 (strane table): null | {"id", "ime"} | {"racunar": true}. Vlasnik sobe je strana 3.
-- sta = broj | "udari" | null (odgovori igrača), "baci", "istek", "izlaz", "povratak".

-- ---------------------------------------------------------------------------
-- Tabele
-- ---------------------------------------------------------------------------

create table if not exists public.nlj_partije (
  id uuid primary key default gen_random_uuid(),
  kod text not null check (kod ~ '^[A-Z2-9]{4}$'),
  status text not null default 'ceka' check (status in ('ceka', 'igra', 'gotova', 'prekinuta')),
  vlasnik uuid not null references public.profiles (id) on delete cascade,
  clanovi uuid[] not null,                  -- svi igrači (i oni koji su izašli iz partije), za RLS
  mjesta jsonb not null check (jsonb_typeof(mjesta) = 'array' and jsonb_array_length(mjesta) = 4),
  verzija integer not null,                 -- verzija pravila: u sobi je svima ista
  tabla text not null check (tabla ~ '^[a-z]{2,20}$'),
  cilj smallint not null check (cilj in (2, 4)),
  kutija smallint not null check (kutija in (0, 3, 6)),
  seed integer not null,
  sljedeca uuid references public.nlj_partije (id) on delete set null, -- soba za „Još jedna“
  sazetak jsonb,
  pocela_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists nlj_partije_kod_key on public.nlj_partije (kod) where status = 'ceka';
create index if not exists nlj_partije_clanovi_idx on public.nlj_partije using gin (clanovi);
create index if not exists nlj_partije_created_idx on public.nlj_partije (created_at);
create index if not exists nlj_partije_vlasnik_idx on public.nlj_partije (vlasnik);
create index if not exists nlj_partije_sljedeca_idx on public.nlj_partije (sljedeca);

create table if not exists public.nlj_potezi (
  partija uuid not null references public.nlj_partije (id) on delete cascade,
  n integer not null check (n between 1 and 5000),
  strana smallint check (strana between 0 and 3), -- ko je upisao; null kod isteka
  sta jsonb not null,
  rng integer not null,
  at timestamptz not null default clock_timestamp(),
  primary key (partija, n)
);

-- Ostaje i kad se partija obriše (partije stare preko jednog dana briše nlj_napravi).
create table if not exists public.nlj_rezultati (
  partija uuid not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  pobjeda boolean not null,
  vracene smallint not null,
  kutije smallint not null,
  mirna boolean not null,
  at timestamptz not null default now(),
  primary key (partija, user_id)
);
create index if not exists nlj_rezultati_user_idx on public.nlj_rezultati (user_id);

alter table public.nlj_partije enable row level security;
alter table public.nlj_potezi enable row level security;
alter table public.nlj_rezultati enable row level security;

-- Igrač vidi samo partije u kojima je; upisuje se samo kroz funkcije ispod.
drop policy if exists nlj_partije_select_clan on public.nlj_partije;
create policy nlj_partije_select_clan on public.nlj_partije
  for select to authenticated
  using (clanovi @> array[(select auth.uid())]);

drop policy if exists nlj_potezi_select_clan on public.nlj_potezi;
create policy nlj_potezi_select_clan on public.nlj_potezi
  for select to authenticated
  using (exists (
    select 1 from public.nlj_partije p
    where p.id = partija and p.clanovi @> array[(select auth.uid())]
  ));

drop policy if exists nlj_rezultati_select_svoje on public.nlj_rezultati;
create policy nlj_rezultati_select_svoje on public.nlj_rezultati
  for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.nlj_partije, public.nlj_potezi, public.nlj_rezultati from anon, authenticated;
grant select on public.nlj_partije, public.nlj_potezi, public.nlj_rezultati to authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['nlj_partije', 'nlj_potezi'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Pomoćne funkcije (nisu dostupne preko API-ja)
-- ---------------------------------------------------------------------------

-- Ko zove; greška ako nije prijavljen.
create or replace function public._nlj_ja(out uid uuid, out ime text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  uid := (select auth.uid());
  select p.username into ime from public.profiles p where p.id = uid;
  if uid is null or ime is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
end;
$$;

-- Strana na kojoj igrač sjedi; null ako ga nema.
create or replace function public._nlj_strana(p_mjesta jsonb, p_uid uuid)
returns smallint
language sql
immutable
set search_path = ''
as $$
  select (t.ord - 1)::smallint
  from jsonb_array_elements(p_mjesta) with ordinality t(e, ord)
  where t.e ->> 'id' = p_uid::text
$$;

create or replace function public._nlj_ljudi(p_mjesta jsonb)
returns integer
language sql
immutable
set search_path = ''
as $$
  select count(*)::integer from jsonb_array_elements(p_mjesta) e where e ->> 'id' is not null
$$;

-- Soba, upisi poslije p_od i sat servera: ovo vraća svaki poziv.
create or replace function public._nlj_out(p_id uuid, p_od integer default 0)
returns jsonb
language sql
volatile -- da se vidi i ono što je upravo upisano
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'soba', (select to_jsonb(p) - 'clanovi' - 'sazetak' from public.nlj_partije p where p.id = p_id),
    'upisi', coalesce((
      select jsonb_agg(jsonb_build_object('n', u.n, 'strana', u.strana, 'sta', u.sta, 'rng', u.rng) order by u.n)
      from public.nlj_potezi u where u.partija = p_id and u.n > p_od
    ), '[]'::jsonb),
    'sada', clock_timestamp()
  )
$$;

-- Zaključaj partiju i provjeri da je pozivalac u njoj. Pod ovom bravom se i upisuje, pa su brojevi redom.
create or replace function public._nlj_moja(p_id uuid)
returns public.nlj_partije
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.nlj_partije;
begin
  select * into p from public.nlj_partije where id = p_id for update;
  if not found or (select auth.uid()) is null or not p.clanovi @> array[(select auth.uid())] then
    raise exception 'nlj_nema_sobe' using errcode = 'P0001';
  end if;
  return p;
end;
$$;

-- Dodaj upis. Pozivalac drži bravu na partiji.
create or replace function public._nlj_upisi(p_id uuid, p_strana smallint, p_sta jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.nlj_potezi (partija, n, strana, sta, rng)
  select p_id, coalesce(max(u.n), 0) + 1, p_strana, p_sta, floor(random() * 2147483647)::integer
  from public.nlj_potezi u where u.partija = p_id
$$;

-- Izađi iz svega osim p_osim (ili samo iz p_samo): svoja soba koja čeka se otkazuje, a u započetoj partiji
-- dalje igra računar.
create or replace function public._nlj_napusti(p_uid uuid, p_osim uuid, p_samo uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.nlj_partije;
  s smallint;
begin
  for p in
    select * from public.nlj_partije
    where clanovi @> array[p_uid] and status in ('ceka', 'igra') and id is distinct from p_osim
      and (p_samo is null or id = p_samo)
    order by id
    for update
  loop
    s := public._nlj_strana(p.mjesta, p_uid);
    if p.status = 'igra' then
      if (select u.sta from public.nlj_potezi u
          where u.partija = p.id and u.strana = s and u.sta in ('"izlaz"', '"povratak"')
          order by u.n desc limit 1) is distinct from '"izlaz"'::jsonb then
        perform public._nlj_upisi(p.id, s, '"izlaz"');
      end if;
    elsif p.vlasnik = p_uid then
      update public.nlj_partije set status = 'prekinuta', updated_at = now() where id = p.id;
    else
      update public.nlj_partije set
        mjesta = jsonb_set(mjesta, array[s::text], 'null'),
        clanovi = array_remove(clanovi, p_uid),
        updated_at = now()
      where id = p.id;
    end if;
  end loop;
end;
$$;

-- Nova soba s vlasnikom na strani 3.
create or replace function public._nlj_nova(p_uid uuid, p_ime text, p_verzija integer, p_tabla text, p_cilj integer, p_kutija integer)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  slova constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  k text;
  nova uuid;
begin
  perform public._nlj_napusti(p_uid, null);
  delete from public.nlj_partije where created_at < now() - interval '1 day';
  update public.nlj_partije set status = 'prekinuta', updated_at = now()
  where status = 'ceka' and created_at < now() - interval '30 minutes';

  perform pg_advisory_xact_lock(hashtext('nlj_kod'));
  for pokusaj in 1..50 loop
    select string_agg(substr(slova, 1 + floor(random() * length(slova))::integer, 1), '') into k from generate_series(1, 4);
    exit when not exists (select 1 from public.nlj_partije where kod = k and status = 'ceka');
    k := null;
  end loop;
  if k is null then raise exception 'nlj_nema_koda' using errcode = 'P0001'; end if;

  insert into public.nlj_partije (kod, vlasnik, clanovi, mjesta, verzija, tabla, cilj, kutija, seed)
  values (k, p_uid, array[p_uid], jsonb_build_array(null, null, null, jsonb_build_object('id', p_uid, 'ime', p_ime)),
          p_verzija, p_tabla, p_cilj, p_kutija, floor(random() * 2147483647)::integer)
  returning id into nova;
  return nova;
end;
$$;

-- Sjedni: prvo prekoputa vlasnika, pa sa strane; kad praznih nema, umjesto računara.
create or replace function public._nlj_sjedni(p public.nlj_partije, p_uid uuid, p_ime text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  s integer;
begin
  select t.s into s
  from unnest(array[1, 0, 2]) with ordinality t(s, red)
  where p.mjesta -> t.s ->> 'id' is null
  order by (p.mjesta -> t.s) <> 'null'::jsonb, t.red
  limit 1;
  if s is null then raise exception 'nlj_puna' using errcode = 'P0001'; end if;
  perform public._nlj_napusti(p_uid, p.id);
  update public.nlj_partije set
    mjesta = jsonb_set(mjesta, array[s::text], jsonb_build_object('id', p_uid, 'ime', p_ime)),
    clanovi = clanovi || p_uid,
    updated_at = now()
  where id = p.id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Soba
-- ---------------------------------------------------------------------------

create or replace function public.nlj_napravi(p_verzija integer, p_tabla text, p_cilj integer, p_kutija integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  ja record;
begin
  select * into ja from public._nlj_ja();
  return public._nlj_out(public._nlj_nova(ja.uid, ja.ime, p_verzija, p_tabla, p_cilj, p_kutija));
end;
$$;

-- Uđi u sobu s kodom. Ponovni ulazak samo vrati stanje.
create or replace function public.nlj_udji(p_kod text, p_verzija integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  ja record;
  p public.nlj_partije;
begin
  select * into ja from public._nlj_ja();
  select * into p from public.nlj_partije
  where kod = upper(trim(coalesce(p_kod, ''))) and status = 'ceka' and created_at > now() - interval '30 minutes'
  for update;
  if not found then raise exception 'nlj_nema_sobe' using errcode = 'P0001'; end if;
  if p.verzija is distinct from p_verzija then raise exception 'nlj_verzija' using errcode = 'P0001'; end if;
  if not p.clanovi @> array[ja.uid] then perform public._nlj_sjedni(p, ja.uid, ja.ime); end if;
  return public._nlj_out(p.id);
end;
$$;

-- Vlasnik na slobodno mjesto stavi računar ili ga makne.
create or replace function public.nlj_racunar(p_id uuid, p_strana integer, p_ima boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.nlj_partije := public._nlj_moja(p_id);
begin
  if p.vlasnik <> (select auth.uid()) then raise exception 'nlj_nisi_vlasnik' using errcode = 'P0001'; end if;
  if p.status = 'ceka' and p_strana between 0 and 2 and p.mjesta -> p_strana ->> 'id' is null then
    update public.nlj_partije set
      mjesta = jsonb_set(mjesta, array[p_strana::text], case when p_ima then '{"racunar": true}'::jsonb else 'null'::jsonb end),
      updated_at = now()
    where id = p_id;
  end if;
  return public._nlj_out(p_id);
end;
$$;

create or replace function public.nlj_pocni(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.nlj_partije := public._nlj_moja(p_id);
begin
  if p.vlasnik <> (select auth.uid()) then raise exception 'nlj_nisi_vlasnik' using errcode = 'P0001'; end if;
  if p.status = 'ceka' then
    if public._nlj_ljudi(p.mjesta) < 2 then raise exception 'nlj_malo_igraca' using errcode = 'P0001'; end if;
    update public.nlj_partije set status = 'igra', pocela_at = clock_timestamp(), updated_at = now() where id = p_id;
  end if;
  return public._nlj_out(p_id);
end;
$$;

-- Izađi iz sobe ili partije. U partiji dalje igra računar, a igrač se može vratiti (nlj_vrati).
create or replace function public.nlj_izadji(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ja record;
begin
  select * into ja from public._nlj_ja();
  perform public._nlj_napusti(ja.uid, null, p_id);
end;
$$;

-- „Još jedna“: prvi koji pozove napravi novu sobu s istim postavkama, a ostali u nju uđu.
create or replace function public.nlj_opet(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  ja record;
  p public.nlj_partije := public._nlj_moja(p_id);
  nova public.nlj_partije;
  nid uuid;
begin
  select * into ja from public._nlj_ja();
  select * into nova from public.nlj_partije
  where id = p.sljedeca and status = 'ceka' and created_at > now() - interval '30 minutes'
  for update;
  if found then
    if not nova.clanovi @> array[ja.uid] then perform public._nlj_sjedni(nova, ja.uid, ja.ime); end if;
    return public._nlj_out(nova.id);
  end if;
  nid := public._nlj_nova(ja.uid, ja.ime, p.verzija, p.tabla, p.cilj, p.kutija);
  update public.nlj_partije set sljedeca = nid, updated_at = now() where id = p_id;
  return public._nlj_out(nid);
end;
$$;

-- ---------------------------------------------------------------------------
-- Partija
-- ---------------------------------------------------------------------------

-- Moja zadnja soba ili partija, ako još traje (i kad sam iz partije izašao); inače null.
create or replace function public.nlj_moja()
returns jsonb
language sql
volatile
security definer
set search_path = ''
as $$
  select public._nlj_out(p.id)
  from (
    select * from public.nlj_partije x
    where x.clanovi @> array[(select auth.uid())] and x.status <> 'prekinuta'
    order by x.created_at desc
    limit 1
  ) p
  where (p.status = 'ceka' and p.created_at > now() - interval '30 minutes')
     or (p.status = 'igra' and coalesce(
           (select max(u.at) from public.nlj_potezi u where u.partija = p.id), p.pocela_at) > now() - interval '2 hours')
$$;

create or replace function public.nlj_stanje(p_id uuid, p_od integer default 0)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.nlj_partije where id = p_id and clanovi @> array[(select auth.uid())]) then
    raise exception 'nlj_nema_sobe' using errcode = 'P0001';
  end if;
  return public._nlj_out(p_id, p_od);
end;
$$;

-- Moja odluka kao upis broj p_n. Ako taj broj već postoji, ne upiše se ništa i vrati se ono što je tamo.
create or replace function public.nlj_potez(p_id uuid, p_n integer, p_sta jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.nlj_partije := public._nlj_moja(p_id);
  sta jsonb := coalesce(p_sta, 'null'::jsonb);
begin
  if sta not in ('"baci"', '"udari"', 'null') and sta::text !~ '^[0-9]{1,3}$' then
    raise exception 'nlj_los_potez' using errcode = '22023';
  end if;
  if p.status in ('igra', 'gotova') and p_n = (select coalesce(max(u.n), 0) + 1 from public.nlj_potezi u where u.partija = p_id) then
    perform public._nlj_upisi(p_id, public._nlj_strana(p.mjesta, (select auth.uid())), sta);
  end if;
  return public._nlj_out(p_id, p_n - 1);
end;
$$;

-- Na odluku broj p_n se čekalo bar 20 sekundi: odlučuje računar. Javlja bilo ko iz partije.
create or replace function public.nlj_istek(p_id uuid, p_n integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.nlj_partije := public._nlj_moja(p_id);
  zadnji integer;
  kad timestamptz;
begin
  select u.n, u.at into zadnji, kad from public.nlj_potezi u where u.partija = p_id order by u.n desc limit 1;
  if p.status in ('igra', 'gotova') and p_n = coalesce(zadnji, 0) + 1
     and coalesce(kad, p.pocela_at) <= clock_timestamp() - interval '20 seconds' then
    perform public._nlj_upisi(p_id, null, '"istek"');
  end if;
  return public._nlj_out(p_id, p_n - 1);
end;
$$;

-- Ponovo igram svoje figure.
create or replace function public.nlj_vrati(p_id uuid, p_od integer default 0)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.nlj_partije := public._nlj_moja(p_id);
  s smallint := public._nlj_strana(p.mjesta, (select auth.uid()));
begin
  if p.status = 'igra' and not exists (
    select 1 from public.nlj_potezi u
    where u.partija = p_id and u.strana = s and u.sta = '"povratak"' and u.at > clock_timestamp() - interval '5 seconds'
  ) then
    perform public._nlj_upisi(p_id, s, '"povratak"');
  end if;
  return public._nlj_out(p_id, p_od);
end;
$$;

-- Sažetak partije s jednog telefona (logic/uzivo.ts → sazetak):
-- {"kraj": "kraj" | "prekid", "igraci": [{"strana", "pobjeda", "vracene", "kutije", "mirna"}, …]}.
-- Broji se samo ako su bar dvoje ljudi zaista igrali (bar 5 svojih odluka), da se pobjede ne skupljaju s praznim nalogom.
create or replace function public.nlj_kraj(p_id uuid, p_sazetak jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.nlj_partije := public._nlj_moja(p_id);
  igrali smallint[];
begin
  if p_sazetak ->> 'kraj' = 'prekid' then
    -- niko više ne igra; dok ima novih upisa, to nije tačno
    if p.status = 'igra' and not exists (
      select 1 from public.nlj_potezi u where u.partija = p_id and u.at > clock_timestamp() - interval '60 seconds'
    ) then
      update public.nlj_partije set status = 'prekinuta', updated_at = now() where id = p_id;
    end if;
    return;
  end if;

  if p.status = 'gotova' then
    if p.sazetak is distinct from p_sazetak then delete from public.nlj_rezultati where partija = p_id; end if;
    return;
  end if;
  if p.status <> 'igra' then return; end if;

  if p_sazetak ->> 'kraj' is distinct from 'kraj'
     or jsonb_typeof(p_sazetak -> 'igraci') is distinct from 'array'
     or exists (
       select 1 from jsonb_array_elements(p_sazetak -> 'igraci') e
       where jsonb_typeof(e -> 'strana') is distinct from 'number'
          or jsonb_typeof(e -> 'pobjeda') is distinct from 'boolean'
          or jsonb_typeof(e -> 'mirna') is distinct from 'boolean'
          or coalesce(e ->> 'vracene', '') !~ '^[0-9]{1,3}$'
          or coalesce(e ->> 'kutije', '') !~ '^[0-9]{1,3}$')
     -- tačno ljudi iz ove partije, svaki jednom, i najviše jedan pobjednik
     or (select array_agg((e ->> 'strana')::numeric order by (e ->> 'strana')::numeric)
         from jsonb_array_elements(p_sazetak -> 'igraci') e)
        is distinct from
        (select array_agg((t.ord - 1)::numeric order by t.ord)
         from jsonb_array_elements(p.mjesta) with ordinality t(e, ord) where t.e ->> 'id' is not null)
     or (select count(*) from jsonb_array_elements(p_sazetak -> 'igraci') e where (e ->> 'pobjeda')::boolean) > 1
  then
    raise exception 'nlj_los_sazetak' using errcode = '22023';
  end if;

  select array_agg(x.strana) into igrali from (
    select u.strana from public.nlj_potezi u
    where u.partija = p_id and u.strana is not null and u.sta not in ('"izlaz"', '"povratak"')
    group by u.strana having count(*) >= 5
  ) x;
  update public.nlj_partije set status = 'gotova', sazetak = p_sazetak, updated_at = now() where id = p_id;
  if cardinality(igrali) >= 2 then
    insert into public.nlj_rezultati (partija, user_id, pobjeda, vracene, kutije, mirna)
    select p_id, (p.mjesta -> (e ->> 'strana')::integer ->> 'id')::uuid, (e ->> 'pobjeda')::boolean,
           (e ->> 'vracene')::smallint, (e ->> 'kutije')::smallint,
           (e ->> 'mirna')::boolean and (e ->> 'pobjeda')::boolean and p.cilj = 4
    from jsonb_array_elements(p_sazetak -> 'igraci') e
    where (e ->> 'strana')::smallint = any (igrali)
      -- nalog je u međuvremenu mogao biti obrisan
      and exists (select 1 from public.profiles pr where pr.id = (p.mjesta -> (e ->> 'strana')::integer ->> 'id')::uuid)
    on conflict do nothing;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Rang-lista: pobjede uživo
-- ---------------------------------------------------------------------------

create or replace function public.get_nlj_leaderboard(p_limit integer default 50)
returns table (rank bigint, user_id uuid, username text, pobjede integer, achieved_at timestamptz)
language sql
stable
security definer -- namjerno: igrač inače vidi samo svoje rezultate; vraćaju se samo zbirovi
set search_path = ''
as $$
  with r as (
    select x.user_id, count(*)::integer as pobjede, max(x.at) as achieved_at
    from public.nlj_rezultati x
    where x.pobjeda and not exists (select 1 from public.skriveni_nalozi h where h.user_id = x.user_id)
    group by x.user_id
  )
  select rank() over (order by r.pobjede desc)::bigint, r.user_id, pr.username, r.pobjede, r.achieved_at
  from r join public.profiles pr on pr.id = r.user_id
  where (select auth.uid()) is not null
  order by r.pobjede desc, r.achieved_at asc, r.user_id
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

create or replace function public.get_my_nlj_pobjede()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.nlj_rezultati x where x.pobjeda and x.user_id = (select auth.uid());
$$;

-- ---------------------------------------------------------------------------
-- Značke (0047): računa ih baza iz partija uživo. Tekst je u aplikaciji.
-- ---------------------------------------------------------------------------

insert into public.dostignuca_spisak (id, redoslijed, izvor, pragovi, manje, granica, tajna) values
  ('ne-ljuti-se.pobjede',      46, 'baza', '{5,25,100}',          false, null, false),
  ('ne-ljuti-se.vracene',      47, 'baza', '{25,150,600}',        false, null, false),
  ('ne-ljuti-se.kutije',       48, 'baza', '{25,150,600}',        false, null, false),
  ('ne-ljuti-se.mirna',        49, 'baza', '{1}',                 false, null, false)
on conflict (id) do update set
  redoslijed = excluded.redoslijed, izvor = excluded.izvor, pragovi = excluded.pragovi,
  manje = excluded.manje, granica = excluded.granica, tajna = excluded.tajna;

create or replace function public._nlj_mjere(p_uid uuid)
returns table (id text, vrijednost bigint)
language sql
stable
set search_path = ''
as $$
  select m.id, m.vrijednost
  from (
    select count(*) filter (where r.pobjeda) as pobjede, coalesce(sum(r.vracene), 0)::bigint as vracene,
           coalesce(sum(r.kutije), 0)::bigint as kutije, count(*) filter (where r.mirna) as mirne
    from public.nlj_rezultati r where r.user_id = p_uid
  ) z
  cross join lateral (values
    ('ne-ljuti-se.pobjede', z.pobjede), ('ne-ljuti-se.vracene', z.vracene),
    ('ne-ljuti-se.kutije', z.kutije), ('ne-ljuti-se.mirna', z.mirne)
  ) m(id, vrijednost);
$$;

-- Kao u 0056, uz _nlj_mjere.
create or replace function public._dostignuca_sve_mjere(p_uid uuid, p_od timestamptz)
returns table (id text, vrijednost bigint)
language sql
stable
set search_path = ''
as $$
  select m.id, m.vrijednost
  from public._dostignuca_mjere(p_uid, p_od) m
  join public.dostignuca_spisak s on s.id = m.id and s.izvor = 'baza'
  where m.vrijednost is not null
  union all
  select m.id, m.vrijednost
  from public._sudoku_mjere(p_uid) m
  join public.dostignuca_spisak s on s.id = m.id and s.izvor = 'baza'
  union all
  select m.id, m.vrijednost
  from public._klikeri_mjere(p_uid) m
  join public.dostignuca_spisak s on s.id = m.id and s.izvor = 'baza'
  union all
  select m.id, m.vrijednost
  from public._sevdah_mjere(p_uid) m
  join public.dostignuca_spisak s on s.id = m.id and s.izvor = 'baza'
  union all
  select m.id, m.vrijednost
  from public._cuvari_mjere(p_uid) m
  join public.dostignuca_spisak s on s.id = m.id and s.izvor = 'baza'
  union all
  select m.id, m.vrijednost
  from public._nlj_mjere(p_uid) m
  join public.dostignuca_spisak s on s.id = m.id and s.izvor = 'baza'
  union all
  select g.id, g.vrijednost::bigint
  from public.dostignuca_mjere_igre g
  join public.dostignuca_spisak s on s.id = g.id and s.izvor = 'igra'
  where g.user_id = p_uid;
$$;

-- ---------------------------------------------------------------------------
-- Prava
-- ---------------------------------------------------------------------------

revoke execute on function
  public._nlj_ja(), public._nlj_strana(jsonb, uuid), public._nlj_ljudi(jsonb), public._nlj_out(uuid, integer),
  public._nlj_moja(uuid), public._nlj_upisi(uuid, smallint, jsonb), public._nlj_napusti(uuid, uuid, uuid),
  public._nlj_nova(uuid, text, integer, text, integer, integer),
  public._nlj_sjedni(public.nlj_partije, uuid, text), public._nlj_mjere(uuid),
  public._dostignuca_sve_mjere(uuid, timestamptz)
from public, anon, authenticated;

revoke execute on function
  public.nlj_napravi(integer, text, integer, integer), public.nlj_udji(text, integer),
  public.nlj_racunar(uuid, integer, boolean), public.nlj_pocni(uuid), public.nlj_izadji(uuid), public.nlj_opet(uuid),
  public.nlj_moja(), public.nlj_stanje(uuid, integer), public.nlj_potez(uuid, integer, jsonb),
  public.nlj_istek(uuid, integer), public.nlj_vrati(uuid, integer), public.nlj_kraj(uuid, jsonb),
  public.get_nlj_leaderboard(integer), public.get_my_nlj_pobjede()
from public, anon;
grant execute on function
  public.nlj_napravi(integer, text, integer, integer), public.nlj_udji(text, integer),
  public.nlj_racunar(uuid, integer, boolean), public.nlj_pocni(uuid), public.nlj_izadji(uuid), public.nlj_opet(uuid),
  public.nlj_moja(), public.nlj_stanje(uuid, integer), public.nlj_potez(uuid, integer, jsonb),
  public.nlj_istek(uuid, integer), public.nlj_vrati(uuid, integer), public.nlj_kraj(uuid, jsonb),
  public.get_nlj_leaderboard(integer), public.get_my_nlj_pobjede()
to authenticated;
