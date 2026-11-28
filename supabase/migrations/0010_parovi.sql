-- Anesove igrice — Šestoboj: mini-igra Parovi (`parovi`).
-- Pokreni jednom u Supabase SQL editoru, NAKON 0009_slagalica_on.sql, pa učitaj
-- supabase/seed/parovi_sets.sql (generiše ga `node scripts/build_parovi.mjs`).
-- `_duel_stages()` se ovdje NE mijenja — Parovi ulaze u partiju tek posebnom migracijom,
-- kad je ekran za Parove objavljen (stari klijenti ne znaju prikazati 'parovi').
--
-- Pravila (ista su u src/games/sestoboj/logic/parovi.ts — drži ih usklađenim!):
-- - 8 lijevih pojmova ide redom odozgo; za svaki prvo bira domaćin runde,
-- - tačno → +2, sljedeći pojam; promašaj/isteklo vrijeme → isti pojam odmah pokušava
--   protivnik (jednom); tačno → +2 njemu, inače par ostaje nespojen; dalje opet domaćin,
-- - 12 s po potezu (kolona `deadline` u fazi play = rok tekućeg poteza),
-- - tačan raspored je u `duel_secrets` (klijent ga ne vidi) dok se runda ne završi.
--
-- Igra je potezna: umjesto duel_submit svaki potez ide kroz `duel_parovi_pick`, i svaki
-- potez je JEDAN UPDATE reda duels (Realtime ga šalje oboma). Bodovi se dodaju odmah.

-- ---------------------------------------------------------------------------
-- Tabele
-- ---------------------------------------------------------------------------

-- Kompleti parova (sadržaj: scripts/data/parovi.json). Klijent ih ne čita (rješenja!).
create table public.parovi_sets (
  id text primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  tema text not null,
  pitanje text not null,
  parovi jsonb not null check (jsonb_typeof(parovi) = 'array' and jsonb_array_length(parovi) = 8),
  active boolean not null default true,
  last_used_at timestamptz
);

-- Tajni podaci runde (Parovi: koji komplet i tačan raspored). Bez politika => nedostupno klijentu.
create table public.duel_secrets (
  duel_id uuid not null references public.duels (id) on delete cascade,
  stage integer not null,
  data jsonb not null,
  created_at timestamptz not null default now(),
  primary key (duel_id, stage)
);

alter table public.parovi_sets enable row level security;
alter table public.duel_secrets enable row level security;
revoke all on public.parovi_sets, public.duel_secrets from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Pomoćne funkcije
-- ---------------------------------------------------------------------------

-- Rok za jedan potez (s). TS: MOVE_SECONDS u logic/parovi.ts.
create or replace function public._parovi_move_seconds()
returns integer
language sql
immutable
set search_path = ''
as $$ select 12 $$;

