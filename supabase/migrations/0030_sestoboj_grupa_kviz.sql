-- Anesove igrice — Šestoboj: grupna igra, faza 4 plana (docs/plan-sestoboj-grupa.md):
-- Ko ne zna, ne zna (`kviz`) za 2–6 igrača.
-- Pokreni jednom u Supabase SQL editoru, NAKON 0029_sestoboj_grupe.sql. Može se pokrenuti ponovo.
-- `_grupa_stages` se ovdje NE mijenja: kviz ulazi u grupnu partiju tek s
-- 0031_sestoboj_grupa_kviz_on.sql, kad je klijent koji ga zna prikazati objavljen na main
-- (stari klijenti ne znaju prikazati grupni kviz).
--
-- Pravila (moraju odgovarati src/games/sestoboj/logic/grupaKviz.ts):
--  * 15 pitanja (6 lakih, 6 srednjih, 3 teška), svako s 4 odgovora; svi odgovaraju istovremeno,
--    jedan odgovor po pitanju (0..3) ili „Ne znam“ (−1).
--  * Najbrži TAČAN odgovor +6 (brzina = ms od početka pitanja, mjeri server); isti ms → svi
--    najbrži dobiju +6. Tačan ali sporiji 0, netačan −3, „Ne znam“ / bez odgovora 0.
--  * Pitanje traje 10 s (+ 0,5 s za mrežu) ili se zatvara čim odgovore svi aktivni igrači; zatim
--    se tačan odgovor i odgovori svih igrača (s vremenom) prikazuju 4 s.
--  * Igrač koji je izašao ne učestvuje: njegov odgovor se ne broji, bodovi ostaju zamrznuti.
--  * Kao u dvoboju nema faze 'reveal': kraj zadnjeg pitanja i prelaz na sljedeću rundu (ili kraj
--    partije) idu istim UPDATE-om.
--
-- Koraci u stage_data.step: 'intro' (vrtnja; pitanje se još ne šalje) → 'ask' → 'show' → … .
-- U fazi play je `deadline` kraj trenutnog koraka. Svaki prelaz je JEDAN UPDATE reda grupe;
-- bodovi se dodaju odmah (i u stage_points te runde).
-- igraci[].submitted u koraku 'ask' = „odgovorio na ovo pitanje“ (semafor), poništava se na
-- svakom novom pitanju. Sami izbori dok traje pitanje stoje samo u grupa_secrets.
--
-- stage_data = {type, n, q, step, q_from, kategorija, pitanje, odgovori,
--               last: {correct, igraci: [{c, ms, pts}]} | null, hist: [[bodovi po mjestu]]}
-- grupa_secrets.data = {ids, qs: [{id, k, p, o, c}], picks: [{c, ms} | null po mjestu], res: [last]}

-- ---------------------------------------------------------------------------
-- Konstante i bodovanje
-- ---------------------------------------------------------------------------

create or replace function public._grupa_kviz_questions()
returns integer language sql immutable set search_path = '' as $$ select 15 $$;

-- Prikaz tačnog odgovora (do 6 igrača na listi, pa malo duže nego u dvoboju).
create or replace function public._grupa_kviz_show_seconds()
returns integer language sql immutable set search_path = '' as $$ select 4 $$;

-- Bodovi jednog pitanja po mjestu (TS: scoreKvizGrupa). p_picks = niz po mjestu: {c, ms} ili
-- JSON null (nije odgovorio / izašao).
create or replace function public._grupa_kviz_points(p_correct integer, p_picks jsonb)
returns integer[]
language plpgsql
immutable
set search_path = ''
as $$
declare
  n integer := coalesce(jsonb_array_length(p_picks), 0);
  best integer;
  e jsonb;
  c integer;
  pts integer[] := '{}';
begin
  select min((x ->> 'ms')::integer) into best
  from jsonb_array_elements(p_picks) x
  where jsonb_typeof(x) = 'object' and (x ->> 'c')::integer = p_correct;
  for i in 0 .. n - 1 loop
    e := p_picks -> i;
    c := case when jsonb_typeof(e) = 'object' then (e ->> 'c')::integer end;
    pts[i + 1] := case
      when c is null then 0
      when c = p_correct then case when (e ->> 'ms')::integer = best then 6 else 0 end
      when c >= 0 then -3
      else 0 end;
  end loop;
  return pts;
