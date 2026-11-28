-- Anesove igrice — Šestoboj: mini-igra Ko ne zna, ne zna (`kviz`).
-- Pokreni jednom u Supabase SQL editoru, NAKON 0013_asocijacije.sql (redefiniše funkcije iz 0013
-- i zadržava grane za Parove i Asocijacije), pa učitaj supabase/seed/kviz_questions.sql
-- (generiše ga `node scripts/build_kviz.mjs`). Ne zavisi od 0014 (to samo mijenja spisak rundi).
-- `_duel_stages()` se ovdje NE mijenja — kviz ulazi u partiju tek posebnom migracijom, kad je
-- ekran objavljen (stari klijenti ne znaju prikazati 'kviz').
--
-- Pravila (ista su u src/games/sestoboj/logic/kviz.ts — drži ih usklađenim!):
-- - 10 pitanja (4 laka, 4 srednja, 2 teška), svako s 4 odgovora; oba igrača odgovaraju
--   istovremeno, jedan odgovor po pitanju (0..3) ili „Ne znam“ (−1),
-- - prvi TAČAN odgovor +6 (brzina = ms od početka pitanja, mjeri server; isti ms → domaćin),
--   tačan ali sporiji 0, netačan −3, „Ne znam“ / bez odgovora 0,
-- - pitanje se zatvara čim oba odgovore ili nakon 10 s (+ 0,5 s za mrežu); tačan odgovor se
--   prikazuje 3 s, pa slijedi sljedeće pitanje.
-- Koraci u stage_data.step: 'intro' (vrtnja; pitanje se još ne šalje, da se ne može pročitati
-- unaprijed) → 'ask' → 'show' → 'ask' … → phase 'reveal'. U fazi play je `deadline` kraj
-- trenutnog koraka. Svaki prelaz je JEDAN UPDATE reda duels; bodovi se dodaju odmah.
-- Izbori igrača dok traje pitanje stoje samo u duel_secrets (protivnik ih ne vidi).

-- ---------------------------------------------------------------------------
-- Tabela
-- ---------------------------------------------------------------------------

-- Pitanja (sadržaj: scripts/data/kviz.json). Klijent ih ne čita (tačni odgovori!).
create table public.kviz_questions (
  id text primary key check (id ~ '^[a-z]{3}-[0-9]{3}$'),
  kategorija text not null check (length(kategorija) between 1 and 40),
  tezina smallint not null check (tezina between 1 and 3),
  pitanje text not null check (length(pitanje) between 1 and 200),
  tacan text not null check (length(tacan) between 1 and 40),
  netacni jsonb not null check (jsonb_typeof(netacni) = 'array' and jsonb_array_length(netacni) = 3),
  active boolean not null default true,
  last_used_at timestamptz
);

alter table public.kviz_questions enable row level security;
revoke all on public.kviz_questions from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Konstante i bodovanje
-- ---------------------------------------------------------------------------

create or replace function public._kviz_answer_seconds()
returns integer language sql immutable set search_path = '' as $$ select 10 $$;

create or replace function public._kviz_show_seconds()
returns integer language sql immutable set search_path = '' as $$ select 3 $$;

-- Kasni odgovor (mreža) se prima još ovoliko nakon roka pitanja.
create or replace function public._kviz_grace()
returns interval language sql immutable set search_path = '' as $$ select interval '500 milliseconds' $$;

-- Bodovi jednog pitanja (TS: kvizPoints). p1/p2 = {c, ms} ili JSON null (nije odgovorio).
create or replace function public._kviz_points(p_correct integer, p1 jsonb, p2 jsonb, p_host text)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  c1 integer := case when jsonb_typeof(p1) = 'object' then (p1 ->> 'c')::integer end;
  c2 integer := case when jsonb_typeof(p2) = 'object' then (p2 ->> 'c')::integer end;
  r1 boolean := coalesce(c1 = p_correct, false);
  r2 boolean := coalesce(c2 = p_correct, false);
  s1 integer := 0;
  s2 integer := 0;
  m1 integer;
  m2 integer;
