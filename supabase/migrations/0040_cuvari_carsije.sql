-- Anesove igrice — nova igra Čuvari čaršije: napredak na nalogu i rang-lista po medaljama.
--
-- Pokreni jednom u Supabase SQL editoru PRIJE prve prijavljene probe igre i prije objave
-- (push na main): scores.game_id je strani ključ na games.id, pa bi bez reda u `games` lični
-- rekord bio odbijen, a bez cuvari_carsije_sync igra radi, ali napredak ostaje samo na uređaju.
-- Starim verzijama aplikacije ne smeta. Može se pokrenuti ponovo.
--
-- Napredak po mapi: tri medalje (lako = bronzana, srednje = srebrna, tesko = zlatna) i najveći
-- preživljen talas (bilo koja težina, i Slobodna igra). Rang-lista: broj medalja, pa najveći
-- talas na bilo kojoj mapi. Kartica igre: medalje × 1000 + najveći talas (isto kao lični rekord).
-- Skriveni nalozi (0038) se ne prikazuju.

insert into public.games (id, name) values ('cuvari-carsije', 'Čuvari čaršije')
on conflict (id) do update set name = excluded.name;

create table if not exists public.cuvari_carsije_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  map_id text not null check (map_id ~ '^[a-z][a-z0-9-]{1,30}$'),
  lako boolean not null default false,
  srednje boolean not null default false,
  tesko boolean not null default false,
  talas smallint not null default 0 check (talas between 0 and 999),
  updated_at timestamptz not null default now(),
  primary key (user_id, map_id)
);

alter table public.cuvari_carsije_progress enable row level security;

drop policy if exists cuvari_carsije_progress_select_own on public.cuvari_carsije_progress;
create policy cuvari_carsije_progress_select_own on public.cuvari_carsije_progress
  for select to authenticated using (user_id = (select auth.uid()));

-- Upis samo preko cuvari_carsije_sync (nema insert/update/delete politika ni prava).
revoke all on public.cuvari_carsije_progress from anon, authenticated;
grant select on public.cuvari_carsije_progress to authenticated;

-- Pošalji lokalni napredak i dobij spojeni napredak iz baze.
-- p_maps: [{ "map_id": "bascarsija", "lako": true, "srednje": false, "tesko": false, "talas": 31 }, …],
-- najviše 50. Medalja koja je jednom osvojena ostaje, talas se pamti najveći, pa je ponavljanje
-- bezbjedno. Sve ili ništa: jedan neispravan red odbija cijeli poziv. Prazan niz samo čita.
create or replace function public.cuvari_carsije_sync(p_maps jsonb)
returns table (map_id text, lako boolean, srednje boolean, tesko boolean, talas smallint)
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
  if p_maps is null or jsonb_typeof(p_maps) <> 'array' then
    raise exception 'invalid_maps' using errcode = '22023';
  end if;
  if jsonb_array_length(p_maps) > 50 then
    raise exception 'too_many_maps' using errcode = '22023';
  end if;

  -- istovremeni pozivi istog igrača idu jedan po jedan (granica od 50 mapa)
  perform pg_advisory_xact_lock(hashtext('cuvari_carsije_sync:' || uid::text));

  select count(*) into bad
  from jsonb_array_elements(p_maps) e
  where jsonb_typeof(e) <> 'object'
     or jsonb_typeof(e -> 'map_id') is distinct from 'string'
     or (e ->> 'map_id') !~ '^[a-z][a-z0-9-]{1,30}$'
     or jsonb_typeof(e -> 'lako') is distinct from 'boolean'
     or jsonb_typeof(e -> 'srednje') is distinct from 'boolean'
     or jsonb_typeof(e -> 'tesko') is distinct from 'boolean'
     or jsonb_typeof(e -> 'talas') is distinct from 'number'
     or coalesce((case when jsonb_typeof(e -> 'talas') = 'number' then (e ->> 'talas')::numeric end), -1)
          not between 0 and 999
     or (case when jsonb_typeof(e -> 'talas') = 'number' then (e ->> 'talas')::numeric end)
          <> floor((case when jsonb_typeof(e -> 'talas') = 'number' then (e ->> 'talas')::numeric end));
  if bad > 0 then
    raise exception 'invalid_maps' using errcode = '22023';
  end if;

  insert into public.cuvari_carsije_progress as t (user_id, map_id, lako, srednje, tesko, talas)
  select uid, e ->> 'map_id',
         bool_or((e ->> 'lako')::boolean), bool_or((e ->> 'srednje')::boolean),
         bool_or((e ->> 'tesko')::boolean), max((e ->> 'talas')::smallint)
  from jsonb_array_elements(p_maps) e
  group by e ->> 'map_id'
  on conflict (user_id, map_id) do update
    set lako = t.lako or excluded.lako,
        srednje = t.srednje or excluded.srednje,
        tesko = t.tesko or excluded.tesko,
        talas = greatest(t.talas, excluded.talas),
        updated_at = now()
    where (excluded.lako and not t.lako)
       or (excluded.srednje and not t.srednje)
       or (excluded.tesko and not t.tesko)
       or excluded.talas > t.talas;

  select count(*) into saved from public.cuvari_carsije_progress p where p.user_id = uid;
  if saved > 50 then
    raise exception 'too_many_maps' using errcode = '22023';
  end if;

  return query
    select p.map_id, p.lako, p.srednje, p.tesko, p.talas
    from public.cuvari_carsije_progress p
    where p.user_id = uid
    order by p.map_id;
end;
$$;

-- Rang-lista: broj medalja, pa najveći talas na bilo kojoj mapi; isti par dijeli mjesto.
create or replace function public.get_cuvari_carsije_leaderboard(p_limit integer default 50)
returns table (
  rank bigint,
  user_id uuid,
  username text,
  medalje integer,
  talas integer,
  achieved_at timestamptz
)
language sql
stable
security definer -- namjerno: igrač inače vidi samo svoj napredak; vraćaju se samo zbirovi
set search_path = ''
as $$
  with p as (
    select
      c.user_id,
      sum(c.lako::integer + c.srednje::integer + c.tesko::integer)::integer as medalje,
      max(c.talas)::integer as talas,
      max(c.updated_at) as achieved_at
    from public.cuvari_carsije_progress c
    where not exists (select 1 from public.skriveni_nalozi h where h.user_id = c.user_id)
    group by c.user_id
  )
  select
    rank() over (order by p.medalje desc, p.talas desc)::bigint,
    p.user_id,
    pr.username,
    p.medalje,
    p.talas,
    p.achieved_at
  from p
  join public.profiles pr on pr.id = p.user_id
  where (select auth.uid()) is not null
    and (p.medalje > 0 or p.talas > 0)
  order by p.medalje desc, p.talas desc, p.achieved_at asc, p.user_id
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

-- Za karticu igre na početnom ekranu: moje medalje × 1000 + najveći talas (0 = još ništa).
create or replace function public.get_my_cuvari_carsije_bodovi()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(c.lako::integer + c.srednje::integer + c.tesko::integer)::integer * 1000
                  + max(c.talas)::integer, 0)
  from public.cuvari_carsije_progress c
  where c.user_id = (select auth.uid());
$$;

revoke execute on function
  public.cuvari_carsije_sync(jsonb), public.get_cuvari_carsije_leaderboard(integer),
  public.get_my_cuvari_carsije_bodovi()
from public, anon;
grant execute on function
  public.cuvari_carsije_sync(jsonb), public.get_cuvari_carsije_leaderboard(integer),
  public.get_my_cuvari_carsije_bodovi()
to authenticated;
