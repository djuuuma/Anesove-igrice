-- Anesove igrice — Slagalica (slug 'sestoboj'): rang-lista po ukupnom broju pobjeda.
--
-- Pobjeda = završena partija u kojoj je igrač imao više bodova (duels.winner).
-- Ne broje se: neriješeno (winner je null), predaja (forfeit_by nije null),
-- otkazane i nedovršene partije. Broje se i partije odigrane prije ove migracije.
--
-- Pokreni jednom u Supabase SQL editoru, PRIJE objave verzije koja za Slagalicu uključuje
-- `leaderboard: 'wins'` (push na main). Starim verzijama ne smeta: get_leaderboard se ne mijenja.
-- Može se pokrenuti ponovo (create or replace).
--
-- Napomena: brisanje naloga briše i njegove partije (on delete cascade), pa protivnici
-- tada gube pobjede protiv tog igrača.

create or replace function public.get_duel_wins_leaderboard(p_limit integer default 50)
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
    select d.winner as user_id, count(*) as wins, max(d.updated_at) as achieved_at
    from public.duels d
    where d.status = 'finished'
      and d.winner is not null
      and d.forfeit_by is null
    group by d.winner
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
  order by w.wins desc, w.achieved_at asc, w.user_id
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

revoke execute on function public.get_duel_wins_leaderboard(integer) from public, anon;
grant execute on function public.get_duel_wins_leaderboard(integer) to authenticated;
