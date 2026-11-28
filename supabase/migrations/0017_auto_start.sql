-- Anesove igrice — Šestoboj: igre bez izvlačenja kreću same.
-- Pokreni jednom u Supabase SQL editoru, NAKON 0016_asocijacije_kviz_on.sql. Kompatibilno i sa
-- starim klijentima (domaćinovo „Generiši“ i dalje radi, samo rok ističe brže).
--
-- 1) Parovi, Asocijacije i Ko ne zna, ne zna nemaju šta da se izvlači: faza 'generate' traje
--    samo `_duel_auto_seconds()` (dok traje zavjesa s pravilima), pa `_duel_tick` sam pokrene
--    rundu. Slagalica i Moj broj i dalje čekaju domaćinovo „Generiši“ (najviše 30 s).
-- 2) Ko ne zna, ne zna nema ekran s rezultatima: kad istekne prikaz zadnjeg pitanja, partija
--    odmah ide na sljedeću rundu (ili kraj) — jednom izmjenom reda, bez faze 'reveal'.

create or replace function public._duel_auto_seconds()
returns integer
language sql
immutable
set search_path = ''
as $$ select 5 $$;

-- Koliko faza 'generate' čeka za datu igru.
create or replace function public._duel_wait_seconds(p_type text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case when p_type in ('parovi', 'asocijacije', 'kviz')
    then public._duel_auto_seconds() else public._duel_generate_seconds() end
$$;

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
    deadline = now() + make_interval(secs => public._duel_wait_seconds(stages[stage + 1])),
    p1_submitted = false,
    p2_submitted = false,
    updated_at = now()
  where id = p_id;
end;
$$;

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
      deadline = now() + make_interval(secs => public._duel_wait_seconds(d.stages[d.stage + 2])),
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

-- Kao u 0015, ali kraj kviza preskače 'reveal': bodovi zadnjeg koraka i prelaz na sljedeću
-- rundu (ili kraj partije) idu istim UPDATE-om.
create or replace function public._kviz_commit(
  p_id uuid, p_data jsonb, p_sec jsonb, p_add1 integer, p_add2 integer, p_next timestamptz, p_finished boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.duels;
  s1 integer;
  s2 integer;
begin
  select * into d from public.duels where id = p_id;
  update public.duel_secrets set data = p_sec where duel_id = p_id and stage = d.stage;
  if p_finished then
    s1 := d.p1_score + p_add1;
    s2 := d.p2_score + p_add2;
    if d.stage + 1 < cardinality(d.stages) then
      update public.duels set
        stage = d.stage + 1,
        phase = 'generate',
        stage_data = null,
        stage_result = null,
        play_from = null,
        deadline = now() + make_interval(secs => public._duel_wait_seconds(d.stages[d.stage + 2])),
        p1_submitted = false,
        p2_submitted = false,
        p1_score = s1,
        p2_score = s2,
        updated_at = now()
      where id = p_id;
    else
      update public.duels set
        status = 'finished',
        deadline = null,
        p1_score = s1,
        p2_score = s2,
        winner = case when s1 > s2 then p1 when s2 > s1 then p2 else null end,
        updated_at = now()
      where id = p_id;
    end if;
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

revoke execute on function
  public._duel_auto_seconds(), public._duel_wait_seconds(text), public._duel_start_stage(uuid),
  public._duel_advance(uuid),
  public._kviz_commit(uuid, jsonb, jsonb, integer, integer, timestamptz, boolean)
from public, anon, authenticated;
