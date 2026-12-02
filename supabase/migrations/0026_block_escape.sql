-- Anesove igrice — nova igra Block Escape: rezultati, rang-lista i napredak po nivoima na nalogu.
--
-- Pokreni jednom u Supabase SQL editoru, PRIJE objave verzije s Block Escapeom (push na main):
-- scores.game_id je strani ključ na games.id, pa bi bez reda u `games` svaki rezultat bio odbijen,
-- a bez funkcije block_escape_sync igra radi, ali napredak ostaje samo na uređaju.
-- Starim verzijama aplikacije ne smeta. Može se pokrenuti ponovo.

insert into public.games (id, name) values ('block-escape', 'Block Escape')
on conflict (id) do update set name = excluded.name;

-- Najbolji rezultat svakog igrača po nivou (veće zvjezdice i veći bodovi, posebno).
create table if not exists public.block_escape_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  level_id text not null check (level_id ~ '^k[1-9][0-9]?-[0-9]{2}$'),
  stars smallint not null check (stars between 1 and 3),
  points integer not null check (points between 500 and 1000),
  updated_at timestamptz not null default now(),
  primary key (user_id, level_id)
);

alter table public.block_escape_progress enable row level security;

drop policy if exists block_escape_progress_select_own on public.block_escape_progress;
create policy block_escape_progress_select_own on public.block_escape_progress
  for select to authenticated using (user_id = (select auth.uid()));

-- Upis samo preko block_escape_sync (nema insert/update/delete politika ni prava).
revoke all on public.block_escape_progress from anon, authenticated;
grant select on public.block_escape_progress to authenticated;

-- Pošalji lokalni napredak i dobij spojeni napredak iz baze.
-- p_results: [{ "level_id": "k1-01", "stars": 1..3, "points": 500..1000 }, …], najviše 500.
-- Sve ili ništa: jedan neispravan red odbija cijeli poziv. Prazan niz samo čita.
create or replace function public.block_escape_sync(p_results jsonb)
returns table (level_id text, stars smallint, points integer)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  uid uuid := auth.uid();
  bad integer;
  saved integer;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if p_results is null or jsonb_typeof(p_results) <> 'array' then
    raise exception 'invalid_results' using errcode = '22023';
  end if;
  if jsonb_array_length(p_results) > 500 then
    raise exception 'too_many_results' using errcode = '22023';
  end if;

  -- istovremeni pozivi istog igrača idu jedan po jedan (granica od 500 nivoa)
  perform pg_advisory_xact_lock(hashtext('block_escape_sync:' || uid::text));

  select count(*) into bad
  from jsonb_array_elements(p_results) e
  where jsonb_typeof(e) <> 'object'
     or jsonb_typeof(e -> 'level_id') is distinct from 'string'
     or (e ->> 'level_id') !~ '^k[1-9][0-9]?-[0-9]{2}$'
     or jsonb_typeof(e -> 'stars') is distinct from 'number'
     or jsonb_typeof(e -> 'points') is distinct from 'number'
     or (case when jsonb_typeof(e -> 'stars') = 'number' then (e ->> 'stars')::numeric end) not in (1, 2, 3)
     or coalesce((case when jsonb_typeof(e -> 'points') = 'number' then (e ->> 'points')::numeric end), -1)
          not between 500 and 1000
     or (case when jsonb_typeof(e -> 'points') = 'number' then (e ->> 'points')::numeric end)
          <> floor((case when jsonb_typeof(e -> 'points') = 'number' then (e ->> 'points')::numeric end));
  if bad > 0 then
    raise exception 'invalid_results' using errcode = '22023';
  end if;

  insert into public.block_escape_progress as t (user_id, level_id, stars, points)
  select uid, e ->> 'level_id', max((e ->> 'stars')::smallint), max((e ->> 'points')::integer)
  from jsonb_array_elements(p_results) e
  group by e ->> 'level_id'
  on conflict (user_id, level_id) do update
    set stars = greatest(t.stars, excluded.stars),
        points = greatest(t.points, excluded.points),
        updated_at = now()
    where excluded.stars > t.stars or excluded.points > t.points;

  select count(*) into saved from public.block_escape_progress p where p.user_id = uid;
  if saved > 500 then
    raise exception 'too_many_levels' using errcode = '22023';
  end if;

  return query
    select p.level_id, p.stars, p.points
    from public.block_escape_progress p
    where p.user_id = uid
    order by p.level_id;
end;
$$;

revoke execute on function public.block_escape_sync(jsonb) from public, anon;
grant execute on function public.block_escape_sync(jsonb) to authenticated;
