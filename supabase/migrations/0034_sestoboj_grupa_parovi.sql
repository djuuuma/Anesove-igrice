-- Anesove igrice — Šestoboj: grupna igra, faza 6 plana (docs/plan-sestoboj-grupa.md):
-- Parovi (`parovi`) za 2–6 igrača, svako na svojoj tabli, svi s istim parovima.
-- Pokreni jednom u Supabase SQL editoru, NAKON 0032_sestoboj_grupa_skocko.sql. Može se pokrenuti ponovo.
-- `_grupa_stages` se ovdje NE mijenja: Parovi ulaze u grupnu partiju tek s
-- 0035_sestoboj_grupa_parovi_on.sql, kad je klijent koji ih zna prikazati objavljen na main.
--
-- Pravila (moraju odgovarati src/games/sestoboj/logic/grupaParovi.ts):
--  * Svi imaju ISTI komplet: isti redoslijed lijevih pojmova i isto promiješanu desnu kolonu.
--  * Svako spaja na svojoj tabli, svojim tempom: lijevi pojmovi idu redom odozgo, za svaki
--    JEDAN pokušaj (tačno → par spojen, +2; promašaj → pojam ostaje nespojen). Desni pojam koji
--    sam već spojio ne mogu ponovo izabrati. Najviše 16 bodova. Nema domaćina ni krađe.
--  * 60 s za sve (_grupa_parovi_seconds); pojmovi do kojih igrač ne stigne ostaju nespojeni.
--  * Runda se završava čim svi aktivni igrači prođu svih 8 pojmova, inače na roku (+ _duel_grace).
--  * Tuđi potezi su tajni do kraja runde (odali bi rješenje). Javno je samo napredak:
--    stage_data = {type, pitanje, left, right, done: [prošao pojmova po mjestu], hits: [pogodio]}.
--    Potezi su u grupa_answers.answer = {picks: [{l, r, ok}]}; RPC poteza i grupa_moje (0032)
--    vraćaju igraču NJEGOVU tablu: {grupa, now, moje}.
--  * igraci[].submitted = „prošao svih 8“ (semafor).
--  * Kraj runde (faza 'reveal'): stage_result = {type, key, igraci: [{picks, points}]}, gdje je
--    key[l] = indeks tačnog desnog pojma za lijevi l — sve table i ključ postaju javni.
--  * Igrač koji je izašao: tabla mu se ne broji (0 bodova); ako su svi preostali gotovi, runda
--    odmah završava.
--
-- Prepisane funkcije (stanje nakon 0032, dopunjene samo granom za 'parovi'):
-- _grupa_generate, _grupa_tick, grupa_leave.

-- ---------------------------------------------------------------------------
-- Pomoćne funkcije
-- ---------------------------------------------------------------------------

-- Vrijeme za Parove u grupi (s). TS: GRUPA_PAROVI_PLAY_MS u logic/grupaParovi.ts.
create or replace function public._grupa_parovi_seconds()
returns integer
language sql
immutable
set search_path = ''
as $$ select 60 $$;

