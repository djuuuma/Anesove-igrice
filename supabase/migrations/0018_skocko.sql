-- Anesove igrice — Šestoboj: mini-igra Skocko (`sifra`).
-- Pokreni jednom u Supabase SQL editoru, NAKON 0017_auto_start.sql.
-- Sama migracija ne uključuje Skocko u partiju (to radi 0019_skocko_on.sql nakon objave UI-ja).
--
-- Pravila (vidi docs/plan-skocko.md i src/games/sestoboj/logic/skocko.ts — MORAJU se poklapati):
--   * Tajna je 4 znaka 0..5 (smiju se ponavljati), u duel_secrets.data = {"secret": [...]}
--     (klijent je ne može čitati); javna postaje tek u stage_result na kraju runde.
--   * Igrač na potezu = domaćin runde (_duel_host). Ima 6 pokušaja i 60 s ukupno.
--   * Ako ne pogodi (6 promašaja ili istek vremena), protivnik dobija jedan, 7. pokušaj:
--     3 s najave (play_from), pa 15 s.
--   * Bodovi: pogodak u 1.–4. pokušaju 20, 5. → 15, 6. → 10, protivnikov 7. → 10.
--   * Svaki pokušaj ide kroz duel_skocko_guess i upisuje se u stage_data.guesses
--     ({by, combo, red, yellow}) JEDNOM izmjenom reda (Realtime), pa protivnik gleda uživo.
--   * Runda kreće sama (kao Parovi/Kviz): 5 s u 'generate', bez „Generiši“.
--
-- Funkcije _duel_play_seconds, _duel_wait_seconds, _duel_generate, _duel_tick i duel_submit
-- su prepisane iz baze (stanje nakon 0017) i dopunjene samo granom za 'sifra'.

-- ---------------------------------------------------------------------------
-- Pomoćne funkcije
-- ---------------------------------------------------------------------------

-- {crveni, žuti}: crveni = isti znak na istom mjestu; žuti = zajednički znakovi − crveni.
create or replace function public._skocko_feedback(p_secret integer[], p_guess integer[])
returns integer[]
language plpgsql
immutable
set search_path = ''
as $$
declare
  red integer := 0;
  common integer := 0;
begin
  for i in 1..4 loop
    if p_secret[i] = p_guess[i] then red := red + 1; end if;
  end loop;
  for k in 0..5 loop
    common := common + least(
      (select count(*) from unnest(p_secret) s where s = k),
      (select count(*) from unnest(p_guess) g where g = k)
    )::integer;
  end loop;
  return array[red, common - red];
end;
$$;

