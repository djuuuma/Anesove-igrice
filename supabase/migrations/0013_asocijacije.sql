-- Anesove igrice — Šestoboj: mini-igra Asocijacije (`asocijacije`).
-- Pokreni jednom u Supabase SQL editoru, NAKON 0012_parovi_on.sql, pa učitaj
-- supabase/seed/asocijacije_sets.sql (generiše ga `node scripts/build_asocijacije.mjs`).
-- `_duel_stages()` se ovdje NE mijenja — Asocijacije ulaze u partiju tek posebnom migracijom,
-- kad je ekran objavljen (stari klijenti ne znaju prikazati 'asocijacije').
--
-- Pravila (ista su u src/games/sestoboj/logic/asocijacije.ts — drži ih usklađenim!):
-- - prvi igra domaćin; potez = otvori JEDNO polje (dok ima zatvorenih), pa po želji pogađa
--   kolonu (s barem jednim otvorenim poljem) ili konačno rješenje,
-- - tačno → bodovi, kolona se otvori, isti igrač nastavlja (rok 20 s); netačno / „Dalje“ →
--   protivnik (rok 30 s),
-- - kad su sva polja otvorena, svako ima još 2 poteza (tačan odgovor ne troši pokušaj),
-- - kolona = 2 + njena neotvorena polja; konačno = 5 + bodovi svih neriješenih kolona,
-- - istek roka bez otvorenog polja → server otvori nasumično polje; potez ide dalje.
-- Polja 0..15 (kolona = i / 4); cilj pogađanja 0..3 = kolona, 4 = konačno.
-- Svaki potez je JEDAN UPDATE reda duels; bodovi se dodaju odmah.

-- ---------------------------------------------------------------------------
-- Tabela
-- ---------------------------------------------------------------------------

-- Asocijacije (sadržaj: scripts/data/asocijacije.json). Klijent ih ne čita (rješenja!).
-- konacno = [rješenje, ...oblici]; kolone = [{polja: [4 teksta], rjesenje: [rješenje, ...oblici]} × 4]
create table public.asocijacije_sets (
  id text primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  tema text not null,
  konacno jsonb not null check (jsonb_typeof(konacno) = 'array' and jsonb_array_length(konacno) >= 1),
  kolone jsonb not null check (jsonb_typeof(kolone) = 'array' and jsonb_array_length(kolone) = 4),
  active boolean not null default true,
  last_used_at timestamptz
);

alter table public.asocijacije_sets enable row level security;
revoke all on public.asocijacije_sets from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Provjera odgovora (TS: normalizeAnswer / matchesAnswer)
-- ---------------------------------------------------------------------------

create or replace function public._asoc_turn_seconds()
returns integer language sql immutable set search_path = '' as $$ select 30 $$;

create or replace function public._asoc_hit_seconds()
returns integer language sql immutable set search_path = '' as $$ select 20 $$;

