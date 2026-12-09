-- Anesove igrice — Šestoboj: grupna igra, faza 5 plana (docs/plan-sestoboj-grupa.md):
-- Skocko (`sifra`) za 2–6 igrača, svako na svojoj tabli.
-- Pokreni jednom u Supabase SQL editoru, NAKON 0030_sestoboj_grupa_kviz.sql. Može se pokrenuti ponovo.
-- `_grupa_stages` se ovdje NE mijenja: Skocko ulazi u grupnu partiju tek s
-- 0033_sestoboj_grupa_skocko_on.sql, kad je klijent koji ga zna prikazati objavljen na main.
--
-- Pravila (moraju odgovarati src/games/sestoboj/logic/grupaSkocko.ts):
--  * Svi imaju ISTU tajnu (4 znaka 0..5, smiju se ponavljati); svako pogađa na svojoj tabli,
--    6 pokušaja i 90 s za sve (kao domaćin u dvoboju). Nema domaćina ni 7. pokušaja.
--  * Bodovi po pokušaju u kojem je igrač pogodio: 1.–4. → 20, 5. → 15, 6. → 10
--    (_skocko_points iz 0018); ko ne pogodi, 0. Izjednačeni dobiju iste bodove.
--  * Runda se završava čim svi aktivni igrači završe tablu (pogodili ili potrošili 6 pokušaja),
--    inače na roku (+ _duel_grace za mrežu).
--  * Tuđi pokušaji su tajni do kraja runde (odali bi rješenje). Javno je samo napredak:
--    stage_data = {type, tries: [broj pokušaja po mjestu], solved: [pogodio po mjestu]}.
--    Pokušaji su u grupa_answers.answer = {guesses: [{combo, red, yellow}]}; RPC pokušaja i
--    grupa_moje vraćaju igraču NJEGOVU tablu: {grupa, now, moje}.
--  * igraci[].submitted = „završio tablu“ (semafor).
--  * Kraj runde (faza 'reveal'): stage_result = {type, secret, igraci: [{guesses, attempt, points}]}
--    — sve table i tajna postaju javne.
--  * Igrač koji je izašao: tabla mu se ne broji (0 bodova); ako su svi preostali gotovi, runda
--    odmah završava.
--
-- Prepisane funkcije (stanje nakon 0030, dopunjene samo granom za 'sifra'):
-- _grupa_generate, _grupa_tick, grupa_leave.

-- ---------------------------------------------------------------------------
-- Pomoćne funkcije
-- ---------------------------------------------------------------------------

