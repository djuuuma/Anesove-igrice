-- Anesove igrice — profil igrača i dostignuća (značke). Plan: docs/plan-dostignuca.md (§9).
--
-- Pokreni jednom u Supabase SQL editoru. Sistem ostaje ISKLJUČEN (dostignuca_postavke.pocetak je
-- null): provjera nikome ništa ne broji osim skrivenim nalozima (proba, npr. „tester“), pa se
-- migracija smije primijeniti prije objave. Uključuje ga tek `…_dostignuca_on.sql` pri objavi
-- (postavi pocetak = now(); od tog trenutka svi kreću od nule).
-- Starim verzijama aplikacije ne smeta: samo nove kolone, tabele i funkcije.
-- Može se pokrenuti ponovo: spisak znački se ažurira, otključane značke i avatari ostaju.
--
-- Šta dodaje:
--  * profiles: avatar (ikonica ili null = slovo imena), avatar_boja, okvir (null = auto);
--    mijenja se samo preko profil_uredi().
--  * dostignuca_postavke (jedan red): pocetak, igre (kartice početnog ekrana za „Svestrani“).
--  * dostignuca_spisak: sve značke (pragovi, izvor, smjer, granica, tajna). Imena su u aplikaciji.
--  * dostignuca: otključani stepeni (1 bronza, 2 srebro, 3 zlato; podvig i tajna imaju samo 1).
--  * dostignuca_mjere_igre: najveće vrijednosti koje su javile igre (izvor 'igra').
--  * RPC-ovi (samo prijavljeni): dostignuca_provjeri, dostignuca_javi, profil, profil_uredi, avatari.
--
-- Bodovi: bronza 10, srebro 25, zlato 50, podvig i tajna 25. Nivo n traži 5·(n−1)·(n+2) bodova.
-- Okvir avatara: bronzani od nivoa 5, srebrni od 8, zlatni od 11, zlatni sa sjajem od 14.
-- Isto računa src/lib/dostignuca.ts (Vitest) — mijenjati zajedno.

-- ---------------------------------------------------------------------------
-- Avatar na profilu
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column if not exists avatar text,
  add column if not exists avatar_boja text,
  add column if not exists okvir smallint;

alter table public.profiles drop constraint if exists profiles_avatar_check;
alter table public.profiles add constraint profiles_avatar_check
  check (avatar in ('fildzan', 'dzezva', 'sebilj', 'most', 'golub', 'tramvaj', 'lopta', 'macka', 'zvijezda'));
alter table public.profiles drop constraint if exists profiles_avatar_boja_check;
alter table public.profiles add constraint profiles_avatar_boja_check
  check (avatar_boja in ('plava', 'ljubicasta', 'petrolej', 'zelena', 'bakar', 'crvena', 'oker', 'grafit'));
alter table public.profiles drop constraint if exists profiles_okvir_check;
alter table public.profiles add constraint profiles_okvir_check check (okvir between 0 and 4);

-- ---------------------------------------------------------------------------
-- Tabele
-- ---------------------------------------------------------------------------

create table if not exists public.dostignuca_postavke (
  jedan boolean primary key default true check (jedan),
  -- null = sistem isključen; inače se broji samo ono poslije ovog trenutka (osim napretka, §2)
  pocetak timestamptz,
  -- kartice početnog ekrana; „Svestrani“ traži bar jednu partiju u svakoj (mod se broji kao igra)
  igre text[] not null default '{}'
);

insert into public.dostignuca_postavke (jedan, igre)
values (true, array['slozi', 'sestoboj', 'soliter', 'block-escape', 'cuvari-carsije', 'ludi-spust'])
on conflict (jedan) do update set igre = (
  select array_agg(x order by x)
  from (select unnest(public.dostignuca_postavke.igre) union select unnest(excluded.igre)) t (x)
);