begin
  if r1 and r2 then
    m1 := (p1 ->> 'ms')::integer;
    m2 := (p2 ->> 'ms')::integer;
    if m1 < m2 or (m1 = m2 and p_host = 'p1') then s1 := 6; else s2 := 6; end if;
  elsif r1 then s1 := 6;
  elsif r2 then s2 := 6;
  end if;
  if c1 is not null and c1 >= 0 and not r1 then s1 := -3; end if;
  if c2 is not null and c2 >= 0 and not r2 then s2 := -3; end if;
  return jsonb_build_object('p1', s1, 'p2', s2);
end;
$$;

-- ---------------------------------------------------------------------------
-- Stanje runde (čiste funkcije nad jsonb)
-- ---------------------------------------------------------------------------

-- Tajna: {ids: [10], qs: [{k, p, o: [4], c} × 10], picks: {p1, p2}, res: [last × zatvorena]}.
create or replace function public._kviz_secret(p_id uuid, p_stage integer)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select s.data from public.duel_secrets s where s.duel_id = p_id and s.stage = p_stage
$$;

-- Javno stanje za pitanje p_q (korak 'ask').
create or replace function public._kviz_ask(p_sec jsonb, p_q integer, p_from timestamptz, p_hist jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'type', 'kviz',
    'n', jsonb_array_length(p_sec -> 'qs'),
    'q', p_q,
    'step', 'ask',
    'q_from', to_jsonb(p_from),
    'kategorija', p_sec -> 'qs' -> p_q -> 'k',
    'pitanje', p_sec -> 'qs' -> p_q -> 'p',
    'odgovori', p_sec -> 'qs' -> p_q -> 'o',
    'answered', jsonb_build_object('p1', false, 'p2', false),
    'last', null,
    'hist', p_hist
  )
$$;

-- Zatvori trenutno pitanje: bodovi, 'show', historija. Vraća {data, sec, p1, p2 (bodovi)}.
create or replace function public._kviz_close(p_data jsonb, p_sec jsonb, p_host text)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  q integer := (p_data ->> 'q')::integer;
  c integer := (p_sec -> 'qs' -> q ->> 'c')::integer;
  a jsonb := p_sec -> 'picks' -> 'p1';
  b jsonb := p_sec -> 'picks' -> 'p2';
  pts jsonb := public._kviz_points(c, a, b, p_host);
  last jsonb;
begin
  last := jsonb_build_object(
    'correct', c,
    'p1', jsonb_build_object(
      'c', case when jsonb_typeof(a) = 'object' then a -> 'c' end,
      'ms', case when jsonb_typeof(a) = 'object' then a -> 'ms' end,
      'pts', pts -> 'p1'),
    'p2', jsonb_build_object(
      'c', case when jsonb_typeof(b) = 'object' then b -> 'c' end,
      'ms', case when jsonb_typeof(b) = 'object' then b -> 'ms' end,
      'pts', pts -> 'p2'));
  return jsonb_build_object(
    'data', p_data || jsonb_build_object(
      'step', 'show',
      'last', last,
      'hist', coalesce(p_data -> 'hist', '[]'::jsonb) || jsonb_build_array(pts)),
    'sec', p_sec || jsonb_build_object(
      'picks', jsonb_build_object('p1', null, 'p2', null),
      'res', coalesce(p_sec -> 'res', '[]'::jsonb) || jsonb_build_array(last)),
    'p1', pts -> 'p1',
    'p2', pts -> 'p2');
end;
$$;

