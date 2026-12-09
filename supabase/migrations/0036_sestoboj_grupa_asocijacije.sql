-- Anesove igrice — Šestoboj: grupna igra, faza 7 plana (docs/plan-sestoboj-grupa.md):
-- Asocijacije (`asocijacije`) za 2–6 igrača, N rundi (svako jednom domaćin) → puna partija.
-- Pokreni jednom u Supabase SQL editoru, NAKON 0034_sestoboj_grupa_parovi.sql. Može se pokrenuti ponovo.
-- `_grupa_stages` se ovdje NE mijenja: Asocijacije ulaze u grupnu partiju tek s
-- 0037_sestoboj_grupa_asocijacije_on.sql, kad je klijent koji ih zna prikazati objavljen na main.
--
-- Pravila (moraju odgovarati src/games/sestoboj/logic/grupaAsocijacije.ts):
--  * N rundi Asocijacija na kraju partije; domaćin i-te runde je igrač na mjestu i i on igra prvi.
--    Ako je domaćin izašao, njegova runda se preskače (ostali i dalje svako jednom počinju).
--  * Red poteza: od igrača na potezu dalje po mjestima (kružno); igrači koji su izašli se preskaču.
--  * Potez kao u dvoboju (0013): otvori JEDNO polje (dok ima zatvorenih), pa po želji pogađaj
--    kolonu (s barem jednim otvorenim poljem) ili konačno rješenje. Tačno → bodovi, kolona se
--    otvori, isti igrač nastavlja (rok 20 s); netačno / „Dalje“ → sljedeći igrač (rok 30 s).
--  * Kad su sva polja otvorena, svaki igrač ima još JEDAN potez (u dvoboju 2); tačan odgovor ga
--    ne troši. Kad ga potroše svi aktivni, runda je gotova.
--  * Bodovanje kao u dvoboju: kolona = 2 + njena neotvorena polja; konačno = 5 + bodovi svih
--    neriješenih kolona (_asoc_col_points / _asoc_final_points). Bodovi se dodaju odmah.
--  * Istek roka bez otvorenog polja → server otvori nasumično polje; potez ide dalje.
--  * Igrač na potezu izađe → potez odmah ide sljedećem (last.kind = 'leave').
--  * stage_data = {type, host, turn, fields: [16], cols: [4], final, opened, move,
--    left: [preostali potezi po mjestu], last}; turn / host / by su mjesta (0..N-1).
--    cols[c] / final = {word, by, pts}; last = {by, kind: open|guess|pass|timeout|leave, target, text?, ok?}.
--  * Kraj runde (faza 'reveal'): stage_result = {type, host, fields, cols, final, igraci: [{points}]}.
--  * stage_points[stage] = bodovi runde po mjestu (osvježava se poslije svakog poteza).
--
-- Prepisane funkcije (stanje nakon 0034, dopunjene samo granom za 'asocijacije'):
-- _grupa_generate, _grupa_tick, grupa_leave.

-- ---------------------------------------------------------------------------
-- Pomoćne funkcije (čiste, nad stage_data; TS: logic/grupaAsocijacije.ts)
-- ---------------------------------------------------------------------------

-- Potezi po igraču kad su sva polja otvorena. TS: GRUPA_ASOC_ATTEMPTS.
create or replace function public._grupa_asoc_attempts()
returns integer
language sql
immutable
set search_path = ''
as $$ select 1 $$;

-- Je li igrač na mjestu p_seat izašao (nepostojeće mjesto se računa kao izašlo).
create or replace function public._grupa_gone(p_igraci jsonb, p_seat integer)
returns boolean
language sql
immutable
set search_path = ''
as $$ select coalesce((p_igraci -> p_seat ->> 'left')::boolean, true) $$;

