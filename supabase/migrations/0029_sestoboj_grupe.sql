-- Anesove igrice — Šestoboj: grupna igra (2–6 igrača), faza 2 plana (docs/plan-sestoboj-grupa.md).
-- Pokreni jednom u Supabase SQL editoru, NAKON 0028_skocko_vrijeme.sql i PRIJE objave verzije
-- koja uključuje grupnu igru (push na main). Može se pokrenuti ponovo. Starim klijentima ne smeta: dvoboj radi kao i prije,
-- a lista pobjeda samo dobija i pobjede iz grupa.
--
-- Šta donosi:
--  1) Tabele grupe / grupa_answers / grupa_secrets. Svi javni podaci partije su u JEDNOM redu
--     (igrači su jsonb niz), pa svaka promjena stanja = jedan UPDATE = jedna Realtime poruka.
--  2) Soba s kodom: grupa_create, grupa_join, grupa_ready, grupa_start (samo osnivač),
--     grupa_leave, grupa_sync, grupa_my_active. Kodovi su jedinstveni među sobama koje čekaju
--     u OBJE tabele (duel_create to sada provjerava), da „Pridruži se“ radi s jednim poljem.
--  3) Runde bez domaćina: Slagalica ×2 i Moj broj ×2 (grupa_submit). Ostale mini-igre dolaze
--     u sljedećim fazama (_grupa_stages se tada proširi).
--  4) get_duel_wins_leaderboard broji pobjede iz dvoboja I iz grupa.
--
-- Pravila (moraju odgovarati src/games/sestoboj/logic/grupa.ts):
--  * Slagalica: svako dobija broj slova svoje ispravne riječi; svi s najdužom riječi još +6 i
--    +3 / +6 ako je ta riječ jednako duga / duža od računarove.
--  * Moj broj: 10 bodova svima koji su najbliže cilju (tačno ili najmanja razlika), ostali 0.
--  * Igrač koji je izašao ostaje u nizu (mjesto se ne mijenja), bodovi mu se zamrzavaju i ne
--    učestvuje u poređenju. Ako ostane manje od 2 aktivna igrača, partija završava bez
--    pobjednika (ended_early).
--  * Pobjednik = jedini aktivni igrač s najviše bodova; izjednačenje za prvo mjesto → bez
--    pobjednika.
--
-- igraci = [{id, name, seat, score, ready, submitted, left}], seat = indeks u nizu (0..5).
-- stage_points = {"<runda>": [bodovi po mjestu]}.

-- ---------------------------------------------------------------------------
-- Tabele
-- ---------------------------------------------------------------------------

create table if not exists public.grupe (
  id uuid primary key default gen_random_uuid(),
  code text not null check (code ~ '^[A-Z2-9]{4}$'),
  status text not null default 'waiting'
    check (status in ('waiting', 'playing', 'finished', 'cancelled')),
  owner uuid not null references public.profiles (id) on delete cascade,
  clanovi uuid[] not null,                 -- svi u partiji (i oni koji su izašli) — za RLS
  igraci jsonb not null,
  stages text[] not null default '{}',     -- postavlja se na početku partije
  stage integer not null default 0,
  phase text not null default 'lobby' check (phase in ('lobby', 'generate', 'play', 'reveal')),
  stage_data jsonb,
  stage_result jsonb,
  stage_points jsonb not null default '{}'::jsonb,
  play_from timestamptz,
  deadline timestamptz,
  winner uuid,
  ended_early boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (jsonb_typeof(igraci) = 'array' and jsonb_array_length(igraci) between 1 and 6)
);

-- Kod je jedinstven samo među sobama koje čekaju.
create unique index if not exists grupe_code_waiting_key on public.grupe (code) where status = 'waiting';
create index if not exists grupe_clanovi_idx on public.grupe using gin (clanovi);
create index if not exists grupe_finished_winner_idx on public.grupe (winner) where status = 'finished';

create table if not exists public.grupa_answers (
  grupa_id uuid not null references public.grupe (id) on delete cascade,
  stage integer not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  answer jsonb not null,
  created_at timestamptz not null default now(),
  primary key (grupa_id, stage, user_id)
);
create index if not exists grupa_answers_user_idx on public.grupa_answers (user_id);

