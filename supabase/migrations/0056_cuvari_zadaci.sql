-- Anesove igrice — Čuvari čaršije: pečati (riješeni zadaci) na nalogu, na rang-listi i značka „Pečati“.
-- Plan: docs/plan-cuvari-carsije-prosirenje.md (§7, §9).
--
-- Pokreni jednom u Supabase SQL editoru, PRIJE objave verzije sa zadacima (push na main): bez nje
-- zadaci rade, ali pečati ostaju samo na uređaju. Starim verzijama aplikacije ne smeta: one ne šalju
-- `zadaci`, a pečati iz baze im se ne brišu. Može se pokrenuti ponovo.
-- Poslije ove se 0040 više ne pokreće (cuvari_carsije_sync sad vraća i `zadaci`), a ako se 0047, 0052,
-- 0054 ili 0055 ikad pokrenu ponovo, poslije njih pokreni i ovu (sve pišu _dostignuca_sve_mjere).

-- Riješeni zadaci na mapi, po abecedi i bez ponavljanja. Spisak zadataka zna samo igra
-- (src/games/cuvari-carsije/data/zadaci.ts), pa za nove zadatke ne treba migracija.
alter table public.cuvari_carsije_progress
  add column if not exists zadaci text[] not null default '{}';
alter table public.cuvari_carsije_progress
  drop constraint if exists cuvari_carsije_progress_zadaci_check;
alter table public.cuvari_carsije_progress
  add constraint cuvari_carsije_progress_zadaci_check check (cardinality(zadaci) <= 10);

-- ---------------------------------------------------------------------------
-- Napredak
-- ---------------------------------------------------------------------------