end;
$$;

-- Pobjednik po bodovima iz niza igrača (kao _grupa_finish): jedini aktivni s najviše bodova.
create or replace function public._grupa_winner(p_igraci jsonb)
returns uuid
language sql
immutable
set search_path = ''
as $$
  with a as (
    select e ->> 'id' as id, (e ->> 'score')::integer as score
    from jsonb_array_elements(p_igraci) e
    where not coalesce((e ->> 'left')::boolean, false)
  )
  select case when count(*) = 1 then min(a.id)::uuid end
  from a where a.score = (select max(score) from a)
$$;

-- ---------------------------------------------------------------------------
-- Stanje runde (čiste funkcije nad jsonb)
-- ---------------------------------------------------------------------------

create or replace function public._grupa_kviz_secret(p_id uuid, p_stage integer)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select s.data from public.grupa_secrets s where s.grupa_id = p_id and s.stage = p_stage
$$;

-- Niz od p_n JSON null-ova (izbori na početku pitanja).
create or replace function public._grupa_nulls(p_n integer)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select coalesce(jsonb_agg('null'::jsonb), '[]'::jsonb) from generate_series(1, greatest(p_n, 0))
$$;

-- Javno stanje za pitanje p_q (korak 'ask').
create or replace function public._grupa_kviz_ask(p_sec jsonb, p_q integer, p_from timestamptz, p_hist jsonb)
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
    'last', null,
    'hist', p_hist
  )
$$;