create table if not exists public.dostignuca_spisak (
  id text primary key check (id ~ '^[a-z0-9-]{1,40}\.[a-z0-9-]{1,40}$'),
  redoslijed smallint not null,
  -- 'baza' = računa _dostignuca_mjere(); 'igra' = javlja igra (dostignuca_javi)
  izvor text not null check (izvor in ('baza', 'igra')),
  -- 1 prag = podvig ili tajna (jedna značka), 3 praga = bronza, srebro, zlato
  pragovi integer[] not null check (cardinality(pragovi) in (1, 3)),
  -- true = manja vrijednost je bolja (vrijeme); stepen se dobije kad je vrijednost ispod praga
  manje boolean not null default false,
  -- najveća vrijednost koju igra smije javiti (samo izvor 'igra')
  granica integer check (granica > 0),
  tajna boolean not null default false,
  check ((izvor = 'igra') = (granica is not null))
);

insert into public.dostignuca_spisak (id, redoslijed, izvor, pragovi, manje, granica, tajna) values
  ('slozi.bodovi',              1, 'baza', '{10000,30000,60000}', false, null, false),
  ('slozi.partije',             2, 'baza', '{10,50,200}',         false, null, false),
  ('slozi.kombo',               3, 'igra', '{3,5,8}',             false, 30,   false),
  ('slozi.cista-tabla',         4, 'igra', '{1}',                 false, 1,    false),
  ('sestoboj.pobjede',          5, 'baza', '{1,10,30}',           false, null, false),
  ('sestoboj.niz',              6, 'baza', '{3,5,10}',            false, null, false),
  ('sestoboj.protivnici',       7, 'baza', '{2,4,7}',             false, null, false),
  ('sestoboj.rijec',            8, 'igra', '{8,10,12}',           false, 12,   false),
  ('sestoboj.grupa',            9, 'baza', '{1}',                 false, null, false),
  ('sestoboj.skocko',          10, 'igra', '{1}',                 false, 1,    false),
  ('sestoboj.moj-broj',        11, 'igra', '{1}',                 false, 1,    false),
  ('soliter.pobjede',          12, 'baza', '{1,10,50}',           false, null, false),
  ('soliter.munja',            13, 'baza', '{300000,180000,90000}', true, null, false),
  ('soliter-spider.etape',     14, 'igra', '{1,3,5}',             false, 8,    false),
  ('soliter.bez-ponistavanja', 15, 'igra', '{1}',                 false, 1,    false),
  ('block-escape.nivoi',       16, 'baza', '{20,60,100}',         false, null, false),
  ('block-escape.zvijezde',    17, 'baza', '{30,150,300}',        false, null, false),
  ('cuvari-carsije.medalje',   18, 'baza', '{1,4,9}',             false, null, false),
  ('cuvari-carsije.talas',     19, 'baza', '{25,50,75}',          false, null, false),
  ('cuvari-carsije.tesko',     20, 'baza', '{1}',                 false, null, false),
  ('ludi-spust.nivoi',         21, 'igra', '{10,30,50}',          false, 100,  false),
  ('ludi-spust.zvjezdice',     22, 'igra', '{30,90,150}',         false, 300,  false),
  ('ludi-spust.garaza',        23, 'igra', '{1}',                 false, 1,    false),
  ('zajednicko.dani',          24, 'baza', '{3,7,30}',            false, null, false),
  ('zajednicko.partije',       25, 'baza', '{50,250,1000}',       false, null, false),
  ('zajednicko.svestrani',     26, 'baza', '{1}',                 false, null, false),
  ('tajno.nocna-ptica',        27, 'baza', '{1}',                 false, null, true),
  ('tajno.docek',              28, 'baza', '{1}',                 false, null, true),
  ('tajno.za-dlaku',           29, 'baza', '{1}',                 false, null, true),
  ('tajno.ne-predaje-se',      30, 'baza', '{1}',                 false, null, true)
on conflict (id) do update set
  redoslijed = excluded.redoslijed, izvor = excluded.izvor, pragovi = excluded.pragovi,
  manje = excluded.manje, granica = excluded.granica, tajna = excluded.tajna;

