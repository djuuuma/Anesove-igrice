-- Anesove igrice — Šestoboj: dvoboji uživo (sobe s kodom, runde, bodovi).
-- Pokreni jednom u Supabase SQL editoru, NAKON 0001_init.sql.
--
-- Baza je "sudija": generiše zadatke, prima odgovore, računa bodove i pomjera runde.
-- Klijenti tabelu duels samo čitaju (RLS: samo svoje partije) i slušaju je preko Realtime-a;
-- sve izmjene idu preko RPC funkcija ispod. Tačni odgovori protivnika se ne vide dok
-- runda ne završi (duel_answers klijent ne može čitati).

insert into public.games (id, name) values ('sestoboj', 'Šestoboj')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Tabele
-- ---------------------------------------------------------------------------

create table public.duels (
  id uuid primary key default gen_random_uuid(),
  code text not null check (code ~ '^[A-Z2-9]{4}$'),
  status text not null default 'waiting'
    check (status in ('waiting', 'playing', 'finished', 'cancelled')),
  p1 uuid not null references public.profiles (id) on delete cascade,
  p2 uuid references public.profiles (id) on delete cascade,
  p1_name text not null,
  p2_name text,
  stages text[] not null,                 -- npr. {broj,broj}; kasnije puna lista mini-igara
  stage integer not null default 0,       -- indeks u stages
  phase text not null default 'play' check (phase in ('play', 'reveal')),
  stage_data jsonb,                       -- javni dio zadatka (vide ga oba igrača)
  stage_result jsonb,                     -- odgovori i bodovi runde (puni se na kraju runde)
  deadline timestamptz,                   -- kraj igranja (play) ili kraj prikaza rezultata (reveal)
  p1_submitted boolean not null default false,
  p2_submitted boolean not null default false,
  p1_score integer not null default 0,
  p2_score integer not null default 0,
  winner uuid,                            -- null nakon kraja = neriješeno
  forfeit_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (p2 is null or p2 <> p1)
);

-- Kod je jedinstven samo među sobama koje čekaju protivnika.
create unique index duels_code_waiting_key on public.duels (code) where status = 'waiting';
create index duels_p1_status_idx on public.duels (p1, status, created_at desc);
create index duels_p2_status_idx on public.duels (p2, status, created_at desc);

create table public.duel_answers (
  duel_id uuid not null references public.duels (id) on delete cascade,
  stage integer not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  answer jsonb not null,
  created_at timestamptz not null default now(),
  primary key (duel_id, stage, user_id)
);

create index duel_answers_user_idx on public.duel_answers (user_id);

-- ---------------------------------------------------------------------------
-- RLS i prava
-- ---------------------------------------------------------------------------

alter table public.duels enable row level security;
alter table public.duel_answers enable row level security;

create policy duels_select_own on public.duels
  for select to authenticated
  using ((select auth.uid()) = p1 or (select auth.uid()) = p2);

-- duel_answers: nema politika => klijent ih ne može ni čitati ni pisati.

revoke all on public.duels, public.duel_answers from anon, authenticated;
grant select on public.duels to authenticated;

-- Realtime: klijenti slušaju izmjene svog reda (RLS važi i za Realtime).
alter publication supabase_realtime add table public.duels;

-- ---------------------------------------------------------------------------
-- Pomoćne funkcije (nisu dostupne preko API-ja)
-- ---------------------------------------------------------------------------

-- Redoslijed rundi u partiji. Za sada je gotova samo mini-igra 'broj' (Tačan broj).
create or replace function public._duel_stages()
returns text[]
language sql
immutable
set search_path = ''
as $$ select array['broj', 'broj']::text[] $$;

create or replace function public._duel_play_seconds(p_type text)
returns integer
language sql
immutable
set search_path = ''
as $$ select case p_type when 'broj' then 60 else 60 end $$;

-- Koliko traje prikaz rezultata runde prije sljedeće.
create or replace function public._duel_reveal_seconds()
returns integer
language sql
immutable
set search_path = ''
as $$ select 10 $$;

-- Tolerancija za kašnjenje mreže pri predaji odgovora nakon isteka vremena.
create or replace function public._duel_grace()
returns interval
language sql
immutable
set search_path = ''
as $$ select interval '2 seconds' $$;