-- Nova runda: tajna u grupa_secrets, javno samo prazan napredak za p_n mjesta.
create or replace function public._grupa_skocko_new(p_id uuid, p_stage integer, p_n integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  insert into public.grupa_secrets (grupa_id, stage, data)
  values (p_id, p_stage, jsonb_build_object('secret', jsonb_build_array(
    floor(random() * 6)::int, floor(random() * 6)::int,
    floor(random() * 6)::int, floor(random() * 6)::int
  )))
  on conflict (grupa_id, stage) do update set data = excluded.data;
  delete from public.grupa_answers where grupa_id = p_id and stage = p_stage;
  return jsonb_build_object(
    'type', 'sifra',
    'tries', (select jsonb_agg(0) from generate_series(1, p_n)),
    'solved', (select jsonb_agg(false) from generate_series(1, p_n))
  );
end;
$$;

-- Tajna kombinacija runde.
create or replace function public._grupa_skocko_secret(p_id uuid, p_stage integer)
returns integer[]
language sql
stable
security definer
set search_path = ''
as $$
  select array(select jsonb_array_elements_text(x.data -> 'secret')::integer)
  from public.grupa_secrets x where x.grupa_id = p_id and x.stage = p_stage
$$;

-- Kraj runde: bodovi, sve table i tajna — jednom izmjenom.
create or replace function public._grupa_skocko_resolve(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.grupe;
  n integer;
  p jsonb;
  gs jsonb;
  att integer;
  pts integer[] := '{}';
  res jsonb := '[]'::jsonb;
begin
  select * into g from public.grupe where id = p_id;
  n := jsonb_array_length(g.igraci);
  for i in 0 .. n - 1 loop
    p := g.igraci -> i;
    gs := null;
    if not coalesce((p ->> 'left')::boolean, false) then
      select a.answer -> 'guesses' into gs from public.grupa_answers a
      where a.grupa_id = p_id and a.stage = g.stage and a.user_id = (p ->> 'id')::uuid;
    end if;
    gs := coalesce(gs, '[]'::jsonb);
    select min(ord)::integer into att
    from jsonb_array_elements(gs) with ordinality t(e, ord)
    where (e ->> 'red')::integer = 4;
    pts[i + 1] := coalesce(public._skocko_points(att), 0);
    res := res || jsonb_build_array(jsonb_build_object('guesses', gs, 'attempt', att, 'points', pts[i + 1]));
  end loop;

  update public.grupe set
    phase = 'reveal',
    stage_result = jsonb_build_object(
      'type', 'sifra',
      'secret', to_jsonb(public._grupa_skocko_secret(p_id, g.stage)),
      'igraci', res
    ),
    igraci = public._grupa_add_scores(igraci, pts),
    stage_points = stage_points || jsonb_build_object(g.stage::text, to_jsonb(pts)),
    deadline = now() + make_interval(secs => public._duel_reveal_seconds()),
    updated_at = now()
  where id = p_id;
end;
$$;

-- Izvuci zadatak i pokreni vrijeme (prepisano iz 0030, + grana za 'sifra').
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
             when t = 'sifra' then public._grupa_skocko_new(p_id, g.stage, jsonb_array_length(g.igraci))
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

-- Pomjeri partiju ako je rok prošao (prepisano iz 0030, + grana za 'sifra').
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
    else
      perform public._grupa_resolve(p_id);
    end if;
  elsif g.phase = 'reveal' and now() >= g.deadline then
    perform public._grupa_advance(p_id);
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC
-- ---------------------------------------------------------------------------

-- Jedan pokušaj na mojoj tabli: p_combo = 4 znaka 0..5. Vraća {grupa, now, moje}.
create or replace function public.grupa_skocko_guess(p_id uuid, p_stage integer, p_combo integer[])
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
  sec integer[];
  fb integer[];
  gs jsonb;
  n integer;
  fin boolean;
begin
  g := public._grupa_lock_mine(p_id);
  if g.status <> 'playing' or g.phase <> 'play' or g.stage <> p_stage
     or coalesce(g.stage_data ->> 'type', '') <> 'sifra'
     or now() > g.deadline + public._duel_grace() then
    raise exception 'round_closed' using errcode = 'P0001';
  end if;
  if g.play_from is not null and now() < g.play_from - interval '1 second' then
    raise exception 'too_early' using errcode = 'P0001';
  end if;
  if p_combo is null or cardinality(p_combo) <> 4
     or exists (select 1 from unnest(p_combo) x where x is null or x < 0 or x > 5) then
    raise exception 'invalid_answer' using errcode = 'P0001';
  end if;
  s := public._grupa_seat(g.igraci, uid);
  if coalesce((g.igraci -> s ->> 'left')::boolean, false)
     or coalesce((g.igraci -> s ->> 'submitted')::boolean, false) then
    raise exception 'round_closed' using errcode = 'P0001';
  end if;

  select a.answer -> 'guesses' into gs from public.grupa_answers a
  where a.grupa_id = p_id and a.stage = p_stage and a.user_id = uid;
  gs := coalesce(gs, '[]'::jsonb);
  n := jsonb_array_length(gs);
  if n >= 6 then raise exception 'round_closed' using errcode = 'P0001'; end if;

  sec := public._grupa_skocko_secret(p_id, p_stage);
  if cardinality(sec) is distinct from 4 then raise exception 'round_closed' using errcode = 'P0001'; end if;
  fb := public._skocko_feedback(sec, p_combo);
  gs := gs || jsonb_build_array(jsonb_build_object('combo', to_jsonb(p_combo), 'red', fb[1], 'yellow', fb[2]));

  insert into public.grupa_answers (grupa_id, stage, user_id, answer)
  values (p_id, p_stage, uid, jsonb_build_object('guesses', gs))
  on conflict (grupa_id, stage, user_id) do update set answer = excluded.answer, created_at = now();

  fin := fb[1] = 4 or n + 1 >= 6;
  update public.grupe set
    stage_data = jsonb_set(
      jsonb_set(stage_data, array['tries', s::text], to_jsonb(n + 1)),
      array['solved', s::text], to_jsonb(fb[1] = 4)),
    igraci = case when fin then jsonb_set(igraci, array[s::text, 'submitted'], 'true'::jsonb) else igraci end,
    updated_at = now()
  where id = p_id
  returning * into g;

  if fin and public._grupa_all_submitted(g.igraci) then
    perform public._grupa_skocko_resolve(p_id);
  end if;
  return public._grupa_out(p_id) || jsonb_build_object('moje', jsonb_build_object('guesses', gs));
end;
$$;

-- Stanje partije + MOJ odgovor u trenutnoj rundi (tabla Skocka poslije ponovnog ulaska).
-- Vraća {grupa, now, moje}; moje = null ako u ovoj rundi još nemam odgovor.
create or replace function public.grupa_moje(p_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  g public.grupe;
  a jsonb;
begin
  perform public._grupa_lock_mine(p_id);
  perform public._grupa_tick(p_id);
  select * into g from public.grupe where id = p_id;
  select x.answer into a from public.grupa_answers x
  where x.grupa_id = p_id and x.stage = g.stage and x.user_id = uid;
  return public._grupa_out(p_id) || jsonb_build_object('moje', a);
end;
$$;

-- Izađi (prepisano iz 0030, + Skocko: runda završava ako su svi preostali gotovi s tablom).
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

-- Pomoćne funkcije nisu za API; RPC samo za prijavljene.
revoke execute on function
  public._grupa_skocko_new(uuid, integer, integer), public._grupa_skocko_secret(uuid, integer),
  public._grupa_skocko_resolve(uuid), public._grupa_generate(uuid), public._grupa_tick(uuid)
from public, anon, authenticated;

revoke execute on function
  public.grupa_skocko_guess(uuid, integer, integer[]), public.grupa_moje(uuid), public.grupa_leave(uuid)
from public, anon;
grant execute on function
  public.grupa_skocko_guess(uuid, integer, integer[]), public.grupa_moje(uuid), public.grupa_leave(uuid)
to authenticated;