-- Prvi potez počinje kad stane otkrivanje kolona (play_from), pa _duel_generate
-- postavi deadline = play_from + 12 s.
create or replace function public._duel_play_seconds(p_type text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_type
    when 'rijec' then 60
    when 'broj' then 90
    when 'parovi' then public._parovi_move_seconds()
    else 90 end
$$;

-- Izaberi komplet, promiješaj desnu kolonu, zapamti ključ i vrati javni stage_data.
create or replace function public._parovi_new(p_id uuid, p_stage integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  d public.duels;
  s public.parovi_sets;
  ord integer[];
  k integer[] := array_fill(0, array[8]);
  lft jsonb := '[]'::jsonb;
  rgt jsonb := '[]'::jsonb;
  pos integer;
  host text;
begin
  select * into d from public.duels where id = p_id;

  -- Nasumično među 10 najdavnije korištenih, a da nije već bio u ovom dvoboju.
  select * into s from (
    select * from public.parovi_sets ps
    where ps.active and ps.id not in (
      select x.data ->> 'set_id' from public.duel_secrets x
      where x.duel_id = p_id and x.stage <> p_stage and x.data ? 'set_id')
    order by ps.last_used_at asc nulls first
    limit 10
  ) c order by random() limit 1;
  if s.id is null then
    select * into s from public.parovi_sets ps where ps.active order by random() limit 1;
  end if;
  if s.id is null then
    raise exception 'no_pairs' using errcode = 'P0001';
  end if;

  -- ord[pos] = lijevi indeks čiji desni pojam stoji na poziciji pos; key[l] = pos.
  ord := array(select g from generate_series(0, 7) g order by random());
  for pos in 0..7 loop
    k[ord[pos + 1] + 1] := pos;
    rgt := rgt || jsonb_build_array(s.parovi -> ord[pos + 1] -> 1);
  end loop;
  for pos in 0..7 loop
    lft := lft || jsonb_build_array(s.parovi -> pos -> 0);
  end loop;

  insert into public.duel_secrets (duel_id, stage, data)
  values (p_id, p_stage, jsonb_build_object('set_id', s.id, 'key', to_jsonb(k)))
  on conflict (duel_id, stage) do update set data = excluded.data, created_at = now();

  update public.parovi_sets set last_used_at = now() where id = s.id;

  host := case when public._duel_host(p_stage, d.p1, d.p2) = d.p1 then 'p1' else 'p2' end;
  return jsonb_build_object(
    'type', 'parovi',
    'pitanje', s.pitanje,
    'left', lft,
    'right', rgt,
    'cur', 0,
    'turn', host,
    'steal', false,
    'move', 0,
    'links', '[]'::jsonb,
    'misses', '[]'::jsonb
  );
end;
$$;

-- Jedan potez nad javnim stanjem (čista funkcija; TS: applyPick).
-- p_right = null → isteklo vrijeme. Vraća {data, scorer}. Ispravnost p_right provjerava pozivalac.
create or replace function public._parovi_step(p_data jsonb, p_key integer[], p_host text, p_right integer)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  cur integer := (p_data ->> 'cur')::integer;
  turn text := p_data ->> 'turn';
  steal boolean := (p_data ->> 'steal')::boolean;
  opp text := case when p_host = 'p1' then 'p2' else 'p1' end;
  nd jsonb := p_data || jsonb_build_object('move', (p_data ->> 'move')::integer + 1);
begin
  if p_right is not null and p_key[cur + 1] = p_right then
    return jsonb_build_object(
      'data', nd || jsonb_build_object(
        'links', (p_data -> 'links') || jsonb_build_array(jsonb_build_object('l', cur, 'r', p_right, 'by', turn)),
        'cur', cur + 1, 'turn', p_host, 'steal', false),
      'scorer', turn);
  end if;

  nd := nd || jsonb_build_object(
    'misses', (p_data -> 'misses') || jsonb_build_array(
      jsonb_build_object('l', cur, 'r', coalesce(p_right, -1), 'by', turn)));
  if not steal then
    -- Promašio domaćin → isti pojam odmah dobija protivnik.
    nd := nd || jsonb_build_object('turn', opp, 'steal', true);
  else
    -- Promašio i protivnik → par ostaje nespojen, dalje opet domaćin.
    nd := nd || jsonb_build_object('cur', cur + 1, 'turn', p_host, 'steal', false);
  end if;
  return jsonb_build_object('data', nd, 'scorer', null);
end;
$$;

-- Bodovi igrača u rundi iz spojenih parova (TS: roundPoints).
create or replace function public._parovi_points(p_data jsonb, p_side text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select 2 * count(*)::integer
  from jsonb_array_elements(coalesce(p_data -> 'links', '[]'::jsonb)) x
  where x ->> 'by' = p_side
$$;

-- Upiši novo stanje JEDNIM UPDATE-om: bodovi poteza + ili sljedeći rok, ili kraj runde.
create or replace function public._parovi_commit(
  p_id uuid, p_data jsonb, p_key integer[], p_add1 integer, p_add2 integer, p_next timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.duels;
  host text;
begin
  select * into d from public.duels where id = p_id;
  if (p_data ->> 'cur')::integer >= 8 then
    host := case when public._duel_host(d.stage, d.p1, d.p2) = d.p1 then 'p1' else 'p2' end;
    update public.duels set
      phase = 'reveal',
      stage_data = p_data,
      stage_result = jsonb_build_object(
        'type', 'parovi',
        'host', host,
        'key', to_jsonb(p_key),
        'p1', jsonb_build_object('points', public._parovi_points(p_data, 'p1')),
        'p2', jsonb_build_object('points', public._parovi_points(p_data, 'p2'))
      ),
      p1_score = p1_score + p_add1,
      p2_score = p2_score + p_add2,
      deadline = now() + make_interval(secs => public._duel_reveal_seconds()),
      updated_at = now()
    where id = p_id;
  else
    update public.duels set
      stage_data = p_data,
      p1_score = p1_score + p_add1,
      p2_score = p2_score + p_add2,
      deadline = p_next,
      updated_at = now()
    where id = p_id;
  end if;
end;
$$;

create or replace function public._parovi_key(p_id uuid, p_stage integer)
returns integer[]
language sql
stable
security definer
set search_path = ''
as $$
  select array(select jsonb_array_elements_text(s.data -> 'key')::integer)
  from public.duel_secrets s where s.duel_id = p_id and s.stage = p_stage
$$;

-- Istekao rok poteza: promašaj bez izbora. Ako niko nije bio tu duže vrijeme, odradi sve
-- propuštene poteze odjednom (virtuelni rokovi po 12 s), ali i dalje jednim UPDATE-om.
create or replace function public._parovi_timeout(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.duels;
  k integer[];
  host text;
  data jsonb;
  dl timestamptz;
begin
  select * into d from public.duels where id = p_id;
  k := public._parovi_key(p_id, d.stage);
  host := case when public._duel_host(d.stage, d.p1, d.p2) = d.p1 then 'p1' else 'p2' end;
  data := d.stage_data;
  dl := d.deadline;
  while (data ->> 'cur')::integer < 8 and now() > dl + public._duel_grace() loop
    data := public._parovi_step(data, k, host, null) -> 'data';
    dl := dl + public._duel_grace() + make_interval(secs => public._parovi_move_seconds());
  end loop;
  perform public._parovi_commit(p_id, data, k, 0, 0, dl);
end;
$$;

-- ---------------------------------------------------------------------------
-- Uključivanje u dvoboj (redefinicije iz 0004 / 0002 s granom za Parove)
-- ---------------------------------------------------------------------------

-- Isto kao u 0004, ali Parovi prave stage_data preko _parovi_new (treba im id i stage).
create or replace function public._duel_generate(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.duels;
  t text;
  pf timestamptz := now() + make_interval(secs => public._duel_spin_seconds());
  sd jsonb;
begin
  select * into d from public.duels where id = p_id;
  t := d.stages[d.stage + 1];
  sd := case when t = 'parovi' then public._parovi_new(p_id, d.stage)
             else public._duel_new_stage_data(t) end;
  update public.duels set
    phase = 'play',
    stage_data = sd,
    play_from = pf,
    deadline = pf + make_interval(secs => public._duel_play_seconds(t)),
    updated_at = now()
  where id = p_id;
end;
$$;

-- Isto kao u 0004, ali kod Parova istek roka u fazi play = istek poteza, ne kraj runde.
create or replace function public._duel_tick(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.duels;
begin
  select * into d from public.duels where id = p_id;
  if d.status <> 'playing' or d.deadline is null then return; end if;
  if d.phase = 'generate' and now() >= d.deadline then
    perform public._duel_generate(p_id);
  elsif d.phase = 'play' and now() > d.deadline + public._duel_grace() then
    if d.stage_data ->> 'type' = 'parovi' then
      perform public._parovi_timeout(p_id);
    else
      perform public._duel_resolve(p_id);
    end if;
  elsif d.phase = 'reveal' and now() >= d.deadline then
    perform public._duel_advance(p_id);
  end if;
end;
$$;

-- Isto kao u 0002, ali Parovi se ne predaju odjednom (potezi idu kroz duel_parovi_pick).
create or replace function public.duel_submit(p_id uuid, p_stage integer, p_answer jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  d public.duels;
begin
  d := public._duel_lock_mine(p_id);
  if d.status <> 'playing' or d.phase <> 'play' or d.stage <> p_stage
     or now() > d.deadline + public._duel_grace() then
    raise exception 'round_closed' using errcode = 'P0001';
  end if;
  if d.stage_data ->> 'type' = 'parovi' then
    raise exception 'invalid_answer' using errcode = 'P0001';
  end if;
  if p_answer is null or jsonb_typeof(p_answer) <> 'object' or length(p_answer::text) > 2000 then
    raise exception 'invalid_answer' using errcode = 'P0001';
  end if;

  insert into public.duel_answers (duel_id, stage, user_id, answer)
  values (p_id, p_stage, uid, p_answer)
  on conflict do nothing;

  update public.duels set
    p1_submitted = p1_submitted or uid = p1,
    p2_submitted = p2_submitted or uid = p2,
    updated_at = now()
  where id = p_id
  returning * into d;

  if d.p1_submitted and d.p2_submitted then
    perform public._duel_resolve(p_id);
  end if;

  return public._duel_out(p_id);
end;
$$;

-- Potez u Parovima: igrač na redu bira desni pojam `p_right` (0..7) za tekući lijevi pojam.
-- `p_move` = stage_data.move koji je klijent vidio; zastario potez (dupli tap, kasna poruka)
-- se tiho ignoriše i vraća trenutno stanje.
create or replace function public.duel_parovi_pick(p_id uuid, p_stage integer, p_move integer, p_right integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  d public.duels;
  me text;
  host text;
  k integer[];
  res jsonb;
  scorer text;
begin
  d := public._duel_lock_mine(p_id);
  if d.status <> 'playing' or d.phase <> 'play' or d.stage <> p_stage
     or d.stage_data ->> 'type' is distinct from 'parovi' then
    raise exception 'round_closed' using errcode = 'P0001';
  end if;

  -- Rok je već prošao: prvo odradi istek (potez je zakasnio), pa vrati novo stanje.
  if now() > d.deadline + public._duel_grace() then
    perform public._duel_tick(p_id);
    return public._duel_out(p_id);
  end if;
  if now() < d.play_from or p_move is distinct from (d.stage_data ->> 'move')::integer then
    return public._duel_out(p_id);
  end if;

  me := case when uid = d.p1 then 'p1' else 'p2' end;
  if me <> d.stage_data ->> 'turn' then
    raise exception 'not_your_turn' using errcode = 'P0001';
  end if;
  if p_right is null or p_right < 0 or p_right > 7 or exists (
       select 1 from jsonb_array_elements(d.stage_data -> 'links') x
       where (x ->> 'r')::integer = p_right) then
    raise exception 'invalid_answer' using errcode = 'P0001';
  end if;

  k := public._parovi_key(p_id, d.stage);
  host := case when public._duel_host(d.stage, d.p1, d.p2) = d.p1 then 'p1' else 'p2' end;
  res := public._parovi_step(d.stage_data, k, host, p_right);
  scorer := res ->> 'scorer';
  perform public._parovi_commit(
    p_id, res -> 'data', k,
    case when scorer = 'p1' then 2 else 0 end,
    case when scorer = 'p2' then 2 else 0 end,
    now() + make_interval(secs => public._parovi_move_seconds()));

  return public._duel_out(p_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Prava
-- ---------------------------------------------------------------------------

revoke execute on function
  public._parovi_move_seconds(), public._duel_play_seconds(text),
  public._parovi_new(uuid, integer), public._parovi_step(jsonb, integer[], text, integer),
  public._parovi_points(jsonb, text),
  public._parovi_commit(uuid, jsonb, integer[], integer, integer, timestamptz),
  public._parovi_key(uuid, integer), public._parovi_timeout(uuid),
  public._duel_generate(uuid), public._duel_tick(uuid)
from public, anon, authenticated;

revoke execute on function public.duel_submit(uuid, integer, jsonb) from public, anon;
grant execute on function public.duel_submit(uuid, integer, jsonb) to authenticated;
revoke execute on function public.duel_parovi_pick(uuid, integer, integer, integer) from public, anon;
grant execute on function public.duel_parovi_pick(uuid, integer, integer, integer) to authenticated;