-- Novi zadatak za mini-igru.
create or replace function public._duel_new_stage_data(p_type text)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
begin
  if p_type = 'broj' then
    return jsonb_build_object(
      'type', 'broj',
      'numbers', jsonb_build_array(
        1 + floor(random() * 9)::int,
        1 + floor(random() * 9)::int,
        1 + floor(random() * 9)::int,
        1 + floor(random() * 9)::int,
        (array[10, 15, 20])[1 + floor(random() * 3)::int],
        (array[25, 50, 75, 100])[1 + floor(random() * 4)::int]
      ),
      'target', 100 + floor(random() * 900)::int
    );
  end if;
  raise exception 'unknown_stage_type' using errcode = 'P0001';
end;
$$;

-- Tačan broj: izračunaj RPN izraz (indeksi brojeva 0..5 i znakovi + - * /).
-- Pravila kao u src/games/sestoboj/logic/broj.ts: svaki broj najviše jednom, dijeljenje
-- bez ostatka, bez dijeljenja nulom. Vraća null ako je izraz neispravan.
create or replace function public._broj_eval(p_numbers integer[], p_rpn jsonb)
returns bigint
language plpgsql
immutable
set search_path = ''
as $$
declare
  stack bigint[] := '{}';
  used boolean[] := array[false, false, false, false, false, false];
  tok jsonb;
  s text;
  idx integer;
  a bigint;
  b bigint;
  r bigint;
  n integer;
begin
  if p_rpn is null or jsonb_typeof(p_rpn) <> 'array'
     or jsonb_array_length(p_rpn) = 0 or jsonb_array_length(p_rpn) > 11
     or coalesce(cardinality(p_numbers), 0) <> 6 then
    return null;
  end if;

  for tok in select value from jsonb_array_elements(p_rpn) loop
    s := tok #>> '{}';
    if jsonb_typeof(tok) = 'number' then
      if s !~ '^[0-5]$' then return null; end if;
      idx := s::integer + 1;
      if used[idx] then return null; end if;
      used[idx] := true;
      stack := stack || p_numbers[idx]::bigint;
    elsif jsonb_typeof(tok) = 'string' and s in ('+', '-', '*', '/') then
      n := coalesce(cardinality(stack), 0);
      if n < 2 then return null; end if;
      b := stack[n];
      a := stack[n - 1];
      stack := stack[1:n - 2];
      if s = '+' then r := a + b;
      elsif s = '-' then r := a - b;
      elsif s = '*' then r := a * b;
      else
        if b = 0 or a % b <> 0 then return null; end if;
        r := a / b;
      end if;
      if abs(r) >= 1000000000000 then return null; end if;
      stack := stack || r;
    else
      return null;
    end if;
  end loop;

  if coalesce(cardinality(stack), 0) <> 1 then return null; end if;
  return stack[1];
end;
$$;

-- Pokreni rundu d.stage (novi zadatak, rok, poništi predaje).
create or replace function public._duel_start_stage(p_id uuid)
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
  t := d.stages[d.stage + 1];
  update public.duels set
    phase = 'play',
    stage_data = public._duel_new_stage_data(t),
    stage_result = null,
    deadline = now() + make_interval(secs => public._duel_play_seconds(t)),
    p1_submitted = false,
    p2_submitted = false,
    updated_at = now()
  where id = p_id;
end;
$$;

-- Završi trenutnu rundu: izračunaj bodove i pređi na prikaz rezultata.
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
  pts1 integer := 0;
  pts2 integer := 0;
