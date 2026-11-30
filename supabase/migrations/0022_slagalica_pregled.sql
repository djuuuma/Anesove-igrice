-- Slagalica: duži pregled runde kad pobjednik dobije i bonus prema računaru.
-- Pokreni jednom u Supabase SQL editoru, NAKON 0021_soliter.sql.
--
-- Bodovi tada lete u tri koraka (baza, duža riječ, računar), što traje do ~11 s, pa bi
-- prikaz od 10 s prekinuo zadnji let. Ostale runde ostaju na _duel_reveal_seconds() (10 s).
-- Kompatibilno u oba smjera: klijenti sljedeću rundu čekaju po `deadline` iz reda, a novi
-- klijent trajanje pregleda računa iz updated_at → deadline.

create or replace function public._rijec_reveal_seconds(p_computer_bonus integer)
returns integer
language sql
immutable
set search_path = ''
as $$ select case when p_computer_bonus > 0 then 14 else public._duel_reveal_seconds() end $$;

-- Isto kao u 0007_slagalica.sql, samo `deadline` za 'rijec' koristi _rijec_reveal_seconds.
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
  letters text[];
  w1 text;
  w2 text;
  ok1 boolean;
  ok2 boolean;
  l1 integer;
  l2 integer;
  comp jsonb;
  cl integer;
  win1 boolean;
  wl integer;
  bonus integer := 0;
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

    -- Bliži pobjeđuje (10 bodova); jednako blizu → domaćin.
    if d1 is not null or d2 is not null then
      if d2 is null or d1 < d2 or (d1 = d2 and host_is_p1) then
        pts1 := 10;
      else
        pts2 := 10;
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

  elsif d.stage_data ->> 'type' = 'rijec' then
    letters := array(select jsonb_array_elements_text(d.stage_data -> 'letters'));
    w1 := public._slagalica_word(letters, a1 -> 'idx');
    w2 := public._slagalica_word(letters, a2 -> 'idx');
    ok1 := w1 is not null and exists (select 1 from public.slagalica_words where word = w1);
    ok2 := w2 is not null and exists (select 1 from public.slagalica_words where word = w2);
    l1 := case when ok1 then jsonb_array_length(a1 -> 'idx') end;
    l2 := case when ok2 then jsonb_array_length(a2 -> 'idx') end;
    comp := public._slagalica_computer(letters);
    cl := coalesce((comp ->> 'len')::integer, 0);

    -- Duža riječ pobjeđuje (ista dužina → domaćin): slova + 6 + bonus prema računaru.
    -- Gubitnik dobija samo broj slova svoje ispravne riječi.
    if l1 is not null or l2 is not null then
      win1 := l2 is null or (l1 is not null and (l1 > l2 or (l1 = l2 and host_is_p1)));
      wl := case when win1 then l1 else l2 end;
      bonus := case when wl > cl then 6 when wl = cl then 3 else 0 end;
      pts1 := case when win1 then l1 + 6 + bonus else coalesce(l1, 0) end;
      pts2 := case when win1 then coalesce(l2, 0) else l2 + 6 + bonus end;
    end if;

    update public.duels set
      phase = 'reveal',
      stage_result = jsonb_build_object(
        'type', 'rijec',
        'host', case when host_is_p1 then 'p1' else 'p2' end,
        'computer', comp,
        'p1', jsonb_build_object('word', w1, 'len', coalesce(l1, 0), 'valid', ok1, 'points', pts1),
        'p2', jsonb_build_object('word', w2, 'len', coalesce(l2, 0), 'valid', ok2, 'points', pts2)
      ),
      p1_score = p1_score + pts1,
      p2_score = p2_score + pts2,
      deadline = now() + make_interval(secs => public._rijec_reveal_seconds(bonus)),
      updated_at = now()
    where id = p_id;
  end if;
end;
$$;

-- Pomoćne funkcije nisu za API.
revoke execute on function
  public._rijec_reveal_seconds(integer), public._duel_resolve(uuid)
from public, anon, authenticated;
