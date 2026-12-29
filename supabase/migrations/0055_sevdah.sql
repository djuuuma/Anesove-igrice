-- Anesove igrice — nova igra Sevdah: rang-lista, merak po pjesmi na nalogu i tri značke.
-- Plan: docs/plan-sevdah.md (§9).
--
-- Pokreni jednom u Supabase SQL editoru, PRIJE objave verzije sa Sevdahom (push na main): bez reda
-- u `games` svaki rezultat bi bio odbijen (scores.game_id je strani ključ), a bez sevdah_sync igra
-- radi, ali merak ostaje samo na uređaju. Starim verzijama aplikacije ne smeta. Može se pokrenuti
-- ponovo: merak i značke ostaju.
-- Ako se 0047, 0052 ili 0054 ikad pokrenu ponovo, poslije njih pokreni i ovu (sve pišu
-- _dostignuca_sve_mjere).

insert into public.games (id, name) values ('sevdah', 'Sevdah')
on conflict (id) do update set name = excluded.name;

-- Najbolji merak svakog igrača po pjesmi, u desetinkama postotka. Spisak pjesama zna samo igra, pa
-- za novu pjesmu ne treba migracija; `pjesma` je njen id (src/games/sevdah/pjesme/).
create table if not exists public.sevdah_napredak (
  user_id uuid not null references public.profiles (id) on delete cascade,
  pjesma text not null check (pjesma ~ '^[a-z0-9-]{1,40}$'),
  merak smallint not null check (merak between 1 and 1000),
  updated_at timestamptz not null default now(),
  primary key (user_id, pjesma)
);

alter table public.sevdah_napredak enable row level security;

drop policy if exists sevdah_napredak_select_own on public.sevdah_napredak;
create policy sevdah_napredak_select_own on public.sevdah_napredak
  for select to authenticated using (user_id = (select auth.uid()));

-- Upis samo preko sevdah_sync (nema insert/update/delete politika ni prava).
revoke all on public.sevdah_napredak from public, anon, authenticated;
grant select on public.sevdah_napredak to authenticated;

-- ---------------------------------------------------------------------------
-- Napredak
-- ---------------------------------------------------------------------------

-- Pošalji lokalni merak i dobij spojeni iz baze: [{ "pjesma", "merak" }, …].
-- p_pjesme: [{ "pjesma": id, "merak": 1..1000 }, …], najviše 100.
-- Sve ili ništa: jedan neispravan red odbija cijeli poziv. Prazan niz samo čita. Ista pjesma smije
-- biti više puta. Ponovljen poziv ne mijenja ništa, ni updated_at. Igrač može imati najviše 100 pjesama.
create or replace function public.sevdah_sync(p_pjesme jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  losih integer;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if p_pjesme is null or jsonb_typeof(p_pjesme) <> 'array' then
    raise exception 'invalid_pjesme' using errcode = '22023';
  end if;
  if jsonb_array_length(p_pjesme) > 100 then
    raise exception 'too_many_pjesme' using errcode = '22023';
  end if;

  -- Vrijednost se čita tek kad je sigurno pravog tipa (case); sve ostalo je null, a null je neispravan red.
  select count(*) into losih
  from jsonb_array_elements(p_pjesme) e
  cross join lateral (
    select
      case when jsonb_typeof(e -> 'pjesma') = 'string' then e ->> 'pjesma' end as pjesma,
      case when jsonb_typeof(e -> 'merak') = 'number' then (e ->> 'merak')::numeric end as merak
  ) r
  where (
    r.pjesma ~ '^[a-z0-9-]{1,40}$'
    and r.merak between 1 and 1000 and r.merak = trunc(r.merak)
  ) is not true;
  if losih > 0 then
    raise exception 'invalid_pjesme' using errcode = '22023';
  end if;

  -- istovremeni pozivi istog igrača idu jedan po jedan
  perform pg_advisory_xact_lock(hashtext('sevdah_sync:' || uid::text));

  -- preko numeric, jer 900.0 je ispravan broj, a '900.0'::smallint greška
  insert into public.sevdah_napredak as t (user_id, pjesma, merak)
  select uid, e ->> 'pjesma', max((e ->> 'merak')::numeric::smallint)
  from jsonb_array_elements(p_pjesme) e
  group by e ->> 'pjesma'
  on conflict (user_id, pjesma) do update
    set merak = excluded.merak, updated_at = now()
    where excluded.merak > t.merak;

  if (select count(*) from public.sevdah_napredak n where n.user_id = uid) > 100 then
    raise exception 'too_many_pjesme' using errcode = '22023';
  end if;

  return (
    select coalesce(jsonb_agg(jsonb_build_object('pjesma', n.pjesma, 'merak', n.merak) order by n.pjesma), '[]'::jsonb)
    from public.sevdah_napredak n
    where n.user_id = uid
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Značke (0047): prve dvije računa baza, podvig javlja igra. Tekst je u aplikaciji.
-- ---------------------------------------------------------------------------

insert into public.dostignuca_spisak (id, redoslijed, izvor, pragovi, manje, granica, tajna) values
  ('sevdah.pjesme',            42, 'baza', '{3,7,11}',            false, null, false),
  ('sevdah.merak',             43, 'baza', '{3000,6500,9500}',    false, null, false),
  ('sevdah.bez-daha',          44, 'igra', '{1}',                 false, 1,    false)
on conflict (id) do update set
  redoslijed = excluded.redoslijed, izvor = excluded.izvor, pragovi = excluded.pragovi,
  manje = excluded.manje, granica = excluded.granica, tajna = excluded.tajna;

-- Vrijednosti za prve dvije značke, bez obzira na vrijeme (igra je novija od znački).
create or replace function public._sevdah_mjere(p_uid uuid)
returns table (id text, vrijednost bigint)
language sql
stable
set search_path = ''
as $$
  select 'sevdah.pjesme', count(*) filter (where n.merak >= 750)
  from public.sevdah_napredak n
  where n.user_id = p_uid
  union all
  select 'sevdah.merak', coalesce(sum(n.merak), 0)::bigint
  from public.sevdah_napredak n
  where n.user_id = p_uid;
$$;

-- Kao u 0054, uz _sevdah_mjere.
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
  select m.id, m.vrijednost
  from public._klikeri_mjere(p_uid) m
  join public.dostignuca_spisak s on s.id = m.id and s.izvor = 'baza'
  union all
  select m.id, m.vrijednost
  from public._sevdah_mjere(p_uid) m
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
  public._sevdah_mjere(uuid), public._dostignuca_sve_mjere(uuid, timestamptz)
from public, anon, authenticated;

revoke execute on function public.sevdah_sync(jsonb) from public, anon;
grant execute on function public.sevdah_sync(jsonb) to authenticated;
