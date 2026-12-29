-- Anesove igrice — nova igra Klikeri: dvije rang-liste, napredak izazova na nalogu i tri značke.
-- Plan: docs/plan-klikeri.md (§9).
--
-- Pokreni jednom u Supabase SQL editoru, PRIJE objave verzije s Klikerima (push na main): bez
-- redova u `games` svaki rezultat bi bio odbijen (scores.game_id je strani ključ), a bez
-- klikeri_sync igra radi, ali napredak izazova ostaje samo na uređaju. Starim verzijama aplikacije
-- ne smeta. Može se pokrenuti ponovo: napredak i značke ostaju. Ne zavisi od 0053.
-- Ako se 0047 ili 0052 ikad pokrenu ponovo, poslije njih pokreni i ovu (sve pišu
-- _dostignuca_sve_mjere).

insert into public.games (id, name) values
  ('klikeri', 'Klikeri'),
  ('klikeri-izazovi', 'Klikeri: Izazovi')
on conflict (id) do update set name = excluded.name;

-- Najbolji rezultat svakog igrača po izazovu (više zvjezdica i manje udaraca, svako posebno).
create table if not exists public.klikeri_napredak (
  user_id uuid not null references public.profiles (id) on delete cascade,
  nivo smallint not null check (nivo between 1 and 40),
  zvjezdice smallint not null check (zvjezdice between 1 and 3),
  udarci smallint not null check (udarci between 1 and 20),
  updated_at timestamptz not null default now(),
  primary key (user_id, nivo)
);

alter table public.klikeri_napredak enable row level security;

drop policy if exists klikeri_napredak_select_own on public.klikeri_napredak;
create policy klikeri_napredak_select_own on public.klikeri_napredak
  for select to authenticated using (user_id = (select auth.uid()));

-- Upis samo preko klikeri_sync (nema insert/update/delete politika ni prava).
revoke all on public.klikeri_napredak from public, anon, authenticated;
grant select on public.klikeri_napredak to authenticated;

-- ---------------------------------------------------------------------------
-- Napredak
-- ---------------------------------------------------------------------------

-- Pobjede protiv komšije: rezultat od 1000 naviše (POBJEDA u logic/bodovi.ts; poraz je uvijek manji).
-- Prazan izlaz je 0. Tako se broje i pobjede s drugog uređaja, a broj se ne može poslati lažan.
create or replace function public._klikeri_pobjede(p_uid uuid)
returns bigint
language sql
stable
set search_path = ''
as $$
  select count(*) from public.scores s
  where s.user_id = p_uid and s.game_id = 'klikeri' and s.score >= 1000;
$$;