-- Bodovi za pogodak u pokušaju p_attempt (7 = protivnikov dodatni pokušaj).
create or replace function public._skocko_points(p_attempt integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case
    when p_attempt between 1 and 4 then 20
    when p_attempt = 5 then 15
    when p_attempt in (6, 7) then 10
    else 0 end
$$;

-- Najava protivnikovog 7. pokušaja i njegovo trajanje.
create or replace function public._skocko_handover_seconds()
returns integer
language sql
immutable
set search_path = ''
as $$ select 3 $$;

create or replace function public._skocko_extra_seconds()
returns integer
language sql
immutable
set search_path = ''
as $$ select 15 $$;

create or replace function public._duel_play_seconds(p_type text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_type
    when 'rijec' then 60
    when 'broj' then 90
    when 'sifra' then 60
    when 'parovi' then public._parovi_move_seconds()
    when 'asocijacije' then public._asoc_turn_seconds()
    when 'kviz' then 0
    else 90 end
$$;

create or replace function public._duel_wait_seconds(p_type text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case when p_type in ('parovi', 'asocijacije', 'kviz', 'sifra')
    then public._duel_auto_seconds() else public._duel_generate_seconds() end
$$;

-- Nova runda Skocka: tajna u duel_secrets, javno samo prazna tabla.
create or replace function public._skocko_new(p_id uuid, p_stage integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  insert into public.duel_secrets (duel_id, stage, data)
  values (p_id, p_stage, jsonb_build_object('secret', jsonb_build_array(
    floor(random() * 6)::int, floor(random() * 6)::int,
    floor(random() * 6)::int, floor(random() * 6)::int
  )))
  on conflict (duel_id, stage) do update set data = excluded.data, created_at = now();
  return jsonb_build_object('type', 'sifra', 'turn', 'host', 'guesses', '[]'::jsonb);
end;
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
             when t = 'kviz' then public._kviz_new(p_id, d.stage)
             when t = 'sifra' then public._skocko_new(p_id, d.stage)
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

-- Tajna kombinacija trenutne runde.
create or replace function public._skocko_secret(p_id uuid, p_stage integer)
returns integer[]
language sql
stable
security definer
set search_path = ''
as $$
  select array(select jsonb_array_elements_text(x.data -> 'secret')::integer)
  from public.duel_secrets x where x.duel_id = p_id and x.stage = p_stage
$$;

-- Kraj runde Skocka: zadnje stanje pokušaja, bodovi i tajna — jednom izmjenom.
create or replace function public._skocko_finish(p_id uuid, p_data jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.duels;
  host_is_p1 boolean;
  n integer;
  lg jsonb;
  solved text;
  att integer;
  pts integer := 0;
  pts1 integer := 0;
  pts2 integer := 0;
begin
  select * into d from public.duels where id = p_id;
  host_is_p1 := public._duel_host(d.stage, d.p1, d.p2) = d.p1;
  n := jsonb_array_length(coalesce(p_data -> 'guesses', '[]'::jsonb));
  if n > 0 then
    lg := p_data -> 'guesses' -> (n - 1);
    if (lg ->> 'red')::integer = 4 then
      solved := lg ->> 'by';
      -- Protivnik uvijek igra „7. pokušaj“, i kad je domaćinu ranije isteklo vrijeme.
      att := case when p_data ->> 'turn' = 'opponent' then 7 else n end;
      pts := public._skocko_points(att);
    end if;
  end if;
  pts1 := case when solved = 'p1' then pts else 0 end;
  pts2 := case when solved = 'p2' then pts else 0 end;

  update public.duels set
    phase = 'reveal',
    stage_data = p_data,
    stage_result = jsonb_build_object(
      'type', 'sifra',
      'host', case when host_is_p1 then 'p1' else 'p2' end,
      'secret', to_jsonb(public._skocko_secret(p_id, d.stage)),
      'solved_by', solved,
      'attempt', att,
      'p1', jsonb_build_object('points', pts1),
      'p2', jsonb_build_object('points', pts2)
    ),
    p1_score = p1_score + pts1,
    p2_score = p2_score + pts2,
    deadline = now() + make_interval(secs => public._duel_reveal_seconds()),
    updated_at = now()
  where id = p_id;
end;
$$;

-- Igrač na potezu nije pogodio: 7. pokušaj dobija protivnik (najava, pa 15 s).
create or replace function public._skocko_to_opponent(p_id uuid, p_data jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  pf timestamptz := now() + make_interval(secs => public._skocko_handover_seconds());
begin
  update public.duels set
    stage_data = jsonb_set(p_data, '{turn}', '"opponent"'),
    play_from = pf,
    deadline = pf + make_interval(secs => public._skocko_extra_seconds()),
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
  elsif d.phase = 'play' and d.stage_data ->> 'type' = 'kviz' then
    perform public._kviz_advance(p_id);
  elsif d.phase = 'play' and now() > d.deadline + public._duel_grace() then
    if d.stage_data ->> 'type' = 'parovi' then
      perform public._parovi_timeout(p_id);
    elsif d.stage_data ->> 'type' = 'asocijacije' then
      perform public._asoc_timeout(p_id);
    elsif d.stage_data ->> 'type' = 'sifra' then
      if d.stage_data ->> 'turn' = 'host' then
        perform public._skocko_to_opponent(p_id, d.stage_data);
      else
        perform public._skocko_finish(p_id, d.stage_data);
      end if;
    else
      perform public._duel_resolve(p_id);
    end if;
  elsif d.phase = 'reveal' and now() >= d.deadline then
    perform public._duel_advance(p_id);
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC
-- ---------------------------------------------------------------------------

-- Skocko ne prima odgovore ovuda (samo duel_skocko_guess).
create or replace function public.duel_submit(p_id uuid, p_stage integer, p_answer jsonb)
returns jsonb
language plpgsql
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
  if d.stage_data ->> 'type' in ('parovi', 'asocijacije', 'kviz', 'sifra') then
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

-- Jedan pokušaj u Skocku: p_combo = 4 znaka 0..5.
create or replace function public.duel_skocko_guess(p_id uuid, p_stage integer, p_combo integer[])
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  d public.duels;
  host uuid;
  turn text;
  n integer;
  sec integer[];
  fb integer[];
  data jsonb;
begin
  d := public._duel_lock_mine(p_id);
  if d.status <> 'playing' or d.phase <> 'play' or d.stage <> p_stage
     or coalesce(d.stage_data ->> 'type', '') <> 'sifra'
     or now() > d.deadline + public._duel_grace() then
    raise exception 'round_closed' using errcode = 'P0001';
  end if;
  if d.play_from is not null and now() < d.play_from - interval '1 second' then
    raise exception 'too_early' using errcode = 'P0001';
  end if;
  if p_combo is null or cardinality(p_combo) <> 4
     or exists (select 1 from unnest(p_combo) x where x is null or x < 0 or x > 5) then
    raise exception 'invalid_answer' using errcode = 'P0001';
  end if;

  host := public._duel_host(d.stage, d.p1, d.p2);
  turn := d.stage_data ->> 'turn';
  if (turn = 'host' and uid is distinct from host) or (turn = 'opponent' and uid = host) then
    raise exception 'not_your_turn' using errcode = 'P0001';
  end if;
  n := jsonb_array_length(d.stage_data -> 'guesses');
  if turn = 'host' and n >= 6 then
    raise exception 'round_closed' using errcode = 'P0001';
  end if;

  sec := public._skocko_secret(p_id, d.stage);
  if cardinality(sec) is distinct from 4 then raise exception 'round_closed' using errcode = 'P0001'; end if;
  fb := public._skocko_feedback(sec, p_combo);

  data := jsonb_set(d.stage_data, '{guesses}', (d.stage_data -> 'guesses') || jsonb_build_array(
    jsonb_build_object(
      'by', case when uid = d.p1 then 'p1' else 'p2' end,
      'combo', to_jsonb(p_combo),
      'red', fb[1],
      'yellow', fb[2]
    )
  ));

  if fb[1] = 4 or turn = 'opponent' then
    perform public._skocko_finish(p_id, data);
  elsif n + 1 >= 6 then
    perform public._skocko_to_opponent(p_id, data);
  else
    update public.duels set stage_data = data, updated_at = now() where id = p_id;
  end if;

  return public._duel_out(p_id);
end;
$$;

-- Pomoćne funkcije nisu za API; RPC samo za prijavljene.
revoke execute on function
  public._skocko_feedback(integer[], integer[]), public._skocko_points(integer),
  public._skocko_handover_seconds(), public._skocko_extra_seconds(),
  public._duel_play_seconds(text), public._duel_wait_seconds(text),
  public._skocko_new(uuid, integer), public._duel_generate(uuid),
  public._skocko_secret(uuid, integer), public._skocko_finish(uuid, jsonb),
  public._skocko_to_opponent(uuid, jsonb), public._duel_tick(uuid)
from public, anon, authenticated;

revoke execute on function
  public.duel_submit(uuid, integer, jsonb), public.duel_skocko_guess(uuid, integer, integer[])
from public, anon;
grant execute on function
  public.duel_submit(uuid, integer, jsonb), public.duel_skocko_guess(uuid, integer, integer[])
to authenticated;
