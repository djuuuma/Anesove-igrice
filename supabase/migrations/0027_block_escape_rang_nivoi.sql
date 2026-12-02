-- Anesove igrice — Block Escape: rang-lista po nivou na kojem je igrač, umjesto po bodovima.
--
-- Pokreni jednom u Supabase SQL editoru, PRIJE objave verzije koja je uključuje (push na main).
-- Starim verzijama aplikacije ne smeta. Može se pokrenuti ponovo.
--
-- Nivo se računa iz block_escape_progress: redni broj najdaljeg riješenog nivoa
-- (kW-NN → (W-1)*20 + NN, 20 nivoa po svijetu). Igra prikazuje sljedeći nivo („Nivo 38“).
-- Isti nivo dijeli mjesto; unutar njega redoslijed ide po zvjezdicama, pa bodovima.

create or replace function public.get_block_escape_leaderboard(p_limit integer default 50)
returns table (
  rank bigint,
  user_id uuid,
  username text,
  furthest integer,
  stars bigint,
  points bigint,
  achieved_at timestamptz
)
language sql
stable
security definer -- namjerno: igrač inače vidi samo svoj napredak; vraćaju se samo zbirovi
set search_path = ''
as $$
  with p as (
    select
      b.user_id,
      max(
        (split_part(substr(b.level_id, 2), '-', 1)::integer - 1) * 20
        + split_part(b.level_id, '-', 2)::integer
      ) as furthest,
      sum(b.stars)::bigint as stars,
      sum(b.points)::bigint as points,
      max(b.updated_at) as achieved_at
    from public.block_escape_progress b
    group by b.user_id
  )
  select
    rank() over (order by p.furthest desc)::bigint,
    p.user_id,
    pr.username,
    p.furthest,
    p.stars,
    p.points,
    p.achieved_at
  from p
  join public.profiles pr on pr.id = p.user_id
  where (select auth.uid()) is not null
  order by p.furthest desc, p.stars desc, p.points desc, p.achieved_at asc, p.user_id
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

revoke execute on function public.get_block_escape_leaderboard(integer) from public, anon;
grant execute on function public.get_block_escape_leaderboard(integer) to authenticated;