-- Rezultat runde za reveal.
create or replace function public._kviz_result(p_sec jsonb, p_data jsonb, p_host text)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'type', 'kviz',
    'host', p_host,
    'pitanja', coalesce((
      select jsonb_agg(jsonb_build_object(
        'pitanje', q.v -> 'p',
        'odgovori', q.v -> 'o',
        'correct', q.v -> 'c',
        'p1', p_sec -> 'res' -> (q.i - 1)::integer -> 'p1',
        'p2', p_sec -> 'res' -> (q.i - 1)::integer -> 'p2') order by q.i)
      from jsonb_array_elements(p_sec -> 'qs') with ordinality q(v, i)
      where q.i <= jsonb_array_length(coalesce(p_sec -> 'res', '[]'::jsonb))), '[]'::jsonb),
    'p1', jsonb_build_object('points',
      (select coalesce(sum((h ->> 'p1')::integer), 0) from jsonb_array_elements(p_data -> 'hist') h)),
    'p2', jsonb_build_object('points',
      (select coalesce(sum((h ->> 'p2')::integer), 0) from jsonb_array_elements(p_data -> 'hist') h))
  )
$$;

-- ---------------------------------------------------------------------------
-- Nova runda
-- ---------------------------------------------------------------------------

-- Izaberi 10 pitanja: po težini nasumično među 30 najdavnije korištenih, bez pitanja koja su
-- već bila u ovom dvoboju; redoslijed od lakših ka težim, odgovori izmiješani.
create or replace function public._kviz_new(p_id uuid, p_stage integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  chosen text[];
  qs jsonb := '[]'::jsonb;
  r record;
  opts text[];
begin
  with used as (
    select jsonb_array_elements_text(x.data -> 'ids') id from public.duel_secrets x
    where x.duel_id = p_id and x.stage <> p_stage and x.data ? 'ids'
  ), ranked as (
    select k.id, k.tezina,
      row_number() over (partition by k.tezina order by k.last_used_at asc nulls first, random()) r1
    from public.kviz_questions k
    where k.active and k.id not in (select id from used)
  ), pool as (
    select p.id, p.tezina, row_number() over (partition by p.tezina order by random()) r2
    from ranked p where p.r1 <= 30
  )
  select array_agg(p.id) into chosen from pool p
  where p.r2 <= case p.tezina when 1 then 4 when 2 then 4 else 2 end;
  chosen := coalesce(chosen, '{}');

  -- Premalo pitanja neke težine → dopuni bilo kojim aktivnim.
  if cardinality(chosen) < 10 then
    chosen := chosen || array(
      select k.id from public.kviz_questions k
      where k.active and not (k.id = any (chosen))
      order by random() limit 10 - cardinality(chosen));
  end if;
  if cardinality(chosen) < 10 then
    raise exception 'no_sets' using errcode = 'P0001';
  end if;

  for r in
    select k.* from public.kviz_questions k where k.id = any (chosen) order by k.tezina, random()
  loop
    opts := array(
      select o from unnest(array[r.tacan] || array(select jsonb_array_elements_text(r.netacni))) o
      order by random());
    qs := qs || jsonb_build_array(jsonb_build_object(
      'id', r.id, 'k', r.kategorija, 'p', r.pitanje, 'o', to_jsonb(opts),
      'c', array_position(opts, r.tacan) - 1));
  end loop;

  insert into public.duel_secrets (duel_id, stage, data)
  values (p_id, p_stage, jsonb_build_object(
    'ids', to_jsonb(chosen), 'qs', qs,
    'picks', jsonb_build_object('p1', null, 'p2', null), 'res', '[]'::jsonb))
  on conflict (duel_id, stage) do update set data = excluded.data, created_at = now();

  update public.kviz_questions set last_used_at = now() where id = any (chosen);

  return jsonb_build_object(
    'type', 'kviz',
    'n', 10,
    'q', 0,
    'step', 'intro',
    'q_from', null,
    'kategorija', null,
    'pitanje', null,
    'odgovori', null,
    'answered', jsonb_build_object('p1', false, 'p2', false),
    'last', null,
    'hist', '[]'::jsonb
  );
end;
$$;

-- Upiši novo stanje: tajnu, pa JEDAN UPDATE reda duels (sljedeći rok ili kraj runde).
create or replace function public._kviz_commit(
  p_id uuid, p_data jsonb, p_sec jsonb, p_add1 integer, p_add2 integer, p_next timestamptz, p_finished boolean)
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
  update public.duel_secrets set data = p_sec where duel_id = p_id and stage = d.stage;
  if p_finished then
    host := case when public._duel_host(d.stage, d.p1, d.p2) = d.p1 then 'p1' else 'p2' end;
    update public.duels set
      phase = 'reveal',
      stage_data = p_data,
      stage_result = public._kviz_result(p_sec, p_data, host),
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

-- Odradi sve istekle korake (poziva se pod zaključanim redom). Ako niko nije bio tu duže
-- vrijeme, propuštena pitanja se zatvore bez odgovora (virtuelni rokovi), a zadnji napravljeni
-- korak dobija puno vrijeme od sada. Sve jednim UPDATE-om.
create or replace function public._kviz_advance(p_id uuid)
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
  host text;
  r jsonb;
  st text;
  q integer;
  add1 integer := 0;
  add2 integer := 0;
  changed boolean := false;
  fin boolean := false;
  kind text;
begin
  select * into d from public.duels where id = p_id;
  if d.status <> 'playing' or d.phase <> 'play' or d.stage_data ->> 'type' is distinct from 'kviz'
     or d.deadline is null then
    return;
  end if;
  sec := public._kviz_secret(p_id, d.stage);
  data := d.stage_data;
  dl := d.deadline;
  host := case when public._duel_host(d.stage, d.p1, d.p2) = d.p1 then 'p1' else 'p2' end;

  loop
    st := data ->> 'step';
    q := (data ->> 'q')::integer;
    if st in ('intro', 'show') and now() >= dl then
      if st = 'show' and q + 1 >= jsonb_array_length(sec -> 'qs') then
        fin := true;
        changed := true;
        exit;
      end if;
      data := public._kviz_ask(sec, case when st = 'intro' then 0 else q + 1 end, dl, data -> 'hist');
      dl := dl + make_interval(secs => public._kviz_answer_seconds());
      kind := 'ask';
      changed := true;
    elsif st = 'ask' and now() > dl + public._kviz_grace() then
      r := public._kviz_close(data, sec, host);
      data := r -> 'data';
      sec := r -> 'sec';
      add1 := add1 + (r ->> 'p1')::integer;
      add2 := add2 + (r ->> 'p2')::integer;
      dl := dl + public._kviz_grace() + make_interval(secs => public._kviz_show_seconds());
      kind := 'show';
      changed := true;
    else
      exit;
    end if;
  end loop;

  if not changed then return; end if;
  if not fin then
    if kind = 'ask' then
      data := jsonb_set(data, '{q_from}', to_jsonb(now()));
      dl := now() + make_interval(secs => public._kviz_answer_seconds());
    else
      dl := now() + make_interval(secs => public._kviz_show_seconds());
    end if;
  end if;
  perform public._kviz_commit(p_id, data, sec, add1, add2, dl, fin);
end;
$$;

-- ---------------------------------------------------------------------------
-- Odgovor (RPC)
-- ---------------------------------------------------------------------------

-- p_q = broj pitanja koje je klijent vidio; p_choice 0..3 ili −1 („Ne znam“).
-- Zastario / dupli / preran odgovor → bez greške, samo vrati stanje.
create or replace function public.duel_kviz_answer(p_id uuid, p_stage integer, p_q integer, p_choice integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  d public.duels;
  sec jsonb;
  data jsonb;
  me text;
  him text;
  ms integer;
  host text;
  r jsonb;
begin
  d := public._duel_lock_mine(p_id);
  if d.status <> 'playing' or d.phase <> 'play' or d.stage <> p_stage
     or d.stage_data ->> 'type' is distinct from 'kviz' then
    raise exception 'round_closed' using errcode = 'P0001';
  end if;
  if p_choice is null or p_choice < -1 or p_choice > 3 then
    raise exception 'invalid_answer' using errcode = 'P0001';
  end if;

  -- Prvo odradi istekle korake (zakasnio odgovor, ili niko nije zvao sync).
  perform public._kviz_advance(p_id);
  select * into d from public.duels where id = p_id;
  data := d.stage_data;
  if d.phase <> 'play' or data ->> 'step' <> 'ask' or p_q is distinct from (data ->> 'q')::integer
     or now() < (data ->> 'q_from')::timestamptz then
    return public._duel_out(p_id);
  end if;

  me := case when (select auth.uid()) = d.p1 then 'p1' else 'p2' end;
  him := case when me = 'p1' then 'p2' else 'p1' end;
  sec := public._kviz_secret(p_id, d.stage);
  if jsonb_typeof(sec -> 'picks' -> me) = 'object' then
    return public._duel_out(p_id);
  end if;

  -- now() = početak transakcije, tj. dolazak zahtjeva (prije čekanja na zaključan red).
  ms := greatest(0, floor(extract(epoch from (now() - (data ->> 'q_from')::timestamptz)) * 1000))::integer;
  sec := jsonb_set(sec, array['picks', me], jsonb_build_object('c', p_choice, 'ms', ms));
  data := jsonb_set(data, array['answered', me], 'true'::jsonb);

  if jsonb_typeof(sec -> 'picks' -> him) = 'object' then
    host := case when public._duel_host(d.stage, d.p1, d.p2) = d.p1 then 'p1' else 'p2' end;
    r := public._kviz_close(data, sec, host);
    perform public._kviz_commit(p_id, r -> 'data', r -> 'sec', (r ->> 'p1')::integer, (r ->> 'p2')::integer,
      now() + make_interval(secs => public._kviz_show_seconds()), false);
  else
    perform public._kviz_commit(p_id, data, sec, 0, 0, d.deadline, false);
  end if;
  return public._duel_out(p_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Uključivanje u dvoboj (redefinicije iz 0013 s granom za kviz)
-- ---------------------------------------------------------------------------

-- Za kviz je ovo trajanje uvoda nakon vrtnje: 0 → `deadline` = play_from (kraj vrtnje), kad
-- `_kviz_advance` otvara prvo pitanje.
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
    when 'kviz' then 0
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
             when t = 'kviz' then public._kviz_new(p_id, d.stage)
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
  elsif d.phase = 'play' and d.stage_data ->> 'type' = 'kviz' then
    perform public._kviz_advance(p_id); -- kviz ima svoje rokove po koraku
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

-- Isto kao u 0013, ali ni kviz se ne predaje odjednom.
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
  if d.stage_data ->> 'type' in ('parovi', 'asocijacije', 'kviz') then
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
  public._kviz_answer_seconds(), public._kviz_show_seconds(), public._kviz_grace(),
  public._kviz_points(integer, jsonb, jsonb, text), public._kviz_secret(uuid, integer),
  public._kviz_ask(jsonb, integer, timestamptz, jsonb), public._kviz_close(jsonb, jsonb, text),
  public._kviz_result(jsonb, jsonb, text), public._kviz_new(uuid, integer),
  public._kviz_commit(uuid, jsonb, jsonb, integer, integer, timestamptz, boolean),
  public._kviz_advance(uuid),
  public._duel_play_seconds(text), public._duel_generate(uuid), public._duel_tick(uuid)
from public, anon, authenticated;

revoke execute on function public.duel_submit(uuid, integer, jsonb) from public, anon;
grant execute on function public.duel_submit(uuid, integer, jsonb) to authenticated;
revoke execute on function public.duel_kviz_answer(uuid, integer, integer, integer) from public, anon;
grant execute on function public.duel_kviz_answer(uuid, integer, integer, integer) to authenticated;
