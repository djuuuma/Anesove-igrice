-- Anesove igrice — skriveni nalozi na rang-listama i vrijednost za karticu igre.
--
-- Pokreni jednom u Supabase SQL editoru, PRIJE objave verzije koja je uključuje (push na main).
-- Starim verzijama aplikacije ne smeta: postojeće funkcije zadržavaju isti potpis.
-- Može se pokrenuti ponovo (ali ponovo sakrije nalog „tester“, vidi kraj fajla).
--
-- 1) Tabela skriveni_nalozi: nalozi za probu (npr. „tester“) koji se ne prikazuju ni na jednoj
--    rang-listi. Nalog i dalje radi normalno (prijava, igranje, lični rekordi). Klijent tabelu
--    ne vidi; čitaju je samo funkcije ispod.
-- 2) get_leaderboard, get_duel_wins_leaderboard i get_block_escape_leaderboard preskaču skrivene.
--    Partija Slagalice (dvoboj ili grupa) u kojoj je igrao skriveni nalog ne daje pobjedu nikome.
-- 3) Kartica igre na početnom ekranu pokazuje isto što i rang-lista:
--    get_my_duel_wins()             = moj broj pobjeda u Slagalici,
--    get_my_block_escape_furthest() = redni broj mog najdaljeg riješenog nivoa (0 = nijedan).
--    Pravila su na jednom mjestu: _sestoboj_pobjede() i _block_escape_nivo(level_id).
--
-- Sakrij nalog:
--   insert into public.skriveni_nalozi (user_id)
--   select id from public.profiles where lower(username) = 'ime' on conflict do nothing;
-- Vrati ga na rang-liste:
--   delete from public.skriveni_nalozi
--   where user_id = (select id from public.profiles where lower(username) = 'ime');

create table if not exists public.skriveni_nalozi (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.skriveni_nalozi enable row level security;
-- Nema politika ni prava: klijent ne vidi ko je skriven.
revoke all on public.skriveni_nalozi from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Pravila brojanja (privatno)
-- ---------------------------------------------------------------------------

-- Pobjede u Slagalici, jedan red po pobjedi (pravila iz 0025 i 0029):
--  * dvoboj: završen, s pobjednikom na bodove (bez predaje);
--  * grupa: završena, s pobjednikom, nije prekinuta (ended_early);
--  * i nijedan igrač u partiji nije skriven.
create or replace function public._sestoboj_pobjede()
returns table (user_id uuid, won_at timestamptz)
language sql
stable
set search_path = ''
as $$
  select d.winner, d.updated_at
  from public.duels d
  where d.status = 'finished'
    and d.winner is not null
    and d.forfeit_by is null
    and not exists (select 1 from public.skriveni_nalozi h where h.user_id in (d.p1, d.p2))
  union all
  select g.winner, g.updated_at
  from public.grupe g
  where g.status = 'finished'
    and g.winner is not null
    and not g.ended_early
    and not exists (select 1 from public.skriveni_nalozi h where h.user_id = any (g.clanovi));
$$;

-- Redni broj nivoa Block Escapea: kW-NN → (W-1)*20 + NN (20 nivoa po svijetu), kao u 0027.
create or replace function public._block_escape_nivo(p_level_id text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select (split_part(substr(p_level_id, 2), '-', 1)::integer - 1) * 20
       + split_part(p_level_id, '-', 2)::integer;
$$;

-- ---------------------------------------------------------------------------
-- Rang-liste (isti potpis kao prije, samo bez skrivenih)
-- ---------------------------------------------------------------------------

create or replace function public.get_leaderboard(p_game_id text, p_limit integer default 50)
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
    select s.user_id, count(*) as wins, max(s.won_at) as achieved_at
    from public._sestoboj_pobjede() s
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
      max(public._block_escape_nivo(b.level_id)) as furthest,
      sum(b.stars)::bigint as stars,
      sum(b.points)::bigint as points,
      max(b.updated_at) as achieved_at
    from public.block_escape_progress b
    where not exists (select 1 from public.skriveni_nalozi h where h.user_id = b.user_id)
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

-- ---------------------------------------------------------------------------
-- Vrijednost za karticu na početnom ekranu (samo moja)
-- ---------------------------------------------------------------------------

create or replace function public.get_my_duel_wins()
returns bigint
language sql
stable
security definer -- broji iz tuđih partija samo pobjede prijavljenog igrača
set search_path = ''
as $$
  select count(*) from public._sestoboj_pobjede() s where s.user_id = (select auth.uid());
$$;

create or replace function public.get_my_block_escape_furthest()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(max(public._block_escape_nivo(b.level_id)), 0)
  from public.block_escape_progress b
  where b.user_id = (select auth.uid());
$$;

-- ---------------------------------------------------------------------------
-- Prava
-- ---------------------------------------------------------------------------

revoke execute on function public._sestoboj_pobjede(), public._block_escape_nivo(text)
from public, anon, authenticated;

revoke execute on function
  public.get_leaderboard(text, integer), public.get_duel_wins_leaderboard(integer),
  public.get_block_escape_leaderboard(integer), public.get_my_duel_wins(),
  public.get_my_block_escape_furthest()
from public, anon;
grant execute on function
  public.get_leaderboard(text, integer), public.get_duel_wins_leaderboard(integer),
  public.get_block_escape_leaderboard(integer), public.get_my_duel_wins(),
  public.get_my_block_escape_furthest()
to authenticated;

-- ---------------------------------------------------------------------------
-- Nalog za probu: „tester“ se ne prikazuje na rang-listama.
-- ---------------------------------------------------------------------------

insert into public.skriveni_nalozi (user_id)
select p.id from public.profiles p where lower(p.username) = 'tester'
on conflict do nothing;
