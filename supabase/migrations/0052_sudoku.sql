-- Anesove igrice — nova igra Sudoku: napredak na nalogu, rang-lista i tri značke.
-- Plan: docs/plan-sudoku.md (§7).
--
-- Pokreni jednom u Supabase SQL editoru, PRIJE objave verzije sa Sudokuom (push na main): bez
-- sudoku_sync igra radi, ali napredak ostaje samo na uređaju, bez get_sudoku_leaderboard nema
-- rang-liste, a bez reda u `games` svaki rezultat bi bio odbijen (scores.game_id je strani ključ).
-- Starim verzijama aplikacije ne smeta. Može se pokrenuti ponovo: napredak i značke ostaju.
-- Ako se 0047 ikad pokrene ponovo, poslije nje pokreni i ovu (obje pišu _dostignuca_sve_mjere).

insert into public.games (id, name) values ('sudoku', 'Sudoku')
on conflict (id) do update set name = excluded.name;

-- Najbolji rezultat svakog igrača po nivou (više zvjezdica i kraće vrijeme, svako posebno).
create table if not exists public.sudoku_napredak (
  user_id uuid not null references public.profiles (id) on delete cascade,
  nivo smallint not null check (nivo between 1 and 20),
  -- 3 = bez greške i savjeta
  zvjezdice smallint not null check (zvjezdice between 1 and 3),
  -- najkraće vrijeme, najviše 24 sata
  ms integer not null check (ms > 0 and ms <= 86400000),
  updated_at timestamptz not null default now(),
  primary key (user_id, nivo)
);

alter table public.sudoku_napredak enable row level security;

drop policy if exists sudoku_napredak_select_own on public.sudoku_napredak;
create policy sudoku_napredak_select_own on public.sudoku_napredak
  for select to authenticated using (user_id = (select auth.uid()));

-- Upis samo preko sudoku_sync (nema insert/update/delete politika ni prava).
revoke all on public.sudoku_napredak from public, anon, authenticated;
grant select on public.sudoku_napredak to authenticated;

-- ---------------------------------------------------------------------------
-- Napredak
-- ---------------------------------------------------------------------------

-- Pošalji lokalni napredak i dobij spojeni napredak iz baze.
-- p_rezultati: [{ "nivo": 1..20, "zvjezdice": 1..3, "ms": 1..86400000 }, …], najviše 100.
-- Sve ili ništa: jedan neispravan red odbija cijeli poziv. Prazan niz samo čita. Isti nivo smije
-- biti više puta. Ponovljen poziv ne mijenja ništa, ni updated_at.
create or replace function public.sudoku_sync(p_rezultati jsonb)
returns table (nivo smallint, zvjezdice smallint, ms integer)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  uid uuid := auth.uid();
  losih integer;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if p_rezultati is null or jsonb_typeof(p_rezultati) <> 'array' then
    raise exception 'invalid_rezultati' using errcode = '22023';
  end if;
  if jsonb_array_length(p_rezultati) > 100 then
    raise exception 'too_many_rezultati' using errcode = '22023';
  end if;

  -- Broj se čita tek kad je sigurno broj (case); sve ostalo je null, a null je neispravan red.
  select count(*) into losih
  from jsonb_array_elements(p_rezultati) e
  cross join lateral (
    select
      case when jsonb_typeof(e -> 'nivo') = 'number' then (e ->> 'nivo')::numeric end as nivo,
      case when jsonb_typeof(e -> 'zvjezdice') = 'number' then (e ->> 'zvjezdice')::numeric end as zvjezdice,
      case when jsonb_typeof(e -> 'ms') = 'number' then (e ->> 'ms')::numeric end as ms
  ) r
  where (
    r.nivo between 1 and 20 and r.nivo = trunc(r.nivo)
    and r.zvjezdice in (1, 2, 3)
    and r.ms between 1 and 86400000 and r.ms = trunc(r.ms)
  ) is not true;
  if losih > 0 then
    raise exception 'invalid_rezultati' using errcode = '22023';
  end if;

  -- istovremeni pozivi istog igrača idu jedan po jedan
  perform pg_advisory_xact_lock(hashtext('sudoku_sync:' || uid::text));

  -- preko numeric, jer 3.0 je ispravan broj, a '3.0'::smallint greška
  insert into public.sudoku_napredak as t (user_id, nivo, zvjezdice, ms)
  select uid, r.nivo, max(r.zvjezdice), min(r.ms)
  from (
    select
      (e ->> 'nivo')::numeric::smallint as nivo,
      (e ->> 'zvjezdice')::numeric::smallint as zvjezdice,
      (e ->> 'ms')::numeric::integer as ms
    from jsonb_array_elements(p_rezultati) e
  ) r
  group by r.nivo
  on conflict (user_id, nivo) do update
    set zvjezdice = greatest(t.zvjezdice, excluded.zvjezdice),
        ms = least(t.ms, excluded.ms),
        updated_at = now()
    where excluded.zvjezdice > t.zvjezdice or excluded.ms < t.ms;

  return query
    select n.nivo, n.zvjezdice, n.ms
    from public.sudoku_napredak n
    where n.user_id = uid
    order by n.nivo;