-- Tajni dio runde (Skocko, Parovi, Asocijacije, Kviz — sljedeće faze).
create table if not exists public.grupa_secrets (
  grupa_id uuid not null references public.grupe (id) on delete cascade,
  stage integer not null,
  data jsonb not null,
  primary key (grupa_id, stage)
);

alter table public.grupe enable row level security;
alter table public.grupa_answers enable row level security;
alter table public.grupa_secrets enable row level security;

-- Igrač vidi samo partije u kojima je (i nakon izlaska). Izmjene samo kroz RPC.
drop policy if exists grupe_select_member on public.grupe;
create policy grupe_select_member on public.grupe
  for select to authenticated
  using (clanovi @> array[(select auth.uid())]);

-- grupa_answers / grupa_secrets: nema politika => klijent ih ne može ni čitati ni pisati.
revoke all on public.grupe, public.grupa_answers, public.grupa_secrets from anon, authenticated;
grant select on public.grupe to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'grupe'
  ) then
    alter publication supabase_realtime add table public.grupe;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Pomoćne funkcije (nisu dostupne preko API-ja)
-- ---------------------------------------------------------------------------

-- Runde grupne partije za n igrača. Kasnije: + sifra, parovi, kviz, asocijacije × n.
create or replace function public._grupa_stages(p_n integer)
returns text[]
language sql
immutable
set search_path = ''
as $$ select array['rijec', 'rijec', 'broj', 'broj']::text[] $$;

create or replace function public._grupa_max_players()
returns integer
language sql
immutable
set search_path = ''
as $$ select 6 $$;

-- Koliko soba smije čekati na početak.
create or replace function public._grupa_lobby_interval()
returns interval
language sql
immutable
set search_path = ''
as $$ select interval '15 minutes' $$;

-- Novi kod sobe koji ne koristi nijedna soba koja čeka (ni dvoboj ni grupa).
-- Pozivalac drži pg_advisory_xact_lock(hashtext('sestoboj_code')).
create or replace function public._sestoboj_new_code()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  c text;
begin
  for tries in 1..50 loop
    c := '';
    for i in 1..4 loop
      c := c || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    if not exists (select 1 from public.duels where code = c and status = 'waiting')
       and not exists (select 1 from public.grupe where code = c and status = 'waiting') then
      return c;
    end if;
  end loop;
  raise exception 'no_free_code' using errcode = 'P0001';
end;
$$;

-- Mjesto igrača u nizu (null ako nije u partiji).
create or replace function public._grupa_seat(p_igraci jsonb, p_uid uuid)
returns integer
language sql
immutable
set search_path = ''
as $$
  select (ord - 1)::integer from jsonb_array_elements(p_igraci) with ordinality t(e, ord)
  where e ->> 'id' = p_uid::text
$$;

-- Broj igrača koji nisu izašli.
create or replace function public._grupa_active(p_igraci jsonb)
returns integer
language sql
immutable
set search_path = ''
as $$
  select count(*)::integer from jsonb_array_elements(p_igraci) e
  where not coalesce((e ->> 'left')::boolean, false)
$$;