create or replace function public._grupa_asoc_finished(p jsonb, p_igraci jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(p -> 'final') = 'object'
      or (public._asoc_all_open(p)
          and not exists (
            select 1 from generate_series(0, jsonb_array_length(p_igraci) - 1) s
            where not public._grupa_gone(p_igraci, s) and coalesce((p -> 'left' ->> s)::integer, 0) > 0))
$$;

create or replace function public._grupa_asoc_may_guess(p jsonb, p_igraci jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select not public._grupa_asoc_finished(p, p_igraci)
     and ((p ->> 'opened')::boolean or public._asoc_all_open(p))
$$;

create or replace function public._grupa_asoc_may_open(p jsonb, p_igraci jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select not public._grupa_asoc_finished(p, p_igraci)
     and not (p ->> 'opened')::boolean and not public._asoc_all_open(p)
$$;

-- Sljedeći na potezu poslije p_me: prvi aktivni po redu sjedenja (kružno, p_me zadnji) koji —
-- kad su sva polja otvorena — još ima poteza. Nema nikoga → p_me (runda je tad gotova).
create or replace function public._grupa_asoc_next(p jsonb, p_igraci jsonb, p_me integer)
returns integer
language plpgsql
immutable
set search_path = ''
as $$
declare
  n integer := jsonb_array_length(p_igraci);
  all_open boolean := public._asoc_all_open(p);
  s integer;
begin
  for k in 1 .. n loop
    s := (p_me + k) % n;
    if not public._grupa_gone(p_igraci, s)
       and (not all_open or coalesce((p -> 'left' ->> s)::integer, 0) > 0) then
      return s;
    end if;
  end loop;
  return p_me;
end;
$$;

-- Kraj poteza (TS: endTurn). Potez bez otvaranja (sva polja već otvorena) troši pokušaj.
create or replace function public._grupa_asoc_end_turn(p jsonb, p_igraci jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  me integer := (p ->> 'turn')::integer;
  nd jsonb := p;
begin
  if not (p ->> 'opened')::boolean then
    nd := jsonb_set(nd, array['left', me::text],
                    to_jsonb(greatest(0, coalesce((p -> 'left' ->> me)::integer, 0) - 1)));
  end if;
  return nd || jsonb_build_object('turn', public._grupa_asoc_next(nd, p_igraci, me), 'opened', false);
end;
$$;

-- Otvori polje (TS: applyOpen). Ispravnost provjerava pozivalac.
create or replace function public._grupa_asoc_open_step(p jsonb, p_secret jsonb, p_field integer)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_set(p, array['fields', p_field::text], p_secret -> 'fields' -> p_field)
         || jsonb_build_object(
              'opened', true,
              'move', (p ->> 'move')::integer + 1,
              'last', jsonb_build_object('by', p -> 'turn', 'kind', 'open', 'target', p_field))
$$;

-- Pogađanje (TS: applyGuess). Vraća {data, points, hit}; ispravnost cilja provjerava pozivalac.
create or replace function public._grupa_asoc_guess_step(
  p jsonb, p_secret jsonb, p_igraci jsonb, p_target integer, p_text text)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  who jsonb := p -> 'turn';
  acc jsonb := case when p_target = 4 then p_secret -> 'final' else p_secret -> 'cols' -> p_target end;
  nd jsonb := p || jsonb_build_object('move', (p ->> 'move')::integer + 1);
  pts integer;
begin
  if not public._asoc_match(p_text, acc) then
    nd := nd || jsonb_build_object('last', jsonb_build_object(
      'by', who, 'kind', 'guess', 'target', p_target, 'text', p_text, 'ok', false));
    return jsonb_build_object('data', public._grupa_asoc_end_turn(nd, p_igraci), 'points', 0, 'hit', false);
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
create or replace function public._grupa_asoc_pass_step(p jsonb, p_igraci jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select public._grupa_asoc_end_turn(p || jsonb_build_object(
    'move', (p ->> 'move')::integer + 1,
    'last', jsonb_build_object('by', p -> 'turn', 'kind', 'pass', 'target', -1)), p_igraci)
$$;

-- Istek roka (TS: applyTimeout). Ako mora otvoriti, otvori nasumično zatvoreno polje.
create or replace function public._grupa_asoc_timeout_step(p jsonb, p_secret jsonb, p_igraci jsonb)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  f integer := -1;
  nd jsonb := p;
begin
  if public._grupa_asoc_may_open(p, p_igraci) then
    select i into f from generate_series(0, 15) i where public._asoc_is_closed(p, i) order by random() limit 1;
    nd := jsonb_set(nd, array['fields', f::text], p_secret -> 'fields' -> f) || jsonb_build_object('opened', true);
  end if;
  return public._grupa_asoc_end_turn(nd || jsonb_build_object(
    'move', (p ->> 'move')::integer + 1,
    'last', jsonb_build_object('by', p -> 'turn', 'kind', 'timeout', 'target', f)), p_igraci);
end;
$$;

-- Igrač na potezu je izašao (p_igraci ga već ima kao izašlog): potez ide sljedećem (TS: applyLeave).
create or replace function public._grupa_asoc_leave_step(p jsonb, p_igraci jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select p || jsonb_build_object(
    'turn', public._grupa_asoc_next(p, p_igraci, (p ->> 'turn')::integer),
    'opened', false,
    'move', (p ->> 'move')::integer + 1,
    'last', jsonb_build_object('by', p -> 'turn', 'kind', 'leave', 'target', -1))
$$;

-- Bodovi mjesta u rundi (TS: roundPoints).
create or replace function public._grupa_asoc_points(p jsonb, p_seat integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select coalesce((select sum((c ->> 'pts')::integer) from jsonb_array_elements(p -> 'cols') c
                   where jsonb_typeof(c) = 'object' and (c ->> 'by')::integer = p_seat), 0)::integer
       + case when jsonb_typeof(p -> 'final') = 'object' and (p -> 'final' ->> 'by')::integer = p_seat
              then (p -> 'final' ->> 'pts')::integer else 0 end
$$;

-- ---------------------------------------------------------------------------
-- Runda u grupi
-- ---------------------------------------------------------------------------

-- Nova runda: izaberi asocijaciju (nije bila u ovoj partiji), tajna u grupa_secrets; javno
-- prazna tabla, na potezu domaćin p_host, svakom mjestu _grupa_asoc_attempts() poteza.
create or replace function public._grupa_asoc_new(p_id uuid, p_stage integer, p_n integer, p_host integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  s public.asocijacije_sets;
begin
  -- Nasumično među 10 najdavnije korištenih, a da nije već bila u ovoj partiji
  -- (u grupa_secrets je i komplet Parova, ali on nema 'fields').
  select * into s from (
    select * from public.asocijacije_sets a
    where a.active and a.id not in (
      select x.data ->> 'set_id' from public.grupa_secrets x
      where x.grupa_id = p_id and x.stage <> p_stage and x.data ? 'fields' and x.data ? 'set_id')
    order by a.last_used_at asc nulls first
    limit 10
  ) c order by random() limit 1;
  if s.id is null then
    select * into s from public.asocijacije_sets a where a.active order by random() limit 1;
  end if;
  if s.id is null then
    raise exception 'no_sets' using errcode = 'P0001';
  end if;

  insert into public.grupa_secrets (grupa_id, stage, data)
  values (p_id, p_stage, jsonb_build_object(
    'set_id', s.id,
    'fields', (select jsonb_agg(q.v order by c.ord, q.ord)
               from jsonb_array_elements(s.kolone) with ordinality c(v, ord),
                    jsonb_array_elements(c.v -> 'polja') with ordinality q(v, ord)),
    'cols', (select jsonb_agg(c.v -> 'rjesenje' order by c.ord)
             from jsonb_array_elements(s.kolone) with ordinality c(v, ord)),
    'final', s.konacno))
  on conflict (grupa_id, stage) do update set data = excluded.data;
  update public.asocijacije_sets set last_used_at = now() where id = s.id;

  return jsonb_build_object(
    'type', 'asocijacije',
    'host', p_host,
    'turn', p_host,
    'fields', (select jsonb_agg(null::text) from generate_series(1, 16)),
    'cols', '[null, null, null, null]'::jsonb,
    'final', null,
    'opened', false,
    'move', 0,
    'left', (select jsonb_agg(public._grupa_asoc_attempts()) from generate_series(1, p_n)),
    'last', null
  );
end;
$$;

create or replace function public._grupa_asoc_secret(p_id uuid, p_stage integer)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select x.data from public.grupa_secrets x where x.grupa_id = p_id and x.stage = p_stage
$$;

-- Upiši novo stanje JEDNIM UPDATE-om: bodovi poteza (p_pts mjestu p_seat) + ili sljedeći rok,
-- ili kraj runde. Igrače čita iz reda (grupa_leave ih upiše prije).
create or replace function public._grupa_asoc_commit(
  p_id uuid, p_data jsonb, p_secret jsonb, p_seat integer, p_pts integer, p_next timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.grupe;
  ig jsonb;
  sp jsonb;
  n integer;
begin
  select * into g from public.grupe where id = p_id;
  ig := g.igraci;
  n := jsonb_array_length(ig);
  if p_pts <> 0 then
    ig := jsonb_set(ig, array[p_seat::text, 'score'], to_jsonb((ig -> p_seat ->> 'score')::integer + p_pts));
  end if;
  sp := g.stage_points || jsonb_build_object(g.stage::text,
    (select jsonb_agg(public._grupa_asoc_points(p_data, s) order by s) from generate_series(0, n - 1) s));

  if public._grupa_asoc_finished(p_data, ig) then
    update public.grupe set
      phase = 'reveal',
      stage_data = p_data,
      stage_result = jsonb_build_object(
        'type', 'asocijacije',
        'host', p_data -> 'host',
        'fields', p_secret -> 'fields',
        'cols', (select jsonb_agg(c -> 0) from jsonb_array_elements(p_secret -> 'cols') c),
        'final', p_secret -> 'final' -> 0,
        'igraci', (select jsonb_agg(jsonb_build_object('points', public._grupa_asoc_points(p_data, s)) order by s)
                   from generate_series(0, n - 1) s)
      ),
      igraci = ig,
      stage_points = sp,
      deadline = now() + make_interval(secs => public._duel_reveal_seconds()),
      updated_at = now()
    where id = p_id;
  else
    update public.grupe set
      stage_data = p_data,
      igraci = ig,
      stage_points = sp,
      deadline = p_next,
      updated_at = now()
    where id = p_id;
  end if;
end;
$$;

-- Istekao rok poteza. Ako niko nije bio tu duže vrijeme, odradi sve propuštene poteze
-- odjednom (virtuelni rokovi po 30 s), ali i dalje jednim UPDATE-om.
create or replace function public._grupa_asoc_timeout(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.grupe;
  sec jsonb;
  data jsonb;
  dl timestamptz;
begin
  select * into g from public.grupe where id = p_id;
  sec := public._grupa_asoc_secret(p_id, g.stage);
  data := g.stage_data;
  dl := g.deadline;
  while not public._grupa_asoc_finished(data, g.igraci) and now() > dl + public._duel_grace() loop
    data := public._grupa_asoc_timeout_step(data, sec, g.igraci);
    dl := dl + public._duel_grace() + make_interval(secs => public._asoc_turn_seconds());
  end loop;
  perform public._grupa_asoc_commit(p_id, data, sec, 0, 0, dl);
end;
$$;

-- Igrač p_seat je upravo izašao (već upisano u red): ako je bio na potezu, potez ide dalje;
-- ako su preostali već potrošili poteze, runda završava.
create or replace function public._grupa_asoc_after_leave(p_id uuid, p_seat integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.grupe;
  sec jsonb;
begin
  select * into g from public.grupe where id = p_id;
  sec := public._grupa_asoc_secret(p_id, g.stage);
  if (g.stage_data ->> 'turn')::integer = p_seat then
    perform public._grupa_asoc_commit(p_id, public._grupa_asoc_leave_step(g.stage_data, g.igraci), sec, 0, 0,
      greatest(now(), coalesce(g.play_from, now())) + make_interval(secs => public._asoc_turn_seconds()));
  elsif public._grupa_asoc_finished(g.stage_data, g.igraci) then
    perform public._grupa_asoc_commit(p_id, g.stage_data, sec, 0, 0, g.deadline);
  end if;
end;
$$;

-- Zajednička provjera za poteze. Vraća 'ok', ili 'stale' (zastario/prerani potez ili je upravo
-- odrađen istek → pozivalac samo vrati stanje). Greške: round_closed, not_your_turn.
create or replace function public._grupa_asoc_check(g public.grupe, p_stage integer, p_move integer)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  s integer;
begin
  if g.status <> 'playing' or g.phase <> 'play' or g.stage <> p_stage
     or g.stage_data ->> 'type' is distinct from 'asocijacije' then
    raise exception 'round_closed' using errcode = 'P0001';
  end if;
  s := public._grupa_seat(g.igraci, (select auth.uid()));
  if public._grupa_gone(g.igraci, s) then
    raise exception 'round_closed' using errcode = 'P0001';
  end if;
  -- Rok je već prošao: prvo odradi istek (potez je zakasnio).
  if now() > g.deadline + public._duel_grace() then
    perform public._grupa_tick(g.id);
    return 'stale';
  end if;
  if now() < g.play_from or p_move is distinct from (g.stage_data ->> 'move')::integer then
    return 'stale';
  end if;
  if s is distinct from (g.stage_data ->> 'turn')::integer then
    raise exception 'not_your_turn' using errcode = 'P0001';
  end if;
  return 'ok';
end;
$$;

-- ---------------------------------------------------------------------------
-- Uključivanje u grupnu partiju (prepisano iz 0034)
-- ---------------------------------------------------------------------------

-- Izvuci zadatak i pokreni vrijeme (prepisano iz 0034, + grana za 'asocijacije').
-- Runda Asocijacija čiji je domaćin izašao se preskače (Asocijacije su zadnje u partiji).
create or replace function public._grupa_generate(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.grupe;
  st integer;
  t text;
  host integer;
  pf timestamptz := now() + make_interval(secs => public._duel_spin_seconds());
  sd jsonb;
begin
  select * into g from public.grupe where id = p_id;
  st := g.stage;
  t := g.stages[st + 1];
  if t = 'asocijacije' then
    -- Domaćin runde st = mjesto (st − indeks prve runde Asocijacija).
    while st < cardinality(g.stages)
          and public._grupa_gone(g.igraci, st - (array_position(g.stages, 'asocijacije') - 1)) loop
      st := st + 1;
    end loop;
    if st >= cardinality(g.stages) then
      perform public._grupa_finish(p_id, false);
      return;
    end if;
    host := st - (array_position(g.stages, 'asocijacije') - 1);
  end if;
  sd := case when t = 'kviz' then public._grupa_kviz_new(p_id, st, jsonb_array_length(g.igraci))
             when t = 'sifra' then public._grupa_skocko_new(p_id, st, jsonb_array_length(g.igraci))
             when t = 'parovi' then public._grupa_parovi_new(p_id, st, jsonb_array_length(g.igraci))
             when t = 'asocijacije' then public._grupa_asoc_new(p_id, st, jsonb_array_length(g.igraci), host)
             else public._duel_new_stage_data(t) end;
  update public.grupe set
    stage = st,
    phase = 'play',
    stage_data = sd,
    play_from = pf,
    -- U dvoboju je rok Parova rok jednog poteza (12 s); u grupi je to vrijeme cijele runde.
    -- Asocijacije: rok prvog poteza.
    deadline = pf + make_interval(secs => case when t = 'parovi' then public._grupa_parovi_seconds()
                                               when t = 'asocijacije' then public._asoc_turn_seconds()
                                               else public._duel_play_seconds(t) end),
    updated_at = now()
  where id = p_id;
end;
$$;

-- Pomjeri partiju ako je rok prošao (prepisano iz 0034, + grana za 'asocijacije').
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
    if g.stage_data ->> 'type' = 'sifra' then
      perform public._grupa_skocko_resolve(p_id);
    elsif g.stage_data ->> 'type' = 'parovi' then
      perform public._grupa_parovi_resolve(p_id);
    elsif g.stage_data ->> 'type' = 'asocijacije' then
      perform public._grupa_asoc_timeout(p_id);
    else
      perform public._grupa_resolve(p_id);
    end if;
  elsif g.phase = 'reveal' and now() >= g.deadline then
    perform public._grupa_advance(p_id);
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Potezi (RPC). `p_move` = stage_data.move koji je klijent vidio. Vraćaju {grupa, now}.
-- ---------------------------------------------------------------------------

-- Otvori polje p_field (0..15).
create or replace function public.grupa_asoc_open(p_id uuid, p_stage integer, p_move integer, p_field integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  g public.grupe;
  sec jsonb;
begin
  g := public._grupa_lock_mine(p_id);
  if public._grupa_asoc_check(g, p_stage, p_move) <> 'ok' then return public._grupa_out(p_id); end if;
  if not public._grupa_asoc_may_open(g.stage_data, g.igraci) or p_field is null or p_field < 0 or p_field > 15
     or not public._asoc_is_closed(g.stage_data, p_field) then
    raise exception 'invalid_answer' using errcode = 'P0001';
  end if;
  sec := public._grupa_asoc_secret(p_id, g.stage);
  -- Rok poteza se ne mijenja otvaranjem (cijeli potez ima 30 s).
  perform public._grupa_asoc_commit(p_id, public._grupa_asoc_open_step(g.stage_data, sec, p_field), sec, 0, 0, g.deadline);
  return public._grupa_out(p_id);
end;
$$;

-- Pogađaj: p_target 0..3 = kolona, 4 = konačno; p_text najviše 30 znakova.
create or replace function public.grupa_asoc_guess(p_id uuid, p_stage integer, p_move integer, p_target integer, p_text text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  g public.grupe;
  sec jsonb;
  res jsonb;
  txt text := btrim(coalesce(p_text, ''));
begin
  g := public._grupa_lock_mine(p_id);
  if public._grupa_asoc_check(g, p_stage, p_move) <> 'ok' then return public._grupa_out(p_id); end if;
  if not public._grupa_asoc_may_guess(g.stage_data, g.igraci) then
    raise exception 'must_open' using errcode = 'P0001';
  end if;
  if p_target is null or p_target < 0 or p_target > 4 or length(txt) > 30 or public._asoc_norm(txt) = '' then
    raise exception 'invalid_answer' using errcode = 'P0001';
  end if;
  if p_target = 4 then
    if jsonb_typeof(g.stage_data -> 'final') = 'object' then
      raise exception 'invalid_answer' using errcode = 'P0001';
    end if;
  elsif jsonb_typeof(g.stage_data -> 'cols' -> p_target) = 'object'
     or not exists (select 1 from generate_series(0, 3) r
                    where not public._asoc_is_closed(g.stage_data, p_target * 4 + r)) then
    raise exception 'invalid_answer' using errcode = 'P0001';
  end if;

  sec := public._grupa_asoc_secret(p_id, g.stage);
  res := public._grupa_asoc_guess_step(g.stage_data, sec, g.igraci, p_target, txt);
  perform public._grupa_asoc_commit(
    p_id, res -> 'data', sec, (g.stage_data ->> 'turn')::integer, (res ->> 'points')::integer,
    now() + make_interval(secs => case when (res ->> 'hit')::boolean
                                       then public._asoc_hit_seconds()
                                       else public._asoc_turn_seconds() end));
  return public._grupa_out(p_id);
end;
$$;

-- „Dalje“: kraj poteza bez pogađanja (tek nakon otvaranja, ili kad su sva polja otvorena).
create or replace function public.grupa_asoc_pass(p_id uuid, p_stage integer, p_move integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  g public.grupe;
begin
  g := public._grupa_lock_mine(p_id);
  if public._grupa_asoc_check(g, p_stage, p_move) <> 'ok' then return public._grupa_out(p_id); end if;
  if not public._grupa_asoc_may_guess(g.stage_data, g.igraci) then
    raise exception 'must_open' using errcode = 'P0001';
  end if;
  perform public._grupa_asoc_commit(
    p_id, public._grupa_asoc_pass_step(g.stage_data, g.igraci), public._grupa_asoc_secret(p_id, g.stage), 0, 0,
    now() + make_interval(secs => public._asoc_turn_seconds()));
  return public._grupa_out(p_id);
end;
$$;

-- Izađi (prepisano iz 0034, + Asocijacije: potez ide dalje ako je igrač bio na potezu).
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
      elsif g.phase = 'play' and g.stage_data ->> 'type' = 'sifra'
            and public._grupa_all_submitted(g.igraci) then
        perform public._grupa_skocko_resolve(p_id);
      elsif g.phase = 'play' and g.stage_data ->> 'type' = 'parovi'
            and public._grupa_all_submitted(g.igraci) then
        perform public._grupa_parovi_resolve(p_id);
      elsif g.phase = 'play' and g.stage_data ->> 'type' = 'asocijacije' then
        perform public._grupa_asoc_after_leave(p_id, s);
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
-- Prava: pomoćne funkcije nisu za API; RPC samo za prijavljene.
-- ---------------------------------------------------------------------------

revoke execute on function
  public._grupa_asoc_attempts(), public._grupa_gone(jsonb, integer),
  public._grupa_asoc_finished(jsonb, jsonb), public._grupa_asoc_may_guess(jsonb, jsonb),
  public._grupa_asoc_may_open(jsonb, jsonb), public._grupa_asoc_next(jsonb, jsonb, integer),
  public._grupa_asoc_end_turn(jsonb, jsonb), public._grupa_asoc_open_step(jsonb, jsonb, integer),
  public._grupa_asoc_guess_step(jsonb, jsonb, jsonb, integer, text), public._grupa_asoc_pass_step(jsonb, jsonb),
  public._grupa_asoc_timeout_step(jsonb, jsonb, jsonb), public._grupa_asoc_leave_step(jsonb, jsonb),
  public._grupa_asoc_points(jsonb, integer),
  public._grupa_asoc_new(uuid, integer, integer, integer), public._grupa_asoc_secret(uuid, integer),
  public._grupa_asoc_commit(uuid, jsonb, jsonb, integer, integer, timestamptz),
  public._grupa_asoc_timeout(uuid), public._grupa_asoc_after_leave(uuid, integer),
  public._grupa_asoc_check(public.grupe, integer, integer),
  public._grupa_generate(uuid), public._grupa_tick(uuid)
from public, anon, authenticated;

revoke execute on function
  public.grupa_asoc_open(uuid, integer, integer, integer),
  public.grupa_asoc_guess(uuid, integer, integer, integer, text),
  public.grupa_asoc_pass(uuid, integer, integer),
  public.grupa_leave(uuid)
from public, anon;
grant execute on function
  public.grupa_asoc_open(uuid, integer, integer, integer),
  public.grupa_asoc_guess(uuid, integer, integer, integer, text),
  public.grupa_asoc_pass(uuid, integer, integer),
  public.grupa_leave(uuid)
to authenticated;