-- Mala slova, č/ć → c, š → s, ž → z, đ → dj (dž → dz samo od sebe), bez razmaka i znakova.
create or replace function public._asoc_norm(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(
    lower(translate(replace(replace(coalesce(p, ''), 'Đ', 'dj'), 'đ', 'dj'), 'ČĆŠŽčćšž', 'CCSZccsz')),
    '[^a-z0-9]', '', 'g')
$$;

-- Tačan oblik iz liste, ili osnova glavnog rješenja (5+ slova, bez zadnjeg samoglasnika)
-- + najviše 3 slova nastavka.
create or replace function public._asoc_match(p_guess text, p_accepted jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  g text := public._asoc_norm(p_guess);
  f0 text := public._asoc_norm(p_accepted ->> 0);
  stem text;
begin
  if g = '' then return false; end if;
  if exists (select 1 from jsonb_array_elements_text(p_accepted) a where public._asoc_norm(a) = g) then
    return true;
  end if;
  if length(f0) < 5 then return false; end if;
  stem := case when f0 ~ '[aeiou]$' then left(f0, -1) else f0 end;
  return left(g, length(stem)) = stem and length(g) - length(stem) <= 3;
end;
$$;

-- ---------------------------------------------------------------------------
-- Stanje runde (čiste funkcije nad stage_data; TS: logic/asocijacije.ts)
-- ---------------------------------------------------------------------------

create or replace function public._asoc_is_closed(p jsonb, p_field integer)
returns boolean language sql immutable set search_path = '' as $$
  select jsonb_typeof(p -> 'fields' -> p_field) is distinct from 'string'
$$;

create or replace function public._asoc_all_open(p jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select not exists (select 1 from generate_series(0, 15) i where public._asoc_is_closed(p, i))
$$;

create or replace function public._asoc_finished(p jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select jsonb_typeof(p -> 'final') = 'object'
      or (public._asoc_all_open(p)
          and (p -> 'left' ->> 'p1')::integer <= 0 and (p -> 'left' ->> 'p2')::integer <= 0)
$$;

-- Smije li igrač na potezu pogađati / otvarati (TS: mayGuess / mayOpen).
create or replace function public._asoc_may_guess(p jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select not public._asoc_finished(p) and ((p ->> 'opened')::boolean or public._asoc_all_open(p))
$$;

create or replace function public._asoc_may_open(p jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select not public._asoc_finished(p) and not (p ->> 'opened')::boolean and not public._asoc_all_open(p)
$$;

-- 2 + neotvorena polja kolone (TS: columnPoints).
create or replace function public._asoc_col_points(p jsonb, p_col integer)
returns integer language sql immutable set search_path = '' as $$
  select 2 + count(*)::integer from generate_series(0, 3) r
  where public._asoc_is_closed(p, p_col * 4 + r)
$$;

-- 5 + bodovi neriješenih kolona (TS: finalPoints).
create or replace function public._asoc_final_points(p jsonb)
returns integer language sql immutable set search_path = '' as $$
  select 5 + coalesce(sum(public._asoc_col_points(p, c)), 0)::integer from generate_series(0, 3) c
  where jsonb_typeof(p -> 'cols' -> c) is distinct from 'object'
$$;

-- Bodovi igrača u rundi (TS: roundPoints).
create or replace function public._asoc_points(p jsonb, p_side text)
returns integer language sql immutable set search_path = '' as $$
  select coalesce((select sum((c ->> 'pts')::integer) from jsonb_array_elements(p -> 'cols') c
                   where jsonb_typeof(c) = 'object' and c ->> 'by' = p_side), 0)::integer
       + case when jsonb_typeof(p -> 'final') = 'object' and p -> 'final' ->> 'by' = p_side
              then (p -> 'final' ->> 'pts')::integer else 0 end
$$;

-- Kraj poteza (TS: endTurn). Potez bez otvaranja troši pokušaj; protivnik bez pokušaja se preskače.
create or replace function public._asoc_end_turn(p jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  me text := p ->> 'turn';
  opp text := case when p ->> 'turn' = 'p1' then 'p2' else 'p1' end;
  lft jsonb := p -> 'left';
  nxt text;
begin
  if not (p ->> 'opened')::boolean then
    lft := jsonb_set(lft, array[me], to_jsonb(greatest(0, (lft ->> me)::integer - 1)));
  end if;
  nxt := opp;
  if public._asoc_all_open(p) and (lft ->> opp)::integer <= 0 then nxt := me; end if;
  return p || jsonb_build_object('turn', nxt, 'opened', false, 'left', lft);
end;
$$;

-- Otvori polje (TS: applyOpen). Ispravnost provjerava pozivalac.
create or replace function public._asoc_open_step(p jsonb, p_secret jsonb, p_field integer)
returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_set(p, array['fields', p_field::text], p_secret -> 'fields' -> p_field)
         || jsonb_build_object(
              'opened', true,
              'move', (p ->> 'move')::integer + 1,
              'last', jsonb_build_object('by', p ->> 'turn', 'kind', 'open', 'target', p_field))
$$;

-- Pogađanje (TS: applyGuess). Vraća {data, points, hit}; ispravnost cilja provjerava pozivalac.
create or replace function public._asoc_guess_step(p jsonb, p_secret jsonb, p_target integer, p_text text)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  who text := p ->> 'turn';
  acc jsonb := case when p_target = 4 then p_secret -> 'final' else p_secret -> 'cols' -> p_target end;
  nd jsonb := p || jsonb_build_object('move', (p ->> 'move')::integer + 1);
  pts integer;
  r integer;
begin
  if not public._asoc_match(p_text, acc) then
    nd := nd || jsonb_build_object('last', jsonb_build_object(
      'by', who, 'kind', 'guess', 'target', p_target, 'text', p_text, 'ok', false));
    return jsonb_build_object('data', public._asoc_end_turn(nd), 'points', 0, 'hit', false);
  end if;

  nd := nd || jsonb_build_object('last', jsonb_build_object(
    'by', who, 'kind', 'guess', 'target', p_target, 'text', p_text, 'ok', true));
  if p_target = 4 then
    pts := public._asoc_final_points(p);
    nd := nd || jsonb_build_object('final', jsonb_build_object('word', acc ->> 0, 'by', who, 'pts', pts));
  else
    pts := public._asoc_col_points(p, p_target);
    for r in 0..3 loop
      nd := jsonb_set(nd, array['fields', (p_target * 4 + r)::text], p_secret -> 'fields' -> (p_target * 4 + r));
    end loop;
    nd := jsonb_set(nd, array['cols', p_target::text],
                    jsonb_build_object('word', acc ->> 0, 'by', who, 'pts', pts));
  end if;
  return jsonb_build_object('data', nd, 'points', pts, 'hit', true);
end;
$$;

-- „Dalje“ (TS: applyPass).
create or replace function public._asoc_pass_step(p jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select public._asoc_end_turn(p || jsonb_build_object(
    'move', (p ->> 'move')::integer + 1,
    'last', jsonb_build_object('by', p ->> 'turn', 'kind', 'pass', 'target', -1)))
$$;

-- Istek roka (TS: applyTimeout). Ako mora otvoriti, otvori nasumično zatvoreno polje.
create or replace function public._asoc_timeout_step(p jsonb, p_secret jsonb)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  f integer := -1;
  nd jsonb := p;
begin
  if public._asoc_may_open(p) then
    select i into f from generate_series(0, 15) i where public._asoc_is_closed(p, i) order by random() limit 1;
    nd := jsonb_set(nd, array['fields', f::text], p_secret -> 'fields' -> f) || jsonb_build_object('opened', true);
  end if;
  return public._asoc_end_turn(nd || jsonb_build_object(
    'move', (p ->> 'move')::integer + 1,
    'last', jsonb_build_object('by', p ->> 'turn', 'kind', 'timeout', 'target', f)));
end;
$$;

-- ---------------------------------------------------------------------------
-- Runda u dvoboju
-- ---------------------------------------------------------------------------

-- Izaberi asocijaciju, zapamti tajnu i vrati javni stage_data.
create or replace function public._asoc_new(p_id uuid, p_stage integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  d public.duels;
  s public.asocijacije_sets;
  host text;
begin
  select * into d from public.duels where id = p_id;

  -- Nasumično među 10 najdavnije korištenih, a da nije već bila u ovom dvoboju.
  select * into s from (
    select * from public.asocijacije_sets a
    where a.active and a.id not in (
      select x.data ->> 'set_id' from public.duel_secrets x
      where x.duel_id = p_id and x.stage <> p_stage and x.data ? 'set_id')
    order by a.last_used_at asc nulls first
    limit 10
  ) c order by random() limit 1;
  if s.id is null then
    select * into s from public.asocijacije_sets a where a.active order by random() limit 1;
  end if;
  if s.id is null then
    raise exception 'no_sets' using errcode = 'P0001';
  end if;

  insert into public.duel_secrets (duel_id, stage, data)
  values (p_id, p_stage, jsonb_build_object(
    'set_id', s.id,
    'fields', (select jsonb_agg(q.v order by c.ord, q.ord)
               from jsonb_array_elements(s.kolone) with ordinality c(v, ord),
                    jsonb_array_elements(c.v -> 'polja') with ordinality q(v, ord)),
    'cols', (select jsonb_agg(c.v -> 'rjesenje' order by c.ord)
             from jsonb_array_elements(s.kolone) with ordinality c(v, ord)),
    'final', s.konacno))
  on conflict (duel_id, stage) do update set data = excluded.data, created_at = now();

  update public.asocijacije_sets set last_used_at = now() where id = s.id;

  host := case when public._duel_host(p_stage, d.p1, d.p2) = d.p1 then 'p1' else 'p2' end;
  return jsonb_build_object(
    'type', 'asocijacije',
    'fields', (select jsonb_agg(null::text) from generate_series(1, 16)),
    'cols', '[null, null, null, null]'::jsonb,
    'final', null,
    'turn', host,
    'opened', false,
    'move', 0,
    'left', jsonb_build_object('p1', 2, 'p2', 2),
    'last', null
  );
end;
$$;

create or replace function public._asoc_secret(p_id uuid, p_stage integer)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select s.data from public.duel_secrets s where s.duel_id = p_id and s.stage = p_stage
$$;

-- Upiši novo stanje JEDNIM UPDATE-om: bodovi poteza + ili sljedeći rok, ili kraj runde.
create or replace function public._asoc_commit(
  p_id uuid, p_data jsonb, p_secret jsonb, p_add1 integer, p_add2 integer, p_next timestamptz)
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
  if public._asoc_finished(p_data) then
    host := case when public._duel_host(d.stage, d.p1, d.p2) = d.p1 then 'p1' else 'p2' end;
    update public.duels set
      phase = 'reveal',
      stage_data = p_data,
      stage_result = jsonb_build_object(
        'type', 'asocijacije',
        'host', host,
        'fields', p_secret -> 'fields',
        'cols', (select jsonb_agg(c -> 0) from jsonb_array_elements(p_secret -> 'cols') c),
        'final', p_secret -> 'final' -> 0,
        'p1', jsonb_build_object('points', public._asoc_points(p_data, 'p1')),
        'p2', jsonb_build_object('points', public._asoc_points(p_data, 'p2'))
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

-- Istekao rok poteza. Ako niko nije bio tu duže vrijeme, odradi sve propuštene poteze
-- odjednom (virtuelni rokovi po 30 s), ali i dalje jednim UPDATE-om.
create or replace function public._asoc_timeout(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.duels;
  sec jsonb;
  data jsonb;
  dl timestamptz;
begin
  select * into d from public.duels where id = p_id;
  sec := public._asoc_secret(p_id, d.stage);
  data := d.stage_data;
  dl := d.deadline;
  while not public._asoc_finished(data) and now() > dl + public._duel_grace() loop
    data := public._asoc_timeout_step(data, sec);
    dl := dl + public._duel_grace() + make_interval(secs => public._asoc_turn_seconds());
  end loop;
  perform public._asoc_commit(p_id, data, sec, 0, 0, dl);
end;
$$;

-- Zajednička provjera za poteze. Vraća 'ok', ili 'stale' (zastario/prerani potez ili je
-- upravo odrađen istek → pozivalac samo vrati stanje). Greške: round_closed, not_your_turn.
create or replace function public._asoc_check(d public.duels, p_stage integer, p_move integer)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me text;
begin
  if d.status <> 'playing' or d.phase <> 'play' or d.stage <> p_stage
     or d.stage_data ->> 'type' is distinct from 'asocijacije' then
    raise exception 'round_closed' using errcode = 'P0001';
  end if;
  -- Rok je već prošao: prvo odradi istek (potez je zakasnio).
  if now() > d.deadline + public._duel_grace() then
    perform public._duel_tick(d.id);
    return 'stale';
  end if;
  if now() < d.play_from or p_move is distinct from (d.stage_data ->> 'move')::integer then
    return 'stale';
  end if;
  me := case when (select auth.uid()) = d.p1 then 'p1' else 'p2' end;
  if me <> d.stage_data ->> 'turn' then
    raise exception 'not_your_turn' using errcode = 'P0001';
  end if;
  return 'ok';
end;
$$;

-- ---------------------------------------------------------------------------
-- Potezi (RPC)
-- ---------------------------------------------------------------------------

-- Otvori polje p_field (0..15). `p_move` = stage_data.move koji je klijent vidio.
create or replace function public.duel_asoc_open(p_id uuid, p_stage integer, p_move integer, p_field integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  d public.duels;
  sec jsonb;
begin
  d := public._duel_lock_mine(p_id);
  if public._asoc_check(d, p_stage, p_move) <> 'ok' then return public._duel_out(p_id); end if;
  if not public._asoc_may_open(d.stage_data) or p_field is null or p_field < 0 or p_field > 15
     or not public._asoc_is_closed(d.stage_data, p_field) then
    raise exception 'invalid_answer' using errcode = 'P0001';
  end if;
  sec := public._asoc_secret(p_id, d.stage);
  -- Rok poteza se ne mijenja otvaranjem (cijeli potez ima 30 s).
  perform public._asoc_commit(p_id, public._asoc_open_step(d.stage_data, sec, p_field), sec, 0, 0, d.deadline);
  return public._duel_out(p_id);
end;
$$;

-- Pogađaj: p_target 0..3 = kolona, 4 = konačno; p_text najviše 30 znakova.
create or replace function public.duel_asoc_guess(p_id uuid, p_stage integer, p_move integer, p_target integer, p_text text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  d public.duels;
  sec jsonb;
  res jsonb;
  pts integer;
  me text;
  txt text := btrim(coalesce(p_text, ''));
begin
  d := public._duel_lock_mine(p_id);
  if public._asoc_check(d, p_stage, p_move) <> 'ok' then return public._duel_out(p_id); end if;
  if not public._asoc_may_guess(d.stage_data) then
    raise exception 'must_open' using errcode = 'P0001';
  end if;
  if p_target is null or p_target < 0 or p_target > 4 or length(txt) > 30 or public._asoc_norm(txt) = '' then
    raise exception 'invalid_answer' using errcode = 'P0001';
  end if;
  if p_target = 4 then
    if jsonb_typeof(d.stage_data -> 'final') = 'object' then
      raise exception 'invalid_answer' using errcode = 'P0001';
    end if;
  elsif jsonb_typeof(d.stage_data -> 'cols' -> p_target) = 'object'
     or not exists (select 1 from generate_series(0, 3) r
                    where not public._asoc_is_closed(d.stage_data, p_target * 4 + r)) then
    raise exception 'invalid_answer' using errcode = 'P0001';
  end if;

  sec := public._asoc_secret(p_id, d.stage);
  me := d.stage_data ->> 'turn';
  res := public._asoc_guess_step(d.stage_data, sec, p_target, txt);
  pts := (res ->> 'points')::integer;
  perform public._asoc_commit(
    p_id, res -> 'data', sec,
    case when me = 'p1' then pts else 0 end,
    case when me = 'p2' then pts else 0 end,
    now() + make_interval(secs => case when (res ->> 'hit')::boolean
                                       then public._asoc_hit_seconds()
                                       else public._asoc_turn_seconds() end));
  return public._duel_out(p_id);
end;
$$;

-- „Dalje“: kraj poteza bez pogađanja (tek nakon otvaranja, ili kad su sva polja otvorena).
create or replace function public.duel_asoc_pass(p_id uuid, p_stage integer, p_move integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  d public.duels;
begin
  d := public._duel_lock_mine(p_id);
  if public._asoc_check(d, p_stage, p_move) <> 'ok' then return public._duel_out(p_id); end if;
  if not public._asoc_may_guess(d.stage_data) then
    raise exception 'must_open' using errcode = 'P0001';
  end if;
  perform public._asoc_commit(
    p_id, public._asoc_pass_step(d.stage_data), public._asoc_secret(p_id, d.stage), 0, 0,
    now() + make_interval(secs => public._asoc_turn_seconds()));
  return public._duel_out(p_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Uključivanje u dvoboj (redefinicije iz 0010 s granom za Asocijacije)
-- ---------------------------------------------------------------------------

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
    when 'asocijacije' then public._asoc_turn_seconds()
    else 90 end
$$;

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
             when t = 'asocijacije' then public._asoc_new(p_id, d.stage)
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
    elsif d.stage_data ->> 'type' = 'asocijacije' then
      perform public._asoc_timeout(p_id);
    else
      perform public._duel_resolve(p_id);
    end if;
  elsif d.phase = 'reveal' and now() >= d.deadline then
    perform public._duel_advance(p_id);
  end if;
end;
$$;

-- Isto kao u 0010, ali ni Asocijacije se ne predaju odjednom.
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
  if d.stage_data ->> 'type' in ('parovi', 'asocijacije') then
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

-- ---------------------------------------------------------------------------
-- Prava
-- ---------------------------------------------------------------------------

revoke execute on function
  public._asoc_turn_seconds(), public._asoc_hit_seconds(),
  public._asoc_norm(text), public._asoc_match(text, jsonb),
  public._asoc_is_closed(jsonb, integer), public._asoc_all_open(jsonb), public._asoc_finished(jsonb),
  public._asoc_may_guess(jsonb), public._asoc_may_open(jsonb),
  public._asoc_col_points(jsonb, integer), public._asoc_final_points(jsonb), public._asoc_points(jsonb, text),
  public._asoc_end_turn(jsonb), public._asoc_open_step(jsonb, jsonb, integer),
  public._asoc_guess_step(jsonb, jsonb, integer, text), public._asoc_pass_step(jsonb),
  public._asoc_timeout_step(jsonb, jsonb),
  public._asoc_new(uuid, integer), public._asoc_secret(uuid, integer),
  public._asoc_commit(uuid, jsonb, jsonb, integer, integer, timestamptz),
  public._asoc_timeout(uuid), public._asoc_check(public.duels, integer, integer),
  public._duel_play_seconds(text), public._duel_generate(uuid), public._duel_tick(uuid)
from public, anon, authenticated;

revoke execute on function public.duel_submit(uuid, integer, jsonb) from public, anon;
grant execute on function public.duel_submit(uuid, integer, jsonb) to authenticated;
revoke execute on function public.duel_asoc_open(uuid, integer, integer, integer) from public, anon;
grant execute on function public.duel_asoc_open(uuid, integer, integer, integer) to authenticated;
revoke execute on function public.duel_asoc_guess(uuid, integer, integer, integer, text) from public, anon;
grant execute on function public.duel_asoc_guess(uuid, integer, integer, integer, text) to authenticated;
revoke execute on function public.duel_asoc_pass(uuid, integer, integer) from public, anon;
grant execute on function public.duel_asoc_pass(uuid, integer, integer) to authenticated;