-- Zatvori trenutno pitanje: bodovi, korak 'show', historija. Odgovori igrača koji su izašli se
-- ne broje. Vraća {data, sec, pts: [bodovi po mjestu]}.
create or replace function public._grupa_kviz_close(p_data jsonb, p_sec jsonb, p_igraci jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  q integer := (p_data ->> 'q')::integer;
  c integer := (p_sec -> 'qs' -> q ->> 'c')::integer;
  n integer := jsonb_array_length(p_igraci);
  picks jsonb;
  pts integer[];
  lst jsonb := '[]'::jsonb;
  e jsonb;
  last jsonb;
begin
  select coalesce(jsonb_agg(
    case when coalesce((ig ->> 'left')::boolean, false) then 'null'::jsonb
         else coalesce(p_sec -> 'picks' -> (ord - 1)::integer, 'null'::jsonb) end
    order by ord), '[]'::jsonb)
  into picks
  from jsonb_array_elements(p_igraci) with ordinality t(ig, ord);
  pts := public._grupa_kviz_points(c, picks);
  for i in 0 .. n - 1 loop
    e := picks -> i;
    lst := lst || jsonb_build_array(jsonb_build_object(
      'c', case when jsonb_typeof(e) = 'object' then e -> 'c' end,
      'ms', case when jsonb_typeof(e) = 'object' then e -> 'ms' end,
      'pts', pts[i + 1]));
  end loop;
  last := jsonb_build_object('correct', c, 'igraci', lst);
  return jsonb_build_object(
    'data', p_data || jsonb_build_object(
      'step', 'show',
      'last', last,
      'hist', coalesce(p_data -> 'hist', '[]'::jsonb) || jsonb_build_array(to_jsonb(pts))),
    'sec', p_sec || jsonb_build_object(
      'picks', public._grupa_nulls(n),
      'res', coalesce(p_sec -> 'res', '[]'::jsonb) || jsonb_build_array(last)),
    'pts', to_jsonb(pts));
end;
$$;

-- jsonb niz brojeva → integer[].
create or replace function public._grupa_int_array(p jsonb)
returns integer[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(array(select x::integer from jsonb_array_elements_text(
    case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end) x), '{}')
$$;

-- ---------------------------------------------------------------------------
-- Nova runda
-- ---------------------------------------------------------------------------

-- Izaberi 15 pitanja: po težini (6/6/3) nasumično među 30 najdavnije korištenih; redoslijed od
-- lakših ka težim, odgovori izmiješani. Tajna ide u grupa_secrets, javno je samo 'intro'.
create or replace function public._grupa_kviz_new(p_id uuid, p_stage integer, p_n integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  total integer := public._grupa_kviz_questions();
  chosen text[];
  qs jsonb := '[]'::jsonb;
  r record;
  opts text[];
begin
  with ranked as (
    select k.id, k.tezina,
      row_number() over (partition by k.tezina order by k.last_used_at asc nulls first, random()) r1
    from public.kviz_questions k
    where k.active
  ), pool as (
    select p.id, p.tezina, row_number() over (partition by p.tezina order by random()) r2
    from ranked p where p.r1 <= 30
  )
  select array_agg(p.id) into chosen from pool p
  where p.r2 <= case p.tezina when 1 then 6 when 2 then 6 else 3 end;
  chosen := coalesce(chosen, '{}');

  -- Premalo pitanja neke težine → dopuni bilo kojim aktivnim.
  if cardinality(chosen) < total then
    chosen := chosen || array(
      select k.id from public.kviz_questions k
      where k.active and not (k.id = any (chosen))
      order by random() limit total - cardinality(chosen));
  end if;
  if cardinality(chosen) < total then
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

  insert into public.grupa_secrets (grupa_id, stage, data)
  values (p_id, p_stage, jsonb_build_object(
    'ids', to_jsonb(chosen), 'qs', qs, 'picks', public._grupa_nulls(p_n), 'res', '[]'::jsonb))
  on conflict (grupa_id, stage) do update set data = excluded.data;

  update public.kviz_questions set last_used_at = now() where id = any (chosen);

  return jsonb_build_object(
    'type', 'kviz',
    'n', total,
    'q', 0,
    'step', 'intro',
    'q_from', null,
    'kategorija', null,
    'pitanje', null,
    'odgovori', null,
    'last', null,
    'hist', '[]'::jsonb
  );
end;
$$;

-- Upiši novo stanje: tajnu, pa JEDAN UPDATE reda grupe. p_igraci = niz igrača PRIJE dodavanja
-- bodova (pozivalac u njemu već postavi submitted). p_add = bodovi po mjestu.
-- p_finished: zadnje pitanje je zatvoreno → sljedeća runda ili kraj partije istim UPDATE-om.
create or replace function public._grupa_kviz_commit(
  p_id uuid, p_igraci jsonb, p_data jsonb, p_sec jsonb, p_add integer[], p_next timestamptz, p_finished boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.grupe;
  n integer;
  cur integer[];
  tot integer[] := '{}';
  ig jsonb;
  sp jsonb;
begin
  select * into g from public.grupe where id = p_id;
  n := jsonb_array_length(p_igraci);
  update public.grupa_secrets set data = p_sec where grupa_id = p_id and stage = g.stage;
  cur := public._grupa_int_array(g.stage_points -> g.stage::text);
  for i in 1 .. n loop
    tot[i] := coalesce(cur[i], 0) + coalesce(p_add[i], 0);
  end loop;
  sp := g.stage_points || jsonb_build_object(g.stage::text, to_jsonb(tot));
  ig := public._grupa_add_scores(p_igraci, p_add);

  if not p_finished then
    update public.grupe set
      stage_data = p_data,
      igraci = ig,
      stage_points = sp,
      deadline = p_next,
      updated_at = now()
    where id = p_id;
  elsif g.stage + 1 < cardinality(g.stages) then
    update public.grupe set
      stage = g.stage + 1,
      phase = 'generate',
      stage_data = null,
      stage_result = null,
      play_from = null,
      deadline = now() + make_interval(secs => public._duel_auto_seconds()),
      igraci = public._grupa_set_all(ig, 'submitted', 'false'::jsonb),
      stage_points = sp,
      updated_at = now()
    where id = p_id;
  else
    update public.grupe set
      status = 'finished',
      deadline = null,
      igraci = ig,
      stage_points = sp,
      winner = public._grupa_winner(ig),
      ended_early = false,
      updated_at = now()
    where id = p_id;
  end if;
end;
$$;

-- Odradi sve istekle korake (poziva se pod zaključanim redom). Ako niko nije bio tu duže
-- vrijeme, propuštena pitanja se zatvore bez odgovora (virtuelni rokovi), a zadnji napravljeni
-- korak dobija puno vrijeme od sada. Sve jednim UPDATE-om.
create or replace function public._grupa_kviz_advance(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.grupe;
  sec jsonb;
  data jsonb;
  ig jsonb;
  dl timestamptz;
  r jsonb;
  st text;
  q integer;
  n integer;
  plus integer[] := '{}';
  pts integer[];
  changed boolean := false;
  fin boolean := false;
  kind text;
begin
  select * into g from public.grupe where id = p_id;
  if g.status <> 'playing' or g.phase <> 'play' or g.stage_data ->> 'type' is distinct from 'kviz'
     or g.deadline is null then
    return;
  end if;
  sec := public._grupa_kviz_secret(p_id, g.stage);
  data := g.stage_data;
  ig := g.igraci;
  dl := g.deadline;
  n := jsonb_array_length(ig);
  for i in 1 .. n loop plus[i] := 0; end loop;

  loop
    st := data ->> 'step';
    q := (data ->> 'q')::integer;
    if st in ('intro', 'show') and now() >= dl then
      if st = 'show' and q + 1 >= jsonb_array_length(sec -> 'qs') then
        fin := true;
        changed := true;
        exit;
      end if;
      data := public._grupa_kviz_ask(sec, case when st = 'intro' then 0 else q + 1 end, dl, data -> 'hist');
      ig := public._grupa_set_all(ig, 'submitted', 'false'::jsonb);
      dl := dl + make_interval(secs => public._kviz_answer_seconds());
      kind := 'ask';
      changed := true;
    elsif st = 'ask' and now() > dl + public._kviz_grace() then
      r := public._grupa_kviz_close(data, sec, ig);
      data := r -> 'data';
      sec := r -> 'sec';
      pts := public._grupa_int_array(r -> 'pts');
      for i in 1 .. n loop plus[i] := plus[i] + coalesce(pts[i], 0); end loop;
      dl := dl + public._kviz_grace() + make_interval(secs => public._grupa_kviz_show_seconds());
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
      dl := now() + make_interval(secs => public._grupa_kviz_show_seconds());
    end if;
  end if;
  perform public._grupa_kviz_commit(p_id, ig, data, sec, plus, dl, fin);
end;
$$;

-- Zatvori trenutno pitanje odmah (svi aktivni su odgovorili). p_igraci / p_sec = stanje s
-- upravo upisanim odgovorom (još nije u bazi).
create or replace function public._grupa_kviz_close_now(p_id uuid, p_igraci jsonb, p_data jsonb, p_sec jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r jsonb := public._grupa_kviz_close(p_data, p_sec, p_igraci);
begin
  perform public._grupa_kviz_commit(p_id, p_igraci, r -> 'data', r -> 'sec',
    public._grupa_int_array(r -> 'pts'),
    now() + make_interval(secs => public._grupa_kviz_show_seconds()), false);
end;
$$;

-- ---------------------------------------------------------------------------
-- Odgovor (RPC)
-- ---------------------------------------------------------------------------

-- p_q = broj pitanja koje je klijent vidio; p_choice 0..3 ili −1 („Ne znam“).
-- Zastario / dupli / preran odgovor → bez greške, samo vrati stanje.
create or replace function public.grupa_kviz_answer(p_id uuid, p_stage integer, p_q integer, p_choice integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  g public.grupe;
  sec jsonb;
  data jsonb;
  ig jsonb;
  s integer;
  ms integer;
begin
  g := public._grupa_lock_mine(p_id);
  if g.status <> 'playing' or g.phase <> 'play' or g.stage <> p_stage
     or g.stage_data ->> 'type' is distinct from 'kviz' then
    raise exception 'round_closed' using errcode = 'P0001';
  end if;
  if p_choice is null or p_choice < -1 or p_choice > 3 then
    raise exception 'invalid_answer' using errcode = 'P0001';
  end if;
  s := public._grupa_seat(g.igraci, (select auth.uid()));
  if coalesce((g.igraci -> s ->> 'left')::boolean, false) then
    raise exception 'round_closed' using errcode = 'P0001';
  end if;

  -- Prvo odradi istekle korake (zakasnio odgovor, ili niko nije zvao sync).
  perform public._grupa_kviz_advance(p_id);
  select * into g from public.grupe where id = p_id;
  data := g.stage_data;
  if g.status <> 'playing' or g.phase <> 'play' or data ->> 'type' is distinct from 'kviz'
     or data ->> 'step' <> 'ask' or p_q is distinct from (data ->> 'q')::integer
     or now() < (data ->> 'q_from')::timestamptz then
    return public._grupa_out(p_id);
  end if;

  sec := public._grupa_kviz_secret(p_id, g.stage);
  if jsonb_typeof(sec -> 'picks' -> s) = 'object' then
    return public._grupa_out(p_id);
  end if;

  -- now() = početak transakcije, tj. dolazak zahtjeva (prije čekanja na zaključan red).
  ms := greatest(0, floor(extract(epoch from (now() - (data ->> 'q_from')::timestamptz)) * 1000))::integer;
  sec := jsonb_set(sec, array['picks', s::text], jsonb_build_object('c', p_choice, 'ms', ms));
  ig := jsonb_set(g.igraci, array[s::text, 'submitted'], 'true'::jsonb);

  if public._grupa_all_submitted(ig) then
    perform public._grupa_kviz_close_now(p_id, ig, data, sec);
  else
    perform public._grupa_kviz_commit(p_id, ig, data, sec, '{}', g.deadline, false);
  end if;
  return public._grupa_out(p_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Uključivanje u grupnu igru (redefinicije iz 0029 s granom za kviz)
-- ---------------------------------------------------------------------------

-- Za kviz je _duel_play_seconds('kviz') = 0: `deadline` = play_from (kraj vrtnje), kad
-- _grupa_kviz_advance otvara prvo pitanje.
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
  sd jsonb;
begin
  select * into g from public.grupe where id = p_id;
  t := g.stages[g.stage + 1];
  sd := case when t = 'kviz' then public._grupa_kviz_new(p_id, g.stage, jsonb_array_length(g.igraci))
             else public._duel_new_stage_data(t) end;
  update public.grupe set
    phase = 'play',
    stage_data = sd,
    play_from = pf,
    deadline = pf + make_interval(secs => public._duel_play_seconds(t)),
    updated_at = now()
  where id = p_id;
end;
$$;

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
  elsif g.phase = 'play' and g.stage_data ->> 'type' = 'kviz' then
    perform public._grupa_kviz_advance(p_id); -- kviz ima svoje rokove po koraku
  elsif g.phase = 'play' and now() > g.deadline + public._duel_grace() then
    perform public._grupa_resolve(p_id);
  elsif g.phase = 'reveal' and now() >= g.deadline then
    perform public._grupa_advance(p_id);
  end if;
end;
$$;

-- Kao u 0029, plus: u kvizu se pitanje zatvara čim su odgovorili svi preostali igrači.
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
      elsif g.phase = 'play' and g.stage_data ->> 'type' = 'kviz' and g.stage_data ->> 'step' = 'ask'
            and public._grupa_all_submitted(g.igraci) then
        perform public._grupa_kviz_close_now(p_id, g.igraci, g.stage_data,
          public._grupa_kviz_secret(p_id, g.stage));
      end if;
    end if;
  end if;
  return public._grupa_out(p_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Prava
-- ---------------------------------------------------------------------------

revoke execute on function
  public._grupa_kviz_questions(), public._grupa_kviz_show_seconds(),
  public._grupa_kviz_points(integer, jsonb), public._grupa_winner(jsonb),
  public._grupa_kviz_secret(uuid, integer), public._grupa_nulls(integer),
  public._grupa_kviz_ask(jsonb, integer, timestamptz, jsonb), public._grupa_kviz_close(jsonb, jsonb, jsonb),
  public._grupa_int_array(jsonb), public._grupa_kviz_new(uuid, integer, integer),
  public._grupa_kviz_commit(uuid, jsonb, jsonb, jsonb, integer[], timestamptz, boolean),
  public._grupa_kviz_advance(uuid), public._grupa_kviz_close_now(uuid, jsonb, jsonb, jsonb),
  public._grupa_generate(uuid), public._grupa_tick(uuid)
from public, anon, authenticated;

revoke execute on function
  public.grupa_kviz_answer(uuid, integer, integer, integer), public.grupa_leave(uuid)
from public, anon;
grant execute on function
  public.grupa_kviz_answer(uuid, integer, integer, integer), public.grupa_leave(uuid)
to authenticated;