-- Jesu li svi aktivni igrači predali odgovor.
create or replace function public._grupa_all_submitted(p_igraci jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select bool_and(coalesce((e ->> 'submitted')::boolean, false)) from jsonb_array_elements(p_igraci) e
  where not coalesce((e ->> 'left')::boolean, false)
$$;

-- Postavi isto polje svim igračima (npr. submitted = false na početku runde).
create or replace function public._grupa_set_all(p_igraci jsonb, p_key text, p_val jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select coalesce(jsonb_agg(e || jsonb_build_object(p_key, p_val) order by ord), '[]'::jsonb)
  from jsonb_array_elements(p_igraci) with ordinality t(e, ord)
$$;

-- Dodaj bodove po mjestu (p_pts[1] = mjesto 0).
create or replace function public._grupa_add_scores(p_igraci jsonb, p_pts integer[])
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select coalesce(jsonb_agg(
    e || jsonb_build_object('score', (e ->> 'score')::integer + coalesce(p_pts[ord], 0)) order by ord
  ), '[]'::jsonb)
  from jsonb_array_elements(p_igraci) with ordinality t(e, ord)
$$;

-- Ukloni igrača iz sobe koja čeka (mjesta ostalih se ponovo numerišu).
create or replace function public._grupa_remove(p_igraci jsonb, p_uid uuid)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select coalesce(jsonb_agg(e || jsonb_build_object('seat', n - 1) order by n), '[]'::jsonb)
  from (
    select e, row_number() over (order by ord) as n
    from jsonb_array_elements(p_igraci) with ordinality t(e, ord)
    where e ->> 'id' <> p_uid::text
  ) s
$$;

-- Novi igrač u sobi.
create or replace function public._grupa_player(p_uid uuid, p_name text, p_seat integer, p_ready boolean)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_uid, 'name', p_name, 'seat', p_seat, 'score', 0,
    'ready', p_ready, 'submitted', false, 'left', false)
$$;

-- Odgovor koji klijent dobija iz svakog RPC-a: red partije + vrijeme servera.
create or replace function public._grupa_out(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'grupa', (select to_jsonb(g) from public.grupe g where g.id = p_id),
    'now', now()
  )
$$;

-- Zaključaj partiju i provjeri da je pozivalac u njoj.
create or replace function public._grupa_lock_mine(p_id uuid)
returns public.grupe
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.grupe;
begin
  select * into g from public.grupe where id = p_id for update;
  if not found or (select auth.uid()) is null or not g.clanovi @> array[(select auth.uid())] then
    raise exception 'grupa_not_found' using errcode = 'P0001';
  end if;
  return g;
end;
$$;

-- Moje sobe koje čekaju (osim p_keep) više ne trebaju: svoje otkaži, iz tuđih izađi.
create or replace function public._grupa_leave_waiting(p_uid uuid, p_keep uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.grupe set status = 'cancelled', updated_at = now()
  where status = 'waiting' and owner = p_uid and id is distinct from p_keep;
  update public.grupe set
    igraci = public._grupa_remove(igraci, p_uid),
    clanovi = array_remove(clanovi, p_uid),
    updated_at = now()
  where status = 'waiting' and clanovi @> array[p_uid] and owner <> p_uid
    and id is distinct from p_keep;
  -- i dvoboj koji čeka protivnika
  update public.duels set status = 'cancelled', updated_at = now()
  where p1 = p_uid and status = 'waiting';
end;
$$;

-- Faza 'generate' za rundu g.stage: zavjesa s pravilima, pa se zadatak izvuče sam (nema domaćina).
create or replace function public._grupa_start_stage(p_id uuid, p_stage integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.grupe set
    stage = p_stage,
    phase = 'generate',
    stage_data = null,
    stage_result = null,
    play_from = null,
    deadline = now() + make_interval(secs => public._duel_auto_seconds()),
    igraci = public._grupa_set_all(igraci, 'submitted', 'false'::jsonb),
    updated_at = now()
  where id = p_id;
end;
$$;

-- Izvuci zadatak i pokreni vrijeme (vrtnja pa igranje), kao _duel_generate.
create or replace function public._grupa_generate(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.grupe;
  t text;
  pf timestamptz := now() + make_interval(secs => public._duel_spin_seconds());
begin
  select * into g from public.grupe where id = p_id;
  t := g.stages[g.stage + 1];
  update public.grupe set
    phase = 'play',
    stage_data = public._duel_new_stage_data(t),
    play_from = pf,
    deadline = pf + make_interval(secs => public._duel_play_seconds(t)),
    updated_at = now()
  where id = p_id;
end;
$$;

-- Kraj partije. p_early = ostalo je manje od 2 aktivna igrača (bez pobjednika).
create or replace function public._grupa_finish(p_id uuid, p_early boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.grupe;
  best integer;
  win uuid;
begin
  select * into g from public.grupe where id = p_id;
  if not p_early then
    select max((e ->> 'score')::integer) into best from jsonb_array_elements(g.igraci) e
    where not coalesce((e ->> 'left')::boolean, false);
    select case when count(*) = 1 then min(e ->> 'id')::uuid end into win
    from jsonb_array_elements(g.igraci) e
    where not coalesce((e ->> 'left')::boolean, false) and (e ->> 'score')::integer = best;
  end if;
  update public.grupe set
    status = 'finished',
    deadline = null,
    winner = win,
    ended_early = p_early,
    updated_at = now()
  where id = p_id;
end;
$$;

-- Završi rundu u kojoj svi igraju istovremeno (Slagalica, Moj broj): bodovi i prikaz rezultata.
create or replace function public._grupa_resolve(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.grupe;
  n integer;
  p jsonb;
  a jsonb;
  gone boolean;
  pts integer[] := '{}';
  res jsonb := '[]'::jsonb;
  -- Slagalica
  letters text[];
  comp jsonb;
  cl integer;
  w text[] := '{}';
  ok boolean[] := '{}';
  lens integer[] := '{}';
  best integer;
  bonus integer := 0;
  -- Moj broj
  nums integer[];
  target integer;
  vals bigint[] := '{}';
  rpns jsonb[] := '{}';
  dist bigint[] := '{}';
  near bigint;
  t text;
begin
  select * into g from public.grupe where id = p_id;
  t := g.stage_data ->> 'type';
  n := jsonb_array_length(g.igraci);

  if t = 'rijec' then
    letters := array(select jsonb_array_elements_text(g.stage_data -> 'letters'));
    comp := public._slagalica_computer(letters);
    cl := coalesce((comp ->> 'len')::integer, 0);
    for i in 0 .. n - 1 loop
      p := g.igraci -> i;
      gone := coalesce((p ->> 'left')::boolean, false);
      a := null;
      if not gone then
        select answer into a from public.grupa_answers
        where grupa_id = p_id and stage = g.stage and user_id = (p ->> 'id')::uuid;
      end if;
      w[i + 1] := public._slagalica_word(letters, a -> 'idx');
      ok[i + 1] := w[i + 1] is not null
        and exists (select 1 from public.slagalica_words sw where sw.word = w[i + 1]);
      lens[i + 1] := case when ok[i + 1] then jsonb_array_length(a -> 'idx') end;
    end loop;
    select max(x) into best from unnest(lens) x;
    bonus := case when best is null then 0 when best > cl then 6 when best = cl then 3 else 0 end;
    for i in 1 .. n loop
      pts[i] := case when lens[i] is null then 0 when lens[i] = best then lens[i] + 6 + bonus else lens[i] end;
      res := res || jsonb_build_array(jsonb_build_object(
        'word', w[i], 'len', coalesce(lens[i], 0), 'valid', coalesce(ok[i], false), 'points', pts[i]));
    end loop;
    update public.grupe set
      phase = 'reveal',
      stage_result = jsonb_build_object('type', 'rijec', 'computer', comp, 'igraci', res),
      igraci = public._grupa_add_scores(igraci, pts),
      stage_points = stage_points || jsonb_build_object(g.stage::text, to_jsonb(pts)),
      deadline = now() + make_interval(secs => public._rijec_reveal_seconds(bonus)),
      updated_at = now()
    where id = p_id;

  elsif t = 'broj' then
    nums := array(select jsonb_array_elements_text(g.stage_data -> 'numbers')::integer);
    target := (g.stage_data ->> 'target')::integer;
    for i in 0 .. n - 1 loop
      p := g.igraci -> i;
      gone := coalesce((p ->> 'left')::boolean, false);
      a := null;
      if not gone then
        select answer into a from public.grupa_answers
        where grupa_id = p_id and stage = g.stage and user_id = (p ->> 'id')::uuid;
      end if;
      rpns[i + 1] := a -> 'rpn';
      vals[i + 1] := public._broj_eval(nums, a -> 'rpn');
      dist[i + 1] := abs(target - vals[i + 1]);
    end loop;
    select min(x) into near from unnest(dist) x;
    for i in 1 .. n loop
      pts[i] := case when dist[i] = near then 10 else 0 end;
      res := res || jsonb_build_array(jsonb_build_object(
        'rpn', rpns[i], 'value', vals[i], 'points', pts[i]));
    end loop;
    update public.grupe set
      phase = 'reveal',
      stage_result = jsonb_build_object('type', 'broj', 'igraci', res),
      igraci = public._grupa_add_scores(igraci, pts),
      stage_points = stage_points || jsonb_build_object(g.stage::text, to_jsonb(pts)),
      deadline = now() + make_interval(secs => public._duel_reveal_seconds()),
      updated_at = now()
    where id = p_id;
  end if;
end;
$$;

-- Nakon prikaza rezultata: sljedeća runda ili kraj.
create or replace function public._grupa_advance(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.grupe;
begin
  select * into g from public.grupe where id = p_id;
  if g.stage + 1 < cardinality(g.stages) then
    perform public._grupa_start_stage(p_id, g.stage + 1);
  else
    perform public._grupa_finish(p_id, false);
  end if;
end;
$$;

-- Pomjeri partiju ako je rok prošao (poziva se pod zaključanim redom).
create or replace function public._grupa_tick(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.grupe;
begin
  select * into g from public.grupe where id = p_id;
  if g.status = 'waiting' and g.created_at < now() - public._grupa_lobby_interval() then
    update public.grupe set status = 'cancelled', updated_at = now() where id = p_id;
    return;
  end if;
  if g.status <> 'playing' or g.deadline is null then return; end if;
  if g.phase = 'generate' and now() >= g.deadline then
    perform public._grupa_generate(p_id);
  elsif g.phase = 'play' and now() > g.deadline + public._duel_grace() then
    perform public._grupa_resolve(p_id);
  elsif g.phase = 'reveal' and now() >= g.deadline then
    perform public._grupa_advance(p_id);
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC funkcije za klijenta (svaka vraća {grupa, now})
-- ---------------------------------------------------------------------------

-- Napravi sobu (osnivač je odmah spreman).
create or replace function public.grupa_create()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  uname text;
  new_id uuid;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  select username into uname from public.profiles where id = uid;
  if uname is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;

  perform public._grupa_leave_waiting(uid, null);
  -- Sobe koje predugo čekaju se otkazuju (i oslobađaju kod).
  update public.grupe set status = 'cancelled', updated_at = now()
  where status = 'waiting' and created_at < now() - public._grupa_lobby_interval();

  perform pg_advisory_xact_lock(hashtext('sestoboj_code'));
  insert into public.grupe (code, owner, clanovi, igraci)
  values (public._sestoboj_new_code(), uid, array[uid],
          jsonb_build_array(public._grupa_player(uid, uname, 0, true)))
  returning id into new_id;

  return public._grupa_out(new_id);
end;
$$;

-- Uđi u sobu s kodom (ponovni ulazak u istu sobu samo vrati stanje).
create or replace function public.grupa_join(p_code text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  uname text;
  g public.grupe;
  n integer;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  select username into uname from public.profiles where id = uid;
  if uname is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;

  select * into g from public.grupe
  where code = upper(trim(coalesce(p_code, ''))) and status = 'waiting'
    and created_at > now() - public._grupa_lobby_interval()
  for update;
  if not found then raise exception 'grupa_not_found' using errcode = 'P0001'; end if;
  if g.clanovi @> array[uid] then return public._grupa_out(g.id); end if;

  n := jsonb_array_length(g.igraci);
  if n >= public._grupa_max_players() then
    raise exception 'grupa_full' using errcode = 'P0001';
  end if;

  perform public._grupa_leave_waiting(uid, g.id);
  update public.grupe set
    clanovi = clanovi || uid,
    igraci = igraci || jsonb_build_array(public._grupa_player(uid, uname, n, false)),
    updated_at = now()
  where id = g.id;

  return public._grupa_out(g.id);
end;
$$;

-- „Spreman sam“ u čekaonici (p_ready = false poništava).
create or replace function public.grupa_ready(p_id uuid, p_ready boolean default true)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  g public.grupe;
  s integer;
begin
  g := public._grupa_lock_mine(p_id);
  if g.status = 'waiting' then
    s := public._grupa_seat(g.igraci, (select auth.uid()));
    update public.grupe set
      igraci = jsonb_set(igraci, array[s::text, 'ready'], to_jsonb(coalesce(p_ready, true))),
      updated_at = now()
    where id = p_id;
  end if;
  return public._grupa_out(p_id);
end;
$$;

-- Osnivač pokreće partiju (bar 2 igrača, svi spremni). Broj igrača i mjesta se tada zaključaju.
create or replace function public.grupa_start(p_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  g public.grupe;
  n integer;
begin
  g := public._grupa_lock_mine(p_id);
  if g.status <> 'waiting' then return public._grupa_out(p_id); end if;
  if g.owner is distinct from (select auth.uid()) then
    raise exception 'not_owner' using errcode = 'P0001';
  end if;
  n := jsonb_array_length(g.igraci);
  if n < 2 then raise exception 'not_enough_players' using errcode = 'P0001'; end if;
  if exists (
    select 1 from jsonb_array_elements(g.igraci) e
    where e ->> 'id' <> g.owner::text and not coalesce((e ->> 'ready')::boolean, false)
  ) then
    raise exception 'not_all_ready' using errcode = 'P0001';
  end if;

  -- Jednom izmjenom (kao _grupa_start_stage), da Realtime ne pošalje međustanje.
  update public.grupe set
    status = 'playing',
    stages = public._grupa_stages(n),
    stage = 0,
    phase = 'generate',
    stage_data = null,
    stage_result = null,
    stage_points = '{}'::jsonb,
    play_from = null,
    deadline = now() + make_interval(secs => public._duel_auto_seconds()),
    igraci = public._grupa_set_all(public._grupa_set_all(igraci, 'ready', 'true'::jsonb), 'submitted', 'false'::jsonb),
    updated_at = now()
  where id = p_id;
  return public._grupa_out(p_id);
end;
$$;

-- Trenutno stanje (i pomjeranje partije ako je rok prošao).
create or replace function public.grupa_sync(p_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public._grupa_lock_mine(p_id);
  perform public._grupa_tick(p_id);
  return public._grupa_out(p_id);
end;
$$;

-- Predaj odgovor za rundu p_stage (Slagalica {idx}, Moj broj {rpn}). Drugi odgovor se ignoriše.
-- Kad predaju svi aktivni igrači, runda odmah završava.
create or replace function public.grupa_submit(p_id uuid, p_stage integer, p_answer jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  g public.grupe;
  s integer;
begin
  g := public._grupa_lock_mine(p_id);
  if g.status <> 'playing' or g.phase <> 'play' or g.stage <> p_stage
     or now() > g.deadline + public._duel_grace() then
    raise exception 'round_closed' using errcode = 'P0001';
  end if;
  s := public._grupa_seat(g.igraci, uid);
  if coalesce((g.igraci -> s ->> 'left')::boolean, false) then
    raise exception 'round_closed' using errcode = 'P0001';
  end if;
  if g.stage_data ->> 'type' not in ('rijec', 'broj') then
    raise exception 'invalid_answer' using errcode = 'P0001';
  end if;
  if p_answer is null or jsonb_typeof(p_answer) <> 'object' or length(p_answer::text) > 2000 then
    raise exception 'invalid_answer' using errcode = 'P0001';
  end if;

  insert into public.grupa_answers (grupa_id, stage, user_id, answer)
  values (p_id, p_stage, uid, p_answer)
  on conflict do nothing;

  update public.grupe set
    igraci = jsonb_set(igraci, array[s::text, 'submitted'], 'true'::jsonb),
    updated_at = now()
  where id = p_id
  returning * into g;

  if public._grupa_all_submitted(g.igraci) then
    perform public._grupa_resolve(p_id);
  end if;
  return public._grupa_out(p_id);
end;
$$;

-- Izađi. Čekaonica: osnivač otkazuje sobu, ostali samo izađu. Partija u toku: igrač dobija
-- oznaku „izašao“ (bodovi se zamrzavaju); ako ostane manje od 2 aktivna, partija završava
-- bez pobjednika; ako su svi preostali već predali, runda odmah završava.
create or replace function public.grupa_leave(p_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  g public.grupe;
  s integer;
begin
  g := public._grupa_lock_mine(p_id);
  if g.status = 'waiting' then
    if g.owner = uid then
      update public.grupe set status = 'cancelled', updated_at = now() where id = p_id;
    else
      update public.grupe set
        igraci = public._grupa_remove(igraci, uid),
        clanovi = array_remove(clanovi, uid),
        updated_at = now()
      where id = p_id;
    end if;
  elsif g.status = 'playing' then
    s := public._grupa_seat(g.igraci, uid);
    if not coalesce((g.igraci -> s ->> 'left')::boolean, false) then
      update public.grupe set
        igraci = jsonb_set(igraci, array[s::text, 'left'], 'true'::jsonb),
        updated_at = now()
      where id = p_id
      returning * into g;
      if public._grupa_active(g.igraci) < 2 then
        perform public._grupa_finish(p_id, true);
      elsif g.phase = 'play' and g.stage_data ->> 'type' in ('rijec', 'broj')
            and public._grupa_all_submitted(g.igraci) then
        perform public._grupa_resolve(p_id);
      end if;
    end if;
  end if;
  return public._grupa_out(p_id);
end;
$$;

-- Moja grupna partija u toku ili soba koja čeka (za nastavak nakon osvježavanja). Null ako je nema.
create or replace function public.grupa_my_active()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  g_id uuid;
begin
  if uid is null then return null; end if;
  select g.id into g_id from public.grupe g
  where g.clanovi @> array[uid]
    and (g.status = 'playing'
      or (g.status = 'waiting' and g.created_at > now() - public._grupa_lobby_interval()))
    and not exists (
      select 1 from jsonb_array_elements(g.igraci) e
      where e ->> 'id' = uid::text and coalesce((e ->> 'left')::boolean, false))
  order by g.created_at desc
  limit 1;
  if g_id is null then return null; end if;
  return public.grupa_sync(g_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Dvoboj: kod sobe ne smije biti zauzet ni u grupama (isto kao 0002, samo kod iz
-- _sestoboj_new_code pod istim zaključavanjem).
-- ---------------------------------------------------------------------------

create or replace function public.duel_create()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  uname text;
  new_id uuid;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  select username into uname from public.profiles where id = uid;
  if uname is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;

  -- Stare sobe istog igrača koje još čekaju se otkazuju.
  update public.duels set status = 'cancelled', updated_at = now()
  where p1 = uid and status = 'waiting';

  perform pg_advisory_xact_lock(hashtext('sestoboj_code'));
  insert into public.duels (code, p1, p1_name, stages)
  values (public._sestoboj_new_code(), uid, uname, public._duel_stages())
  returning id into new_id;

  return public._duel_out(new_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Rang-lista pobjeda: dvoboji + grupe (isto kao 0025, plus grupe bez ended_early).
-- ---------------------------------------------------------------------------

create or replace function public.get_duel_wins_leaderboard(p_limit integer default 50)
returns table (
  rank bigint,
  user_id uuid,
  username text,
  wins bigint,
  achieved_at timestamptz
)
language sql
stable
security definer -- namjerno: igrač inače vidi samo svoje partije; vraćaju se samo zbirovi
set search_path = ''
as $$
  with sve as (
    select d.winner as user_id, d.updated_at as at
    from public.duels d
    where d.status = 'finished' and d.winner is not null and d.forfeit_by is null
    union all
    select g.winner, g.updated_at
    from public.grupe g
    where g.status = 'finished' and g.winner is not null and not g.ended_early
  ),
  w as (
    select s.user_id, count(*) as wins, max(s.at) as achieved_at
    from sve s
    group by s.user_id
  )
  select
    rank() over (order by w.wins desc)::bigint,
    w.user_id,
    p.username,
    w.wins,
    w.achieved_at
  from w
  join public.profiles p on p.id = w.user_id
  where (select auth.uid()) is not null
  order by w.wins desc, w.achieved_at asc, w.user_id
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

-- ---------------------------------------------------------------------------
-- Prava
-- ---------------------------------------------------------------------------

revoke execute on function
  public._grupa_stages(integer), public._grupa_max_players(), public._grupa_lobby_interval(),
  public._sestoboj_new_code(), public._grupa_seat(jsonb, uuid), public._grupa_active(jsonb),
  public._grupa_all_submitted(jsonb), public._grupa_set_all(jsonb, text, jsonb),
  public._grupa_add_scores(jsonb, integer[]), public._grupa_remove(jsonb, uuid),
  public._grupa_player(uuid, text, integer, boolean), public._grupa_out(uuid),
  public._grupa_lock_mine(uuid), public._grupa_leave_waiting(uuid, uuid),
  public._grupa_start_stage(uuid, integer), public._grupa_generate(uuid),
  public._grupa_finish(uuid, boolean), public._grupa_resolve(uuid), public._grupa_advance(uuid),
  public._grupa_tick(uuid)
from public, anon, authenticated;

revoke execute on function
  public.grupa_create(), public.grupa_join(text), public.grupa_ready(uuid, boolean),
  public.grupa_start(uuid), public.grupa_sync(uuid), public.grupa_submit(uuid, integer, jsonb),
  public.grupa_leave(uuid), public.grupa_my_active(), public.duel_create(),
  public.get_duel_wins_leaderboard(integer)
from public, anon;
grant execute on function
  public.grupa_create(), public.grupa_join(text), public.grupa_ready(uuid, boolean),
  public.grupa_start(uuid), public.grupa_sync(uuid), public.grupa_submit(uuid, integer, jsonb),
  public.grupa_leave(uuid), public.grupa_my_active(), public.duel_create(),
  public.get_duel_wins_leaderboard(integer)
to authenticated;