create table if not exists public.dostignuca (
  user_id uuid not null references public.profiles (id) on delete cascade,
  id text not null references public.dostignuca_spisak (id),
  stepen smallint not null check (stepen between 1 and 3),
  achieved_at timestamptz not null default now(),
  primary key (user_id, id, stepen)
);
create index if not exists dostignuca_id_stepen_idx on public.dostignuca (id, stepen);

create table if not exists public.dostignuca_mjere_igre (
  user_id uuid not null references public.profiles (id) on delete cascade,
  id text not null references public.dostignuca_spisak (id),
  vrijednost integer not null check (vrijednost >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Pozivi dostignuca_javi (ograničenje: 20 u minuti); stariji od sat se brišu.
create table if not exists public.dostignuca_javljanja (
  user_id uuid not null references public.profiles (id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists dostignuca_javljanja_user_at_idx on public.dostignuca_javljanja (user_id, at);

-- Klijent ne čita ni ne piše ove tabele direktno: sve ide preko funkcija ispod.
alter table public.dostignuca_postavke enable row level security;
alter table public.dostignuca_spisak enable row level security;
alter table public.dostignuca enable row level security;
alter table public.dostignuca_mjere_igre enable row level security;
alter table public.dostignuca_javljanja enable row level security;
revoke all on public.dostignuca_postavke, public.dostignuca_spisak, public.dostignuca,
  public.dostignuca_mjere_igre, public.dostignuca_javljanja from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Pravila (privatno)
-- ---------------------------------------------------------------------------

-- Od kada se igraču broji: pocetak, ili za skriveni nalog dok je sistem isključen sve (proba).
-- null = ne broji se ništa.
create or replace function public._dostignuca_pocetak(p_uid uuid)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select case
    when s.pocetak is not null then s.pocetak
    when exists (select 1 from public.skriveni_nalozi h where h.user_id = p_uid) then '-infinity'::timestamptz
  end
  from public.dostignuca_postavke s;
$$;

-- Moje završene partije Slagalice s ishodom, po pravilima statistike (0042): poraz = izgubio na
-- bodove, predao ili izašao iz grupe; neriješeno = bez pobjednika (ili dijeljeno prvo mjesto);
-- protivnikova predaja, prekinuta grupa i partija sa skrivenim igračem se ne broje (nema reda).
create or replace function public._sestoboj_ishodi(p_uid uuid)
returns table (ishod text, kraj timestamptz, red text, protivnici uuid[], razlika integer, igraca integer)
language sql
stable
set search_path = ''
as $$
  select t.ishod, t.kraj, t.red, t.protivnici, t.razlika, t.igraca
  from (
    select
      case
        when d.forfeit_by = p_uid then 'poraz'
        when d.forfeit_by is not null then null
        when d.winner = p_uid then 'pobjeda'
        when d.winner is not null then 'poraz'
        else 'nerijeseno'
      end as ishod,
      d.updated_at as kraj,
      'd' || d.id::text as red,
      array[case when d.p1 = p_uid then d.p2 else d.p1 end] as protivnici,
      abs(d.p1_score - d.p2_score) as razlika,
      2 as igraca
    from public.duels d
    where d.status = 'finished'
      and p_uid in (d.p1, d.p2)
      and not exists (select 1 from public.skriveni_nalozi h where h.user_id in (d.p1, d.p2))
    union all
    select
      case
        when ja.e is null then null
        when coalesce((ja.e ->> 'left')::boolean, false) then 'poraz'
        when g.ended_early then null
        when g.winner = p_uid then 'pobjeda'
        when g.winner is not null then 'poraz'
        when coalesce((ja.e ->> 'score')::integer, 0) >= (
          select max((x ->> 'score')::integer)
          from jsonb_array_elements(g.igraci) x
          where not coalesce((x ->> 'left')::boolean, false)
        ) then 'nerijeseno'
        else 'poraz'
      end,
      g.updated_at,
      'g' || g.id::text,
      array_remove(g.clanovi, p_uid),
      null::integer,
      cardinality(g.clanovi)
    from public.grupe g
    left join lateral (
      select e from jsonb_array_elements(g.igraci) e where e ->> 'id' = p_uid::text limit 1
    ) ja on true
    where g.status = 'finished'
      and p_uid = any (g.clanovi)
      and not exists (select 1 from public.skriveni_nalozi h where h.user_id = any (g.clanovi))
  ) t
  where t.ishod is not null;
$$;

-- Trenutna vrijednost svake mjere s izvorom 'baza' (null = još ništa), od trenutka p_od.
-- Napredak Block Escapea i Čuvara čaršije se broji cijeli, bez obzira na vrijeme (O13).
create or replace function public._dostignuca_mjere(p_uid uuid, p_od timestamptz)
returns table (id text, vrijednost bigint)
language sql
stable
set search_path = ''
as $$
  with
  sc as (
    select s.game_id, s.score, s.duration_ms, (s.created_at at time zone 'Europe/Sarajevo') as lokalno
    from public.scores s
    where s.user_id = p_uid and s.created_at >= p_od
  ),
  ish as (
    select i.* from public._sestoboj_ishodi(p_uid) i where i.kraj >= p_od
  ),
  redom as (
    select
      i.ishod,
      -- niz pobjeda = pobjede s istim brojem ne-pobjeda prije sebe
      sum(case when i.ishod = 'pobjeda' then 0 else 1 end) over w as grupa_niza,
      count(*) over w5 as prije,
      sum(case when i.ishod = 'poraz' then 1 else 0 end) over w5 as porazi_prije
    from ish i
    window w as (order by i.kraj, i.red),
           w5 as (order by i.kraj, i.red rows between 5 preceding and 1 preceding)
  ),
  dani as (
    select distinct s.lokalno::date as dan from sc s
  ),
  igre as (
    select unnest(p.igre) as igra from public.dostignuca_postavke p
  ),
  be as (
    select count(*) as nivoi, sum(b.stars) as zvijezde
    from public.block_escape_progress b where b.user_id = p_uid
  ),
  cc as (
    select
      sum(c.lako::integer + c.srednje::integer + c.tesko::integer) as medalje,
      max(c.talas) as talas,
      count(*) filter (where c.tesko) as tesko
    from public.cuvari_carsije_progress c where c.user_id = p_uid
  )
  select 'slozi.bodovi', (select max(s.score) from sc s where s.game_id = 'slozi')::bigint
  union all
  select 'slozi.partije', (select count(*) from sc s where s.game_id = 'slozi')
  union all
  select 'sestoboj.pobjede',
    (select count(*) from public._sestoboj_pobjede() w where w.user_id = p_uid and w.won_at >= p_od)
  union all
  select 'sestoboj.niz',
    (select max(n) from (select count(*) as n from redom r where r.ishod = 'pobjeda' group by r.grupa_niza) x)
  union all
  select 'sestoboj.protivnici',
    (select count(distinct p) from ish i cross join unnest(i.protivnici) p where i.ishod = 'pobjeda')
  union all
  select 'sestoboj.grupa',
    (select count(*) from ish i where i.ishod = 'pobjeda' and i.red like 'g%' and i.igraca >= 3)
  union all
  select 'soliter.pobjede',
    (select count(*) from sc s where s.game_id in ('soliter', 'soliter-tri') and s.score >= 1000)
  union all
  select 'soliter.munja',
    (select min(s.duration_ms) from sc s where s.game_id in ('soliter', 'soliter-tri') and s.score >= 1000)::bigint
  union all
  select 'block-escape.nivoi', (select be.nivoi from be)
  union all
  select 'block-escape.zvijezde', (select coalesce(be.zvijezde, 0) from be)::bigint
  union all
  select 'cuvari-carsije.medalje', (select coalesce(cc.medalje, 0) from cc)::bigint
  union all
  select 'cuvari-carsije.talas', (select coalesce(cc.talas, 0) from cc)::bigint
  union all
  select 'cuvari-carsije.tesko', (select cc.tesko from cc)
  union all
  select 'zajednicko.dani',
    (select max(n) from (
       select count(*) as n
       from (select d.dan, d.dan - (row_number() over (order by d.dan))::integer as grupa from dani d) x
       group by x.grupa
     ) y)
  union all
  select 'zajednicko.partije',
    -- bez igara koje upisuju rezultat po nivou (statsUnit u aplikaciji): Block Escape
    (select count(*) from sc s where s.game_id <> 'block-escape')
  union all
  select 'zajednicko.svestrani',
    (select case when count(*) > 0 and bool_and(exists (
       select 1 from sc s where s.game_id = g.igra or s.game_id like g.igra || '-%'
     )) then 1 else 0 end from igre g)::bigint
  union all
  select 'tajno.nocna-ptica',
    (select count(*) from sc s where extract(hour from s.lokalno) between 1 and 4)
  union all
  select 'tajno.docek',
    (select count(*) from sc s where to_char(s.lokalno, 'MM-DD HH24') in ('12-31 23', '01-01 00'))
  union all
  select 'tajno.za-dlaku',
    (select count(*) from ish i where i.ishod = 'pobjeda' and i.red like 'd%' and i.razlika = 1)
  union all
  select 'tajno.ne-predaje-se',
    (select count(*) from redom r where r.ishod = 'pobjeda' and r.prije = 5 and r.porazi_prije = 5);
$$;

-- Sve mjere igrača: iz baze (od p_od) i one koje su javile igre.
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
  select g.id, g.vrijednost::bigint
  from public.dostignuca_mjere_igre g
  join public.dostignuca_spisak s on s.id = g.id and s.izvor = 'igra'
  where g.user_id = p_uid;
$$;

-- Stepeni koje igrač sada zaslužuje (otključani ili ne).
create or replace function public._dostignuca_zasluzeno(p_uid uuid, p_od timestamptz)
returns table (id text, stepen smallint)
language sql
stable
set search_path = ''
as $$
  select s.id, k.stepen::smallint
  from public.dostignuca_spisak s
  join public._dostignuca_sve_mjere(p_uid, p_od) m on m.id = s.id
  cross join lateral generate_subscripts(s.pragovi, 1) k (stepen)
  where case when s.manje then m.vrijednost < s.pragovi[k.stepen] else m.vrijednost >= s.pragovi[k.stepen] end;
$$;

-- Bodovi jednog stepena: bronza 10, srebro 25, zlato 50; podvig i tajna 25.
create or replace function public._dostignuca_bodovi_stepena(p_stepena integer, p_stepen integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case when p_stepena = 1 then 25 when p_stepen = 1 then 10 when p_stepen = 2 then 25 else 50 end;
$$;

create or replace function public._dostignuca_bodovi(p_uid uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(public._dostignuca_bodovi_stepena(cardinality(s.pragovi), d.stepen)), 0)::integer
  from public.dostignuca d
  join public.dostignuca_spisak s on s.id = d.id
  where d.user_id = p_uid;
$$;

-- Nivo iz bodova: najveći n za koji je 5·(n−1)·(n+2) ≤ bodovi.
create or replace function public._dostignuca_nivo(p_bodovi integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select coalesce(max(n), 1) from generate_series(1, 500) n where 5 * (n - 1) * (n + 2) <= p_bodovi;
$$;

-- Najbolji okvir koji nivo otključava: 1 bronzani (5), 2 srebrni (8), 3 zlatni (11), 4 sa sjajem (14).
create or replace function public._dostignuca_okvir(p_nivo integer)
returns smallint
language sql
immutable
set search_path = ''
as $$
  select (case when p_nivo >= 14 then 4 when p_nivo >= 11 then 3 when p_nivo >= 8 then 2 when p_nivo >= 5 then 1 else 0 end)::smallint;
$$;

-- Upiše nove stepene igrača i vrati {novo: [{id, stepen, at, stepena, tajna}], bodovi, ukljuceno}
-- (stepena = 1 za podvig i tajnu, 3 za bronzu/srebro/zlato).
create or replace function public._dostignuca_provjeri(p_uid uuid)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  od timestamptz := public._dostignuca_pocetak(p_uid);
  novo jsonb := '[]'::jsonb;
begin
  if od is not null then
    -- istovremene provjere istog igrača idu jedna po jedna
    perform pg_advisory_xact_lock(hashtext('dostignuca:' || p_uid::text));
    with upisano as (
      insert into public.dostignuca (user_id, id, stepen)
      select p_uid, z.id, z.stepen from public._dostignuca_zasluzeno(p_uid, od) z
      on conflict do nothing
      returning dostignuca.id, dostignuca.stepen, dostignuca.achieved_at
    )
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', u.id, 'stepen', u.stepen, 'at', u.achieved_at,
             'stepena', cardinality(s.pragovi), 'tajna', s.tajna) order by s.redoslijed, u.stepen), '[]'::jsonb)
    into novo
    from upisano u
    join public.dostignuca_spisak s on s.id = u.id;
  end if;
  return jsonb_build_object('novo', novo, 'bodovi', public._dostignuca_bodovi(p_uid), 'ukljuceno', od is not null);
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC-ovi za aplikaciju
-- ---------------------------------------------------------------------------

-- Provjera poslije partije i pri otvaranju profila.
create or replace function public.dostignuca_provjeri()
returns jsonb
language plpgsql
security definer -- čita tuđe partije (dvoboji, grupe) i piše u dostignuca; vraća samo moje
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  return public._dostignuca_provjeri(uid);
end;
$$;

-- Igra javlja vrijednosti koje baza ne zna: {"slozi.kombo": 5, "slozi.cista-tabla": 1}.
-- Najviše 20 u pozivu i 20 poziva u minuti; pamti se najveća vrijednost. Sve ili ništa: nepoznat
-- ID, ID s izvorom 'baza' ili vrijednost izvan 0…granica odbija cijeli poziv (invalid_mjere).
-- Dok je sistem isključen ne upisuje ništa. Vraća isto što i dostignuca_provjeri().
create or replace function public.dostignuca_javi(p_mjere jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  bad integer;
  recent integer;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if p_mjere is null or jsonb_typeof(p_mjere) <> 'object' then
    raise exception 'invalid_mjere' using errcode = '22023';
  end if;
  if (select count(*) from jsonb_object_keys(p_mjere)) > 20 then
    raise exception 'invalid_mjere' using errcode = '22023';
  end if;

  select count(*) into bad
  from (
    select e.key, case when jsonb_typeof(e.value) = 'number' then (e.value #>> '{}')::numeric end as v
    from jsonb_each(p_mjere) e
  ) e
  left join public.dostignuca_spisak s on s.id = e.key and s.izvor = 'igra'
  where s.id is null
     or e.v is null
     or e.v <> floor(e.v)
     or e.v not between 0 and s.granica;
  if bad > 0 then
    raise exception 'invalid_mjere' using errcode = '22023';
  end if;

  if public._dostignuca_pocetak(uid) is null then
    return public._dostignuca_provjeri(uid);
  end if;

  perform pg_advisory_xact_lock(hashtext('dostignuca:' || uid::text));
  select count(*) into recent
  from public.dostignuca_javljanja j
  where j.user_id = uid and j.at > now() - interval '1 minute';
  if recent >= 20 then
    raise exception 'rate_limited: previše javljanja u minuti' using errcode = 'P0001';
  end if;
  insert into public.dostignuca_javljanja (user_id) values (uid);
  delete from public.dostignuca_javljanja j where j.user_id = uid and j.at < now() - interval '1 hour';

  insert into public.dostignuca_mjere_igre as m (user_id, id, vrijednost)
  select uid, e.key, (e.value #>> '{}')::numeric::integer
  from jsonb_each(p_mjere) e
  on conflict (user_id, id) do update
    set vrijednost = excluded.vrijednost, updated_at = now()
    where excluded.vrijednost > m.vrijednost;

  return public._dostignuca_provjeri(uid);
end;
$$;

-- Profil: moj (p_ime null) ili neskrivenog igrača po imenu; null = nema ga (ili je skriven).
-- p_pobjede = {"soliter": 1000, …}: za te igre se broje i partije s bar toliko bodova (pobjede).
create or replace function public.profil(p_ime text default null, p_pobjede jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
stable
security definer -- tuđi napredak, rezultati i partije; vraća samo zbirove i značke
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  t public.profiles;
  od timestamptz;
  pob jsonb := case when jsonb_typeof(p_pobjede) = 'object' then p_pobjede else '{}'::jsonb end;
  bodovi integer;
begin
  if me is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if p_ime is null then
    select * into t from public.profiles p where p.id = me;
  else
    select * into t from public.profiles p where lower(p.username) = lower(p_ime);
  end if;
  if t.id is null then
    return null;
  end if;
  if t.id <> me and exists (select 1 from public.skriveni_nalozi h where h.user_id = t.id) then
    return null;
  end if;

  od := public._dostignuca_pocetak(t.id);
  bodovi := public._dostignuca_bodovi(t.id);
  return jsonb_build_object(
    'id', t.id,
    'ime', t.username,
    'avatar', t.avatar,
    'boja', t.avatar_boja,
    'okvir', least(coalesce(t.okvir, 99), public._dostignuca_okvir(public._dostignuca_nivo(bodovi))),
    'okvir_izbor', t.okvir,
    'clan_od', t.created_at,
    'ja', t.id = me,
    'ukljuceno', od is not null,
    'bodovi', bodovi,
    'znacke', (
      select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'stepen', d.stepen, 'at', d.achieved_at)
                                order by d.achieved_at, d.id, d.stepen), '[]'::jsonb)
      from public.dostignuca d where d.user_id = t.id
    ),
    -- vrijednosti za trake napretka (tajne se ne odaju)
    'mjere', (
      select coalesce(jsonb_object_agg(m.id, m.vrijednost), '{}'::jsonb)
      from public._dostignuca_sve_mjere(t.id, coalesce(od, 'infinity'::timestamptz)) m
      join public.dostignuca_spisak s on s.id = m.id and not s.tajna
    ),
    'spisak', (
      select jsonb_agg(jsonb_build_object('id', s.id, 'pragovi', s.pragovi, 'manje', s.manje, 'tajna', s.tajna)
                       order by s.redoslijed)
      from public.dostignuca_spisak s
    ),
    -- koliko igrača ima koji stepen (bez skrivenih)
    'imaju', (
      select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'stepen', x.stepen, 'broj', x.broj)), '[]'::jsonb)
      from (
        select d.id, d.stepen, count(*) as broj
        from public.dostignuca d
        where not exists (select 1 from public.skriveni_nalozi h where h.user_id = d.user_id)
        group by d.id, d.stepen
      ) x
    ),
    'igraca', (
      select count(*) from public.profiles p
      where not exists (select 1 from public.skriveni_nalozi h where h.user_id = p.id)
    ),
    'statistika', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'igra', x.game_id, 'rekord', x.rekord, 'partija', x.partija, 'zadnja', x.zadnja, 'pobjede', x.pobjede)), '[]'::jsonb)
      from (
        select
          s.game_id,
          max(s.score) as rekord,
          count(*) as partija,
          max(s.created_at) as zadnja,
          case when jsonb_typeof(pob -> s.game_id) = 'number' then count(*) filter (
            where s.score >= case when jsonb_typeof(pob -> s.game_id) = 'number' then (pob ->> s.game_id)::numeric end
          ) end as pobjede
        from public.scores s
        where s.user_id = t.id
        group by s.game_id
      ) x
    ),
    'slagalica', (
      select jsonb_build_object(
        'pobjede', (select count(*) from public._sestoboj_pobjede() w where w.user_id = t.id),
        'porazi', count(*) filter (where i.ishod = 'poraz'),
        'nerijeseno', count(*) filter (where i.ishod = 'nerijeseno'))
      from public._sestoboj_ishodi(t.id) i
    )
  );