-- Kao u 0040, uz `zadaci`: [{ "map_id", "lako", "srednje", "tesko", "talas", "zadaci"?: ["nane", …] }, …].
-- `zadaci` smije nedostajati (starija aplikacija). Pečat se samo dodaje, najviše 10 po mapi.
-- Nov oblik rezultata traži da se funkcija prvo obriše.
drop function if exists public.cuvari_carsije_sync(jsonb);
create function public.cuvari_carsije_sync(p_maps jsonb)
returns table (map_id text, lako boolean, srednje boolean, tesko boolean, talas smallint, zadaci text[])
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
          <> floor((case when jsonb_typeof(e -> 'talas') = 'number' then (e ->> 'talas')::numeric end))
     -- bez ključa je u redu; inače niz do 10 ispravnih imena
     or case coalesce(jsonb_typeof(e -> 'zadaci'), 'nema')
          when 'nema' then false
          when 'array' then jsonb_array_length(e -> 'zadaci') > 10 or exists (
            select 1 from jsonb_array_elements(e -> 'zadaci') z
            where jsonb_typeof(z) <> 'string' or (z #>> '{}') !~ '^[a-z][a-z0-9-]{1,30}$')
          else true
        end;
  if bad > 0 then
    raise exception 'invalid_maps' using errcode = '22023';
  end if;

  -- ista mapa više puta, ili novi pečati uz stare: preko 10 zajedno je greška, i ništa se ne upiše
  if exists (
    select 1
    from (
      select e ->> 'map_id' as mapa, z
      from jsonb_array_elements(p_maps) e cross join lateral jsonb_array_elements_text(e -> 'zadaci') z
      union
      select p.map_id, z
      from public.cuvari_carsije_progress p cross join lateral unnest(p.zadaci) z
      where p.user_id = uid
    ) s
    group by s.mapa
    having count(*) > 10
  ) then
    raise exception 'too_many_zadaci' using errcode = '22023';
  end if;

  insert into public.cuvari_carsije_progress as t (user_id, map_id, lako, srednje, tesko, talas, zadaci)
  select uid, r.mapa, r.lako, r.srednje, r.tesko, r.talas,
         array(
           select distinct z
           from jsonb_array_elements(p_maps) e cross join lateral jsonb_array_elements_text(e -> 'zadaci') z
           where e ->> 'map_id' = r.mapa
           order by z
         )
  from (
    select e ->> 'map_id' as mapa,
           bool_or((e ->> 'lako')::boolean) as lako, bool_or((e ->> 'srednje')::boolean) as srednje,
           bool_or((e ->> 'tesko')::boolean) as tesko, max((e ->> 'talas')::smallint) as talas
    from jsonb_array_elements(p_maps) e
    group by e ->> 'map_id'
  ) r
  on conflict (user_id, map_id) do update
    set lako = t.lako or excluded.lako,
        srednje = t.srednje or excluded.srednje,
        tesko = t.tesko or excluded.tesko,
        talas = greatest(t.talas, excluded.talas),
        zadaci = array(select distinct z from unnest(t.zadaci || excluded.zadaci) z order by z),
        updated_at = now()
    where (excluded.lako and not t.lako)
       or (excluded.srednje and not t.srednje)
       or (excluded.tesko and not t.tesko)
       or excluded.talas > t.talas
       or not excluded.zadaci <@ t.zadaci;

  select count(*) into saved from public.cuvari_carsije_progress p where p.user_id = uid;
  if saved > 50 then
    raise exception 'too_many_maps' using errcode = '22023';
  end if;

  return query
    select p.map_id, p.lako, p.srednje, p.tesko, p.talas, p.zadaci
    from public.cuvari_carsije_progress p
    where p.user_id = uid
    order by p.map_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Rang-lista i kartica: medalje i pečati zajedno (trofeji), pa najveći talas
-- ---------------------------------------------------------------------------

-- Kao u 0040; kolona se i dalje zove `medalje` zbog starijih verzija aplikacije.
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
      sum(c.lako::integer + c.srednje::integer + c.tesko::integer + cardinality(c.zadaci))::integer as medalje,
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

create or replace function public.get_my_cuvari_carsije_bodovi()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(c.lako::integer + c.srednje::integer + c.tesko::integer + cardinality(c.zadaci))::integer * 1000
                  + max(c.talas)::integer, 0)
  from public.cuvari_carsije_progress c
  where c.user_id = (select auth.uid());
$$;

-- ---------------------------------------------------------------------------
-- Značka (0047): računa je baza. Tekst je u aplikaciji.
-- ---------------------------------------------------------------------------

insert into public.dostignuca_spisak (id, redoslijed, izvor, pragovi, manje, granica, tajna) values
  ('cuvari-carsije.pecati',    45, 'baza', '{5,20,54}',           false, null, false)
on conflict (id) do update set
  redoslijed = excluded.redoslijed, izvor = excluded.izvor, pragovi = excluded.pragovi,
  manje = excluded.manje, granica = excluded.granica, tajna = excluded.tajna;

-- Broj pečata, bez obzira na vrijeme (kao i medalje). „Čuvar“ i dalje broji samo medalje.
create or replace function public._cuvari_mjere(p_uid uuid)
returns table (id text, vrijednost bigint)
language sql
stable
set search_path = ''
as $$
  select 'cuvari-carsije.pecati', coalesce(sum(cardinality(c.zadaci)), 0)::bigint
  from public.cuvari_carsije_progress c
  where c.user_id = p_uid;
$$;

-- Kao u 0055, uz _cuvari_mjere.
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
  select m.id, m.vrijednost
  from public._cuvari_mjere(p_uid) m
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
  public._cuvari_mjere(uuid), public._dostignuca_sve_mjere(uuid, timestamptz)
from public, anon, authenticated;

revoke execute on function
  public.cuvari_carsije_sync(jsonb), public.get_cuvari_carsije_leaderboard(integer),
  public.get_my_cuvari_carsije_bodovi()
from public, anon;
grant execute on function
  public.cuvari_carsije_sync(jsonb), public.get_cuvari_carsije_leaderboard(integer),
  public.get_my_cuvari_carsije_bodovi()
to authenticated;