begin
  select * into d from public.duels where id = p_id;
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

    -- Tačno = 20 bodova. Ako niko nije tačan, bliži dobija 10 (jednako blizu = oba).
    if d1 = 0 then pts1 := 20; end if;
    if d2 = 0 then pts2 := 20; end if;
    if coalesce(d1, 1) <> 0 and coalesce(d2, 1) <> 0 then
      if d1 is not null and (d2 is null or d1 <= d2) then pts1 := 10; end if;
      if d2 is not null and (d1 is null or d2 <= d1) then pts2 := 10; end if;
    end if;

    update public.duels set
      phase = 'reveal',
      stage_result = jsonb_build_object(
        'type', 'broj',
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

-- Nakon prikaza rezultata: sljedeća runda ili kraj partije.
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
    update public.duels set stage = stage + 1 where id = p_id;
    perform public._duel_start_stage(p_id);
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

-- Pomjeri partiju ako je rok prošao (poziva se pod zaključanim redom).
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
  if d.phase = 'play' and now() > d.deadline + public._duel_grace() then
    perform public._duel_resolve(p_id);
  elsif d.phase = 'reveal' and now() >= d.deadline then
    perform public._duel_advance(p_id);
  end if;
end;
$$;

-- Odgovor koji klijent dobija iz svakog RPC-a: red partije + vrijeme servera.
create or replace function public._duel_out(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'duel', (select to_jsonb(d) from public.duels d where d.id = p_id),
    'now', now()
  )
$$;

-- Zaključaj partiju i provjeri da je pozivalac jedan od igrača.
create or replace function public._duel_lock_mine(p_id uuid)
returns public.duels
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.duels;
begin
  select * into d from public.duels where id = p_id for update;
  if not found or (select auth.uid()) is null
     or ((select auth.uid()) <> d.p1 and (select auth.uid()) is distinct from d.p2) then
    raise exception 'duel_not_found' using errcode = 'P0001';
  end if;
  return d;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC funkcije za klijenta
-- ---------------------------------------------------------------------------

-- Napravi sobu i vrati je (kod dijeliš protivniku).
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
  new_code text;
  new_id uuid;
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  tries integer := 0;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  select username into uname from public.profiles where id = uid;
  if uname is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;

  -- Stare sobe istog igrača koje još čekaju se otkazuju.
  update public.duels set status = 'cancelled', updated_at = now()
  where p1 = uid and status = 'waiting';

  loop
    tries := tries + 1;
    new_code := '';
    for i in 1..4 loop
      new_code := new_code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    begin
      insert into public.duels (code, p1, p1_name, stages)
      values (new_code, uid, uname, public._duel_stages())
      returning id into new_id;
      exit;
    exception when unique_violation then
      if tries >= 20 then raise; end if;
    end;
  end loop;

  return public._duel_out(new_id);
end;
$$;

-- Uđi u sobu s kodom; partija odmah počinje.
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

  -- Moje sobe koje čekaju više ne trebaju.
  update public.duels set status = 'cancelled', updated_at = now()
  where p1 = uid and status = 'waiting';

  update public.duels set
    p2 = uid, p2_name = uname, status = 'playing', stage = 0, updated_at = now()
  where id = d.id;
  perform public._duel_start_stage(d.id);

  return public._duel_out(d.id);
end;
$$;

-- Trenutno stanje (i pomjeranje partije ako je rok prošao). Klijent ga zove kad istekne
-- vrijeme i povremeno kao rezervu ako Realtime zakaže.
create or replace function public.duel_sync(p_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public._duel_lock_mine(p_id);
  perform public._duel_tick(p_id);
  return public._duel_out(p_id);
end;
$$;

-- Predaj odgovor za rundu p_stage. Drugi odgovor u istoj rundi se ignoriše.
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

-- Izađi: soba koja čeka se otkazuje, partija u toku se predaje (protivnik pobjeđuje).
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
  if d.status = 'waiting' then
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

-- Moja partija koja je u toku ili soba koja čeka (za nastavak nakon osvježavanja).
-- Vraća null ako je nema.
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
    and (status = 'playing' or (status = 'waiting' and created_at > now() - interval '2 hours'))
  order by created_at desc
  limit 1;
  if d_id is null then return null; end if;
  return public.duel_sync(d_id);
end;
$$;

-- Pomoćne funkcije nisu za API; RPC samo za prijavljene.
revoke execute on function
  public._duel_stages(), public._duel_play_seconds(text), public._duel_reveal_seconds(),
  public._duel_grace(), public._duel_new_stage_data(text), public._broj_eval(integer[], jsonb),
  public._duel_start_stage(uuid), public._duel_resolve(uuid), public._duel_advance(uuid),
  public._duel_tick(uuid), public._duel_out(uuid), public._duel_lock_mine(uuid)
from public, anon, authenticated;

revoke execute on function
  public.duel_create(), public.duel_join(text), public.duel_sync(uuid),
  public.duel_submit(uuid, integer, jsonb), public.duel_leave(uuid), public.duel_my_active()
from public, anon;
grant execute on function
  public.duel_create(), public.duel_join(text), public.duel_sync(uuid),
  public.duel_submit(uuid, integer, jsonb), public.duel_leave(uuid), public.duel_my_active()
to authenticated;
