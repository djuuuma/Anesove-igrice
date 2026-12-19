-- Anesove igrice — dnevni izazov (plan: docs/plan-dnevni-izazov.md §5–§7).
--
-- Pokreni jednom u Supabase SQL editoru, PRIJE objave verzije koja ga uključuje (push na main).
-- Starim verzijama aplikacije ne smeta: samo nova tabela i nove funkcije. Može se pokrenuti
-- ponovo (if not exists, create or replace, drop policy if exists).
--
-- Svaki dan svi igrači dobiju istu podjelu (seed iz datuma, računa ga aplikacija). Dan je datum
-- po sarajevskom vremenu i mijenja se u ponoć.
--
-- 1) dnevni_rezultati: jedan rezultat po igraču, igri i danu (prvi završeni pokušaj). Ne ulazi
--    u scores, pa obični rekordi, rang-liste, statistika i značke ostaju kakvi jesu.
-- 2) upisi_dnevni_rezultat(p_igra, p_dan, p_score, p_duration_ms) → true = upisan,
--    false = za taj dan već postoji. Prima samo danas i juče (partija preko ponoći, slab
--    internet); drugi dan → greška pogresan_dan.
-- 3) get_dnevna_rang_lista(p_igra, p_dan, p_limit): lista jednog dana (null = danas): više
--    bodova, pa kraće vrijeme, pa ko je prije završio. Bez skrivenih naloga, samo za prijavljene.
--
-- Nova igra u izazovu = nova migracija koja proširi check kolone igra.

-- ---------------------------------------------------------------------------
-- Tabela
-- ---------------------------------------------------------------------------

create table if not exists public.dnevni_rezultati (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  igra        text not null references public.games (id)
              check (igra in ('soliter', 'soliter-spider', 'slozi')),
  dan         date not null,
  score       integer not null check (score between 0 and 10000000),
  duration_ms integer not null check (duration_ms between 0 and 86400000),
  created_at  timestamptz not null default now(),
  primary key (user_id, igra, dan)
);
create index if not exists dnevni_rezultati_igra_dan_idx
  on public.dnevni_rezultati (igra, dan, score desc, duration_ms);

alter table public.dnevni_rezultati enable row level security;
revoke all on public.dnevni_rezultati from anon, authenticated;
grant select on public.dnevni_rezultati to authenticated;
-- Igrač direktno čita samo svoje redove (traka na početnom ekranu); upis ide samo kroz funkciju.
drop policy if exists "dnevni: svoji redovi" on public.dnevni_rezultati;
create policy "dnevni: svoji redovi" on public.dnevni_rezultati
  for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Upis rezultata
-- ---------------------------------------------------------------------------

create or replace function public.upisi_dnevni_rezultat(
  p_igra text, p_dan date, p_score integer, p_duration_ms integer
) returns boolean
language plpgsql
security definer -- namjerno: tabela nema insert za klijenta
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  danas date := (now() at time zone 'Europe/Sarajevo')::date;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if p_igra is null or p_igra not in ('soliter', 'soliter-spider', 'slozi') then
    raise exception 'pogresna_igra' using errcode = '22023';
  end if;
  if p_dan is null or p_dan not between danas - 1 and danas then
    raise exception 'pogresan_dan' using errcode = '22023';
  end if;
  if p_score is null or p_score not between 0 and 10000000
     or p_duration_ms is null or p_duration_ms not between 0 and 86400000 then
    raise exception 'invalid_result' using errcode = '22023';
  end if;
  insert into public.dnevni_rezultati (user_id, igra, dan, score, duration_ms)
  values (uid, p_igra, p_dan, p_score, p_duration_ms)
  on conflict (user_id, igra, dan) do nothing;
  return found;
end;
$$;

-- ---------------------------------------------------------------------------
-- Dnevna rang-lista
-- ---------------------------------------------------------------------------

create or replace function public.get_dnevna_rang_lista(
  p_igra text, p_dan date default null, p_limit integer default 50
) returns table (
  rank bigint, user_id uuid, username text, score integer, duration_ms integer, achieved_at timestamptz
)
language sql
stable
security definer -- namjerno: čita rezultate svih igrača za jedan dan
set search_path = ''
as $$
  select
    rank() over (order by r.score desc, r.duration_ms asc)::bigint,
    r.user_id, p.username, r.score, r.duration_ms, r.created_at
  from public.dnevni_rezultati r
  join public.profiles p on p.id = r.user_id
  where r.igra = p_igra
    and r.dan = coalesce(p_dan, (now() at time zone 'Europe/Sarajevo')::date)
    and not exists (select 1 from public.skriveni_nalozi h where h.user_id = r.user_id)
    and (select auth.uid()) is not null
  order by r.score desc, r.duration_ms asc, r.created_at asc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

-- ---------------------------------------------------------------------------
-- Prava
-- ---------------------------------------------------------------------------

revoke execute on function
  public.upisi_dnevni_rezultat(text, date, integer, integer),
  public.get_dnevna_rang_lista(text, date, integer)
from public, anon;
grant execute on function
  public.upisi_dnevni_rezultat(text, date, integer, integer),
  public.get_dnevna_rang_lista(text, date, integer)
to authenticated;