-- Pošalji lokalni napredak i dobij spojeni napredak iz baze i broj pobjeda:
-- { "nivoi": [{ "nivo", "zvjezdice", "udarci" }, …], "pobjede": n }.
-- p_nivoi: [{ "nivo": 1..40, "zvjezdice": 1..3, "udarci": 1..20 }, …], najviše 100.
-- Sve ili ništa: jedan neispravan red odbija cijeli poziv. Prazan niz samo čita. Isti nivo smije
-- biti više puta. Ponovljen poziv ne mijenja ništa, ni updated_at.
create or replace function public.klikeri_sync(p_nivoi jsonb)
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
  if p_nivoi is null or jsonb_typeof(p_nivoi) <> 'array' then
    raise exception 'invalid_nivoi' using errcode = '22023';
  end if;
  if jsonb_array_length(p_nivoi) > 100 then
    raise exception 'too_many_nivoi' using errcode = '22023';
  end if;

  -- Broj se čita tek kad je sigurno broj (case); sve ostalo je null, a null je neispravan red.
  select count(*) into losih
  from jsonb_array_elements(p_nivoi) e
  cross join lateral (
    select
      case when jsonb_typeof(e -> 'nivo') = 'number' then (e ->> 'nivo')::numeric end as nivo,
      case when jsonb_typeof(e -> 'zvjezdice') = 'number' then (e ->> 'zvjezdice')::numeric end as zvjezdice,
      case when jsonb_typeof(e -> 'udarci') = 'number' then (e ->> 'udarci')::numeric end as udarci
  ) r
  where (
    r.nivo between 1 and 40 and r.nivo = trunc(r.nivo)
    and r.zvjezdice in (1, 2, 3)
    and r.udarci between 1 and 20 and r.udarci = trunc(r.udarci)
  ) is not true;
  if losih > 0 then
    raise exception 'invalid_nivoi' using errcode = '22023';
  end if;

  -- istovremeni pozivi istog igrača idu jedan po jedan
  perform pg_advisory_xact_lock(hashtext('klikeri_sync:' || uid::text));

  -- preko numeric, jer 3.0 je ispravan broj, a '3.0'::smallint greška
  insert into public.klikeri_napredak as t (user_id, nivo, zvjezdice, udarci)
  select uid, r.nivo, max(r.zvjezdice), min(r.udarci)
  from (
    select
      (e ->> 'nivo')::numeric::smallint as nivo,
      (e ->> 'zvjezdice')::numeric::smallint as zvjezdice,
      (e ->> 'udarci')::numeric::smallint as udarci
    from jsonb_array_elements(p_nivoi) e
  ) r
  group by r.nivo
  on conflict (user_id, nivo) do update
    set zvjezdice = greatest(t.zvjezdice, excluded.zvjezdice),
        udarci = least(t.udarci, excluded.udarci),
        updated_at = now()
    where excluded.zvjezdice > t.zvjezdice or excluded.udarci < t.udarci;

  return jsonb_build_object(
    'nivoi', (
      select coalesce(jsonb_agg(jsonb_build_object('nivo', n.nivo, 'zvjezdice', n.zvjezdice, 'udarci', n.udarci) order by n.nivo), '[]'::jsonb)
      from public.klikeri_napredak n
      where n.user_id = uid
    ),
    'pobjede', public._klikeri_pobjede(uid)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Značke (0047): prve dvije računa baza, podvig javlja igra. Tekst je u aplikaciji.
-- ---------------------------------------------------------------------------

insert into public.dostignuca_spisak (id, redoslijed, izvor, pragovi, manje, granica, tajna) values
  ('klikeri.pobjede',          39, 'baza', '{10,50,150}',         false, null, false),
  ('klikeri.zvjezdice',        40, 'baza', '{30,75,120}',         false, null, false),
  ('klikeri.niz',              41, 'igra', '{1}',                 false, 1,    false)
on conflict (id) do update set
  redoslijed = excluded.redoslijed, izvor = excluded.izvor, pragovi = excluded.pragovi,
  manje = excluded.manje, granica = excluded.granica, tajna = excluded.tajna;

-- Vrijednosti za prve dvije značke, bez obzira na vrijeme (igra je novija od znački).
create or replace function public._klikeri_mjere(p_uid uuid)
returns table (id text, vrijednost bigint)
language sql
stable
set search_path = ''
as $$
  select 'klikeri.pobjede', public._klikeri_pobjede(p_uid)
  union all
  select 'klikeri.zvjezdice', coalesce(sum(n.zvjezdice), 0)::bigint
  from public.klikeri_napredak n
  where n.user_id = p_uid;
$$;

-- Kao u 0052, uz _klikeri_mjere.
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
  select g.id, g.vrijednost::bigint
  from public.dostignuca_mjere_igre g
  join public.dostignuca_spisak s on s.id = g.id and s.izvor = 'igra'
  where g.user_id = p_uid;
$$;

-- ---------------------------------------------------------------------------
-- Prava
-- ---------------------------------------------------------------------------

revoke execute on function
  public._klikeri_pobjede(uuid), public._klikeri_mjere(uuid), public._dostignuca_sve_mjere(uuid, timestamptz)
from public, anon, authenticated;

revoke execute on function public.klikeri_sync(jsonb) from public, anon;
grant execute on function public.klikeri_sync(jsonb) to authenticated;
