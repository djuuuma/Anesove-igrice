-- Anesove igrice — Šestoboj, popravka i "spreman" korak.
-- Pokreni jednom u Supabase SQL editoru, NAKON 0002_duels.sql.
--
-- 1) Popravka: prelazak na sljedeću rundu je sada JEDNA izmjena reda. Ranije su bile dvije
--    (prvo broj runde, pa novi zadatak), pa je Realtime poslao i međustanje, zbog čega su
--    igrači ostajali na ekranu prethodne runde.
-- 2) Novo: nakon ulaska u sobu partija čeka da OBA igrača pritisnu "Spreman sam!"
--    (phase = 'ready'). Izlazak u tom koraku samo otkazuje sobu (nema predaje/pobjede).

alter table public.duels
  add column p1_ready boolean not null default false,
  add column p2_ready boolean not null default false;

alter table public.duels drop constraint duels_phase_check;
alter table public.duels
  add constraint duels_phase_check check (phase in ('ready', 'play', 'reveal'));

-- Nakon prikaza rezultata: sljedeća runda (jednom izmjenom) ili kraj partije.
create or replace function public._duel_advance(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.duels;
  t text;
begin
  select * into d from public.duels where id = p_id;
  if d.stage + 1 < cardinality(d.stages) then
    t := d.stages[d.stage + 2];
    update public.duels set
      stage = d.stage + 1,
      phase = 'play',
      stage_data = public._duel_new_stage_data(t),
      stage_result = null,
      deadline = now() + make_interval(secs => public._duel_play_seconds(t)),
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

-- Uđi u sobu s kodom; partija čeka da oba igrača budu spremna.
create or replace function public.duel_join(p_code text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  uname text;
  d public.duels;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  select username into uname from public.profiles where id = uid;
  if uname is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;

  select * into d from public.duels
  where code = upper(trim(coalesce(p_code, ''))) and status = 'waiting'
    and created_at > now() - interval '2 hours'
  for update;
  if not found then raise exception 'duel_not_found' using errcode = 'P0001'; end if;
  if d.p1 = uid then raise exception 'own_duel' using errcode = 'P0001'; end if;

  update public.duels set status = 'cancelled', updated_at = now()
  where p1 = uid and status = 'waiting';

  update public.duels set
    p2 = uid, p2_name = uname, status = 'playing', stage = 0, phase = 'ready',
    stage_data = null, stage_result = null, deadline = null,
    p1_ready = false, p2_ready = false, updated_at = now()
  where id = d.id;

  return public._duel_out(d.id);
end;
$$;

-- "Spreman sam!" — kad su oba spremna, počinje prva runda.
create or replace function public.duel_ready(p_id uuid)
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
  if d.status = 'playing' and d.phase = 'ready' then
    update public.duels set
      p1_ready = p1_ready or uid = p1,
      p2_ready = p2_ready or uid = p2,
      updated_at = now()
    where id = p_id
    returning * into d;
    if d.p1_ready and d.p2_ready then
      perform public._duel_start_stage(p_id);
    end if;
  end if;
  return public._duel_out(p_id);
end;
$$;

-- Izađi: soba koja čeka ili partija koja još nije počela se otkazuje,
-- partija u toku se predaje (protivnik pobjeđuje).
create or replace function public.duel_leave(p_id uuid)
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
  if d.status = 'waiting' or (d.status = 'playing' and d.phase = 'ready') then
    update public.duels set status = 'cancelled', updated_at = now() where id = p_id;
  elsif d.status = 'playing' then
    update public.duels set
      status = 'finished',
      deadline = null,
      forfeit_by = uid,
      winner = case when uid = p1 then p2 else p1 end,
      updated_at = now()
    where id = p_id;
  end if;
  return public._duel_out(p_id);
end;
$$;

-- Partija koja nije počela (niko nije spreman) ne visi vječno kao "aktivna".
create or replace function public.duel_my_active()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  d_id uuid;
begin
  if uid is null then return null; end if;
  select id into d_id from public.duels
  where (p1 = uid or p2 = uid)
    and ((status = 'playing' and (phase <> 'ready' or updated_at > now() - interval '2 hours'))
      or (status = 'waiting' and created_at > now() - interval '2 hours'))
  order by created_at desc
  limit 1;
  if d_id is null then return null; end if;
  return public.duel_sync(d_id);
end;
$$;

revoke execute on function public.duel_ready(uuid) from public, anon;
grant execute on function public.duel_ready(uuid) to authenticated;
