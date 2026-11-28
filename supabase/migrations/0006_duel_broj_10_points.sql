-- Anesove igrice — Šestoboj: novo bodovanje mini-igre s brojevima.
-- Pokreni jednom u Supabase SQL editoru, NAKON 0005_duel_play_90s.sql.
--
-- Pobjednik runde dobija 10 bodova, drugi igrač 0:
--   - pobjednik je onaj čiji je rezultat bliži traženom broju (tačan pogodak = razlika 0),
--   - ako su oba jednako blizu (npr. isti broj), pobjeđuje domaćin runde,
--   - ako niko nema ispravno rješenje, niko ne dobija bodove.
-- (Ranije: tačno = 20, inače bliži = 10.)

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
  end if;
end;
$$;
