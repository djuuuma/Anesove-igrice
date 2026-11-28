-- Anesove igrice — Šestoboj: domaćin runde i dugme "Generiši".
-- Pokreni jednom u Supabase SQL editoru, NAKON 0003_duel_ready_fix.sql.
--
-- 1) Svaka runda ima domaćina: runda 1 (stage 0) = igrač koji je napravio sobu (p1),
--    runda 2 = drugi igrač (p2), i tako naizmjenično.
-- 2) Runda počinje u fazi 'generate': zadatak još ne postoji i vrijeme ne teče. Tek kad
--    domaćin pritisne "Generiši", baza napravi brojeve; klijenti ~3 s vrte brojeve
--    (play_from), a zatim teče 60 s. Ako domaćin ne pritisne za 30 s, brojevi se
--    generišu automatski (da partija ne zapne ako domaćin izgubi vezu).
-- 3) Neriješeno u rundi (isti rezultat / jednako blizu) — bodove dobija samo domaćin.

alter table public.duels add column play_from timestamptz;

alter table public.duels drop constraint duels_phase_check;
alter table public.duels
  add constraint duels_phase_check check (phase in ('ready', 'generate', 'play', 'reveal'));

create or replace function public._duel_spin_seconds()
returns integer
language sql
immutable
set search_path = ''
as $$ select 3 $$;

create or replace function public._duel_generate_seconds()
returns integer
language sql
immutable
set search_path = ''
as $$ select 30 $$;

-- Domaćin runde: parne runde (0, 2, …) p1, neparne p2.
create or replace function public._duel_host(p_stage integer, p_p1 uuid, p_p2 uuid)
returns uuid
language sql
immutable
set search_path = ''
as $$ select case when p_stage % 2 = 0 then p_p1 else p_p2 end $$;

-- Pokreni rundu d.stage: čeka se domaćinovo "Generiši".
create or replace function public._duel_start_stage(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.duels set
    phase = 'generate',
    stage_data = null,
    stage_result = null,
    play_from = null,
    deadline = now() + make_interval(secs => public._duel_generate_seconds()),
    p1_submitted = false,
    p2_submitted = false,
    updated_at = now()
  where id = p_id;
end;
$$;

-- Napravi zadatak i pokreni vrijeme (vrtnja brojeva, pa igranje).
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
begin
  select * into d from public.duels where id = p_id;
  t := d.stages[d.stage + 1];
  update public.duels set
    phase = 'play',
    stage_data = public._duel_new_stage_data(t),
    play_from = pf,
    deadline = pf + make_interval(secs => public._duel_play_seconds(t)),
    updated_at = now()
  where id = p_id;
end;
$$;

-- Završi rundu: bodovi (neriješeno → domaćin), pa prikaz rezultata.
create or replace function public._duel_resolve(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.duels;
  a1 jsonb;
  a2 jsonb;
  nums integer[];
  target integer;
  v1 bigint;
  v2 bigint;
  d1 bigint;
  d2 bigint;
  host_is_p1 boolean;
  pts1 integer := 0;
  pts2 integer := 0;
begin
  select * into d from public.duels where id = p_id;
  host_is_p1 := public._duel_host(d.stage, d.p1, d.p2) = d.p1;
  select answer into a1 from public.duel_answers
    where duel_id = p_id and stage = d.stage and user_id = d.p1;
  select answer into a2 from public.duel_answers
    where duel_id = p_id and stage = d.stage and user_id = d.p2;

  if d.stage_data ->> 'type' = 'broj' then
    nums := array(select jsonb_array_elements_text(d.stage_data -> 'numbers')::integer);
    target := (d.stage_data ->> 'target')::integer;
    v1 := public._broj_eval(nums, a1 -> 'rpn');
    v2 := public._broj_eval(nums, a2 -> 'rpn');
    d1 := abs(target - v1);
    d2 := abs(target - v2);

    -- Tačno = 20, inače bliži = 10. Jednako dobro (isti rezultat) → samo domaćin.
    if d1 is not null or d2 is not null then
      if d2 is null or d1 < d2 or (d1 = d2 and host_is_p1) then
        pts1 := case when d1 = 0 then 20 else 10 end;
      else
        pts2 := case when d2 = 0 then 20 else 10 end;
      end if;
    end if;

    update public.duels set
      phase = 'reveal',
      stage_result = jsonb_build_object(
        'type', 'broj',
        'host', case when host_is_p1 then 'p1' else 'p2' end,
        'p1', jsonb_build_object('rpn', a1 -> 'rpn', 'value', v1, 'points', pts1),
        'p2', jsonb_build_object('rpn', a2 -> 'rpn', 'value', v2, 'points', pts2)
      ),
      p1_score = p1_score + pts1,
      p2_score = p2_score + pts2,
      deadline = now() + make_interval(secs => public._duel_reveal_seconds()),
      updated_at = now()
    where id = p_id;
  end if;
end;
$$;

-- Nakon prikaza rezultata: sljedeća runda (čeka "Generiši") ili kraj — jednom izmjenom.
create or replace function public._duel_advance(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.duels;
begin
  select * into d from public.duels where id = p_id;
  if d.stage + 1 < cardinality(d.stages) then
    update public.duels set
      stage = d.stage + 1,
      phase = 'generate',
      stage_data = null,
      stage_result = null,
      play_from = null,
      deadline = now() + make_interval(secs => public._duel_generate_seconds()),
      p1_submitted = false,
      p2_submitted = false,
      updated_at = now()
    where id = p_id;
  else
    update public.duels set
      status = 'finished',
      deadline = null,
      winner = case
        when p1_score > p2_score then p1
        when p2_score > p1_score then p2
        else null end,
      updated_at = now()
    where id = p_id;
  end if;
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
    perform public._duel_resolve(p_id);
  elsif d.phase = 'reveal' and now() >= d.deadline then
    perform public._duel_advance(p_id);
  end if;
end;
$$;

-- Domaćin runde pritisne "Generiši".
create or replace function public.duel_generate(p_id uuid)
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
  if d.status = 'playing' and d.phase = 'generate' then
    if (select auth.uid()) is distinct from public._duel_host(d.stage, d.p1, d.p2) then
      raise exception 'not_host' using errcode = 'P0001';
    end if;
    perform public._duel_generate(p_id);
  end if;
  return public._duel_out(p_id);
end;
$$;

revoke execute on function
  public._duel_spin_seconds(), public._duel_generate_seconds(),
  public._duel_host(integer, uuid, uuid), public._duel_generate(uuid)
from public, anon, authenticated;

revoke execute on function public.duel_generate(uuid) from public, anon;
grant execute on function public.duel_generate(uuid) to authenticated;