-- Nova runda: izaberi komplet, promiješaj desnu kolonu, ključ u grupa_secrets; javno pojmovi i
-- prazan napredak za p_n mjesta.
create or replace function public._grupa_parovi_new(p_id uuid, p_stage integer, p_n integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  s public.parovi_sets;
  ord integer[];
  k integer[] := array_fill(0, array[8]);
  lft jsonb := '[]'::jsonb;
  rgt jsonb := '[]'::jsonb;
  pos integer;
begin
  -- Nasumično među 10 najdavnije korištenih, a da nije već bio u ovoj partiji.
  select * into s from (
    select * from public.parovi_sets ps
    where ps.active and ps.id not in (
      select x.data ->> 'set_id' from public.grupa_secrets x
      where x.grupa_id = p_id and x.stage <> p_stage and x.data ? 'set_id')
    order by ps.last_used_at asc nulls first
    limit 10
  ) c order by random() limit 1;
  if s.id is null then
    select * into s from public.parovi_sets ps where ps.active order by random() limit 1;
  end if;
  if s.id is null then
    raise exception 'no_pairs' using errcode = 'P0001';
  end if;

  -- ord[pos] = lijevi indeks čiji desni pojam stoji na poziciji pos; key[l] = pos.
  ord := array(select x from generate_series(0, 7) x order by random());
  for pos in 0..7 loop
    k[ord[pos + 1] + 1] := pos;
    rgt := rgt || jsonb_build_array(s.parovi -> ord[pos + 1] -> 1);
    lft := lft || jsonb_build_array(s.parovi -> pos -> 0);
  end loop;

  insert into public.grupa_secrets (grupa_id, stage, data)
  values (p_id, p_stage, jsonb_build_object('set_id', s.id, 'key', to_jsonb(k)))
  on conflict (grupa_id, stage) do update set data = excluded.data;
  delete from public.grupa_answers where grupa_id = p_id and stage = p_stage;
  update public.parovi_sets set last_used_at = now() where id = s.id;

  return jsonb_build_object(
    'type', 'parovi',
    'pitanje', s.pitanje,
    'left', lft,
    'right', rgt,
    'done', (select jsonb_agg(0) from generate_series(1, p_n)),
    'hits', (select jsonb_agg(0) from generate_series(1, p_n))
  );
end;
$$;

-- Ključ runde: key[l] (0-based l → indeks desnog pojma).
create or replace function public._grupa_parovi_key(p_id uuid, p_stage integer)
returns integer[]
language sql
stable
security definer
set search_path = ''
as $$
  select array(select jsonb_array_elements_text(x.data -> 'key')::integer)
  from public.grupa_secrets x where x.grupa_id = p_id and x.stage = p_stage
$$;

-- Kraj runde: bodovi (2 po spojenom paru), sve table i ključ — jednom izmjenom.
create or replace function public._grupa_parovi_resolve(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.grupe;
  n integer;
  p jsonb;
  ps jsonb;
  pts integer[] := '{}';
  res jsonb := '[]'::jsonb;
begin
  select * into g from public.grupe where id = p_id;
  n := jsonb_array_length(g.igraci);
  for i in 0 .. n - 1 loop
    p := g.igraci -> i;
    ps := null;
    if not coalesce((p ->> 'left')::boolean, false) then
      select a.answer -> 'picks' into ps from public.grupa_answers a
      where a.grupa_id = p_id and a.stage = g.stage and a.user_id = (p ->> 'id')::uuid;
    end if;
    ps := coalesce(ps, '[]'::jsonb);
    pts[i + 1] := 2 * (select count(*)::integer from jsonb_array_elements(ps) e where (e ->> 'ok')::boolean);
    res := res || jsonb_build_array(jsonb_build_object('picks', ps, 'points', pts[i + 1]));
  end loop;

  update public.grupe set
    phase = 'reveal',
    stage_result = jsonb_build_object(
      'type', 'parovi',
      'key', to_jsonb(public._grupa_parovi_key(p_id, g.stage)),
      'igraci', res
    ),
    igraci = public._grupa_add_scores(igraci, pts),
    stage_points = stage_points || jsonb_build_object(g.stage::text, to_jsonb(pts)),
    deadline = now() + make_interval(secs => public._duel_reveal_seconds()),
    updated_at = now()
  where id = p_id;
end;
$$;

-- Izvuci zadatak i pokreni vrijeme (prepisano iz 0032, + grana za 'parovi').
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
             when t = 'parovi' then public._grupa_parovi_new(p_id, g.stage, jsonb_array_length(g.igraci))
             else public._duel_new_stage_data(t) end;
  update public.grupe set
    phase = 'play',
    stage_data = sd,
    play_from = pf,
    -- U dvoboju je rok Parova rok jednog poteza (12 s); u grupi je to vrijeme cijele runde.
    deadline = pf + make_interval(secs => case when t = 'parovi' then public._grupa_parovi_seconds()
                                               else public._duel_play_seconds(t) end),
    updated_at = now()
  where id = p_id;
end;
$$;

-- Pomjeri partiju ako je rok prošao (prepisano iz 0032, + grana za 'parovi').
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

-- Potez na mojoj tabli: za lijevi pojam p_l (moj sljedeći, 0..7) biram desni p_right (0..7).
-- p_l je broj poteza koje je klijent vidio: zastario potez (dupli tap, kasna poruka) se tiho
-- ignoriše i vraća trenutno stanje. Vraća {grupa, now, moje}.
create or replace function public.grupa_parovi_pick(p_id uuid, p_stage integer, p_l integer, p_right integer)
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
  k integer[];
  ps jsonb;
  n integer;
  hit boolean;
  fin boolean;
begin
  g := public._grupa_lock_mine(p_id);
  if g.status <> 'playing' or g.phase <> 'play' or g.stage <> p_stage
     or coalesce(g.stage_data ->> 'type', '') <> 'parovi'
     or now() > g.deadline + public._duel_grace() then
    raise exception 'round_closed' using errcode = 'P0001';
  end if;
  if g.play_from is not null and now() < g.play_from - interval '1 second' then
    raise exception 'too_early' using errcode = 'P0001';
  end if;
  if p_l is null or p_right is null or p_l < 0 or p_l > 7 or p_right < 0 or p_right > 7 then
    raise exception 'invalid_answer' using errcode = 'P0001';
  end if;
  s := public._grupa_seat(g.igraci, uid);
  if coalesce((g.igraci -> s ->> 'left')::boolean, false)
     or coalesce((g.igraci -> s ->> 'submitted')::boolean, false) then
    raise exception 'round_closed' using errcode = 'P0001';
  end if;

  select a.answer -> 'picks' into ps from public.grupa_answers a
  where a.grupa_id = p_id and a.stage = p_stage and a.user_id = uid;
  ps := coalesce(ps, '[]'::jsonb);
  n := jsonb_array_length(ps);
  if n >= 8 then raise exception 'round_closed' using errcode = 'P0001'; end if;
  if p_l <> n then
    -- Zastario potez: ništa se ne mijenja.
    return public._grupa_out(p_id) || jsonb_build_object('moje', jsonb_build_object('picks', ps));
  end if;
  if exists (select 1 from jsonb_array_elements(ps) e
             where (e ->> 'ok')::boolean and (e ->> 'r')::integer = p_right) then
    raise exception 'invalid_answer' using errcode = 'P0001';
  end if;

  k := public._grupa_parovi_key(p_id, p_stage);
  if cardinality(k) is distinct from 8 then raise exception 'round_closed' using errcode = 'P0001'; end if;
  hit := k[n + 1] = p_right;
  ps := ps || jsonb_build_array(jsonb_build_object('l', n, 'r', p_right, 'ok', hit));

  insert into public.grupa_answers (grupa_id, stage, user_id, answer)
  values (p_id, p_stage, uid, jsonb_build_object('picks', ps))
  on conflict (grupa_id, stage, user_id) do update set answer = excluded.answer, created_at = now();

  fin := n + 1 >= 8;
  update public.grupe set
    stage_data = jsonb_set(
      jsonb_set(stage_data, array['done', s::text], to_jsonb(n + 1)),
      array['hits', s::text], to_jsonb(coalesce((stage_data -> 'hits' ->> s)::integer, 0) + case when hit then 1 else 0 end)),
    igraci = case when fin then jsonb_set(igraci, array[s::text, 'submitted'], 'true'::jsonb) else igraci end,
    updated_at = now()
  where id = p_id
  returning * into g;

  if fin and public._grupa_all_submitted(g.igraci) then
    perform public._grupa_parovi_resolve(p_id);
  end if;
  return public._grupa_out(p_id) || jsonb_build_object('moje', jsonb_build_object('picks', ps));
end;
$$;

-- Izađi (prepisano iz 0032, + Parovi: runda završava ako su svi preostali prošli sve pojmove).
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
  public._grupa_parovi_seconds(), public._grupa_parovi_new(uuid, integer, integer),
  public._grupa_parovi_key(uuid, integer), public._grupa_parovi_resolve(uuid),
  public._grupa_generate(uuid), public._grupa_tick(uuid)
from public, anon, authenticated;

revoke execute on function
  public.grupa_parovi_pick(uuid, integer, integer, integer), public.grupa_leave(uuid)
from public, anon;
grant execute on function
  public.grupa_parovi_pick(uuid, integer, integer, integer), public.grupa_leave(uuid)
to authenticated;
