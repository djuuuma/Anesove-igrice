-- Anesove igrice — sedmična rang-lista (tab „Ova sedmica“ uz „Sve vrijeme“).
--
-- Pokreni jednom u Supabase SQL editoru, NAKON 0038_skriveni_nalozi.sql i PRIJE objave verzije
-- koja je uključuje (push na main). Starim verzijama aplikacije ne smeta: postojeće funkcije se
-- ne mijenjaju, samo se dodaju nove. Može se pokrenuti ponovo (create or replace).
--
-- Sedmica počinje u ponedjeljak u 00:00 po sarajevskom vremenu (Europe/Sarajevo, s ljetnim
-- računanjem vremena) i traje do sljedećeg ponedjeljka; tada lista kreće ispočetka.
--
-- 1) _pocetak_sedmice(trenutak): početak sedmice u kojoj je taj trenutak (privatno).
-- 2) get_weekly_leaderboard(p_game_id, p_limit): kao get_leaderboard (isti stupci), ali samo
--    rezultati upisani od početka ove sedmice. Najbolji rezultat po igraču u ovoj sedmici.
-- 3) get_weekly_duel_wins_leaderboard(p_limit): kao get_duel_wins_leaderboard (isti stupci),
--    ali samo pobjede u Slagalici od početka ove sedmice (_sestoboj_pobjede().won_at).
-- Obje preskaču skrivene naloge (skriveni_nalozi, 0038), kao i ostale rang-liste.
--
-- Napomena: vrijeme rezultata je scores.created_at (kad ga baza primi), pa rezultat koji je
-- čekao na telefonu bez interneta ulazi u sedmicu u kojoj je poslan.
-- Rang-liste po napretku (Block Escape, Čuvari čaršije) nemaju sedmičnu verziju.

-- ---------------------------------------------------------------------------
-- Početak sedmice (privatno)
-- ---------------------------------------------------------------------------

create or replace function public._pocetak_sedmice(p_trenutak timestamptz)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  -- Lokalno vrijeme u Sarajevu → ponedjeljak 00:00 te sedmice → nazad u apsolutno vrijeme.
  select date_trunc('week', p_trenutak at time zone 'Europe/Sarajevo') at time zone 'Europe/Sarajevo';
$$;

-- ---------------------------------------------------------------------------
-- Rang-liste za ovu sedmicu
-- ---------------------------------------------------------------------------

create or replace function public.get_weekly_leaderboard(p_game_id text, p_limit integer default 50)
returns table (
  rank bigint,
  user_id uuid,
  username text,
  best_score integer,
  achieved_at timestamptz
)
language sql
stable
security definer -- namjerno: čita sve rezultate, vraća samo najbolji po igraču
set search_path = ''
as $$
  with best as (
    select distinct on (s.user_id) s.user_id, s.score, s.created_at
    from public.scores s
    where s.game_id = p_game_id
      and s.created_at >= public._pocetak_sedmice(now())
      and not exists (select 1 from public.skriveni_nalozi h where h.user_id = s.user_id)
    order by s.user_id, s.score desc, s.created_at asc
  )
  select
    rank() over (order by b.score desc)::bigint,
    b.user_id,
    p.username,
    b.score,
    b.created_at
  from best b
  join public.profiles p on p.id = b.user_id
  where (select auth.uid()) is not null
  order by b.score desc, b.created_at asc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

create or replace function public.get_weekly_duel_wins_leaderboard(p_limit integer default 50)
returns table (
  rank bigint,
  user_id uuid,
  username text,
  wins bigint,
  achieved_at timestamptz
)
language sql
stable
security definer -- namjerno: igrač inače vidi samo svoje partije; vraćaju se samo zbirovi
set search_path = ''
as $$
  with w as (
    select s.user_id, count(*) as wins, max(s.won_at) as achieved_at
    from public._sestoboj_pobjede() s
    where s.won_at >= public._pocetak_sedmice(now())
    group by s.user_id
  )
  select
    rank() over (order by w.wins desc)::bigint,
    w.user_id,
    p.username,
    w.wins,
    w.achieved_at
  from w
  join public.profiles p on p.id = w.user_id
  where (select auth.uid()) is not null
    and not exists (select 1 from public.skriveni_nalozi h where h.user_id = w.user_id)
  order by w.wins desc, w.achieved_at asc, w.user_id
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

-- ---------------------------------------------------------------------------
-- Prava
-- ---------------------------------------------------------------------------

revoke execute on function public._pocetak_sedmice(timestamptz) from public, anon, authenticated;

revoke execute on function
  public.get_weekly_leaderboard(text, integer), public.get_weekly_duel_wins_leaderboard(integer)
from public, anon;
grant execute on function
  public.get_weekly_leaderboard(text, integer), public.get_weekly_duel_wins_leaderboard(integer)
to authenticated;