end;
$$;

-- Promjena mog avatara. Okvir: null = auto (najbolji otključan), 0 = bez, 1–4 ako ga nivo otključava.
create or replace function public.profil_uredi(p_avatar text, p_boja text, p_okvir smallint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if p_avatar is not null
     and p_avatar not in ('fildzan', 'dzezva', 'sebilj', 'most', 'golub', 'tramvaj', 'lopta', 'macka', 'zvijezda') then
    raise exception 'invalid_avatar' using errcode = '22023';
  end if;
  if p_boja is not null
     and p_boja not in ('plava', 'ljubicasta', 'petrolej', 'zelena', 'bakar', 'crvena', 'oker', 'grafit') then
    raise exception 'invalid_avatar' using errcode = '22023';
  end if;
  if p_okvir is not null and p_okvir not between 0 and 4 then
    raise exception 'invalid_avatar' using errcode = '22023';
  end if;
  if p_okvir is not null and p_okvir > public._dostignuca_okvir(public._dostignuca_nivo(public._dostignuca_bodovi(me))) then
    raise exception 'okvir_zakljucan' using errcode = '22023';
  end if;
  update public.profiles
  set avatar = p_avatar, avatar_boja = p_boja, okvir = p_okvir
  where id = me;
end;
$$;

-- Avatari za rang-liste i zaglavlje (najviše 100 ID-eva). okvir = okvir koji se crta (auto već
-- razriješen); najnovija = vrijeme moje najnovije značke (samo u mom redu, za tačkicu).
-- Skriveni nalozi se ne vraćaju (osim mene).
create or replace function public.avatari(p_ids uuid[])
returns table (user_id uuid, avatar text, boja text, okvir smallint, bodovi integer, najnovija timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id,
    p.avatar,
    p.avatar_boja,
    least(coalesce(p.okvir, 99), public._dostignuca_okvir(public._dostignuca_nivo(b.bodovi)))::smallint,
    b.bodovi,
    case when p.id = (select auth.uid())
      then (select max(d.achieved_at) from public.dostignuca d where d.user_id = p.id) end
  from public.profiles p
  cross join lateral (select public._dostignuca_bodovi(p.id) as bodovi) b
  where (select auth.uid()) is not null
    and p.id = any ((coalesce(p_ids, '{}'::uuid[]))[1:100])
    and (p.id = (select auth.uid())
         or not exists (select 1 from public.skriveni_nalozi h where h.user_id = p.id));
$$;

-- ---------------------------------------------------------------------------
-- Prava
-- ---------------------------------------------------------------------------

revoke execute on function
  public._dostignuca_pocetak(uuid), public._sestoboj_ishodi(uuid),
  public._dostignuca_mjere(uuid, timestamptz), public._dostignuca_sve_mjere(uuid, timestamptz),
  public._dostignuca_zasluzeno(uuid, timestamptz), public._dostignuca_bodovi_stepena(integer, integer),
  public._dostignuca_bodovi(uuid), public._dostignuca_nivo(integer), public._dostignuca_okvir(integer),
  public._dostignuca_provjeri(uuid)
from public, anon, authenticated;

revoke execute on function
  public.dostignuca_provjeri(), public.dostignuca_javi(jsonb), public.profil(text, jsonb),
  public.profil_uredi(text, text, smallint), public.avatari(uuid[])
from public, anon;
grant execute on function
  public.dostignuca_provjeri(), public.dostignuca_javi(jsonb), public.profil(text, jsonb),
  public.profil_uredi(text, text, smallint), public.avatari(uuid[])
to authenticated;