end;
$$;

-- ---------------------------------------------------------------------------
-- Rang-lista i vrijednost za karticu
-- ---------------------------------------------------------------------------

-- Po ukupnim zvjezdicama (najviše 60). Pri istom broju zvjezdica prvo više riješenih nivoa, pa
-- tek onda kraći zbir vremena: ko ima manje nivoa, ima i kraći zbir, a nije bio brži.
create or replace function public.get_sudoku_leaderboard(p_limit integer default 50)
returns table (
  rank bigint,
  user_id uuid,
  username text,
  zvjezdice bigint,
  ms bigint,
  achieved_at timestamptz
)
language sql
stable
security definer -- namjerno: igrač inače vidi samo svoj napredak; vraćaju se samo zbirovi
set search_path = ''
as $$
  with z as (
    select
      n.user_id,
      sum(n.zvjezdice)::bigint as zvjezdice,
      count(*) as nivoa,
      sum(n.ms)::bigint as ms,
      max(n.updated_at) as achieved_at
    from public.sudoku_napredak n
    where not exists (select 1 from public.skriveni_nalozi h where h.user_id = n.user_id)
    group by n.user_id
  )
  select
    rank() over (order by z.zvjezdice desc, z.nivoa desc, z.ms asc)::bigint,
    z.user_id,
    p.username,
    z.zvjezdice,
    z.ms,
    z.achieved_at
  from z
  join public.profiles p on p.id = z.user_id
  where (select auth.uid()) is not null
  order by z.zvjezdice desc, z.nivoa desc, z.ms asc, z.achieved_at asc, z.user_id
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

-- Moje ukupne zvjezdice (0 = još nijedan riješen nivo).
create or replace function public.get_my_sudoku()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(n.zvjezdice), 0)::integer
  from public.sudoku_napredak n
  where n.user_id = (select auth.uid());
$$;

-- ---------------------------------------------------------------------------
-- Značke (0047): sve tri računa baza. Tekst je u aplikaciji.
-- ---------------------------------------------------------------------------

insert into public.dostignuca_spisak (id, redoslijed, izvor, pragovi, manje, granica, tajna) values
  ('sudoku.nivoi',             36, 'baza', '{5,10,20}',           false, null, false),
  ('sudoku.zvjezdice',         37, 'baza', '{20,40,60}',          false, null, false),
  ('sudoku.podvig',            38, 'baza', '{1}',                 false, null, false)
on conflict (id) do update set
  redoslijed = excluded.redoslijed, izvor = excluded.izvor, pragovi = excluded.pragovi,
  manje = excluded.manje, granica = excluded.granica, tajna = excluded.tajna;

-- Vrijednosti za Sudoku značke. Napredak se broji cijeli, bez obzira na vrijeme (kao Block Escape).
-- Podvig: zadnji nivo (20) s tri zvjezdice, dakle bez greške i savjeta.
create or replace function public._sudoku_mjere(p_uid uuid)
returns table (id text, vrijednost bigint)
language sql
stable
set search_path = ''
as $$
  select v.id, v.vrijednost
  from (
    select
      count(*) as nivoi,
      coalesce(sum(n.zvjezdice), 0)::bigint as zvjezdice,
      count(*) filter (where n.nivo = 20 and n.zvjezdice = 3) as podvig
    from public.sudoku_napredak n
    where n.user_id = p_uid
  ) s
  cross join lateral (values
    ('sudoku.nivoi', s.nivoi),
    ('sudoku.zvjezdice', s.zvjezdice),
    ('sudoku.podvig', s.podvig)
  ) v (id, vrijednost);
$$;

-- Kao u 0047, uz _sudoku_mjere.
create or replace function public._dostignuca_sve_mjere(p_uid uuid, p_od timestamptz)
returns table (id text, vrijednost bigint)
language sql
stable
set search_path = ''
as $$
  select m.id, m.vrijednost
  from public._dostignuca_mjere(p_uid, p_od) m
  join public.dostignuca_spisak s on s.id = m.id and s.izvor = 'baza'
  where m.vrijednost is not null
  union all
  select m.id, m.vrijednost
  from public._sudoku_mjere(p_uid) m
  join public.dostignuca_spisak s on s.id = m.id and s.izvor = 'baza'
  union all
  select g.id, g.vrijednost::bigint
  from public.dostignuca_mjere_igre g
  join public.dostignuca_spisak s on s.id = g.id and s.izvor = 'igra'
  where g.user_id = p_uid;
$$;

-- ---------------------------------------------------------------------------
-- Prava
-- ---------------------------------------------------------------------------

revoke execute on function
  public._sudoku_mjere(uuid), public._dostignuca_sve_mjere(uuid, timestamptz)
from public, anon, authenticated;

revoke execute on function
  public.sudoku_sync(jsonb), public.get_sudoku_leaderboard(integer), public.get_my_sudoku()
from public, anon;
grant execute on function
  public.sudoku_sync(jsonb), public.get_sudoku_leaderboard(integer), public.get_my_sudoku()
to authenticated;
