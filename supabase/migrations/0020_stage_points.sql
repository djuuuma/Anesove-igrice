-- Anesove igrice — Šestoboj: bodovi po rundama (za završni ekran „Semafor“).
-- Pokreni jednom u Supabase SQL editoru, NAKON 0018_skocko.sql (ne zavisi od 0019).
-- Kompatibilno u oba smjera: stari klijenti ne čitaju novu kolonu, a novi klijent bez nje
-- pokaže samo ukupan rezultat.
--
-- duels.stage_points = {"<runda>": [bodovi p1, bodovi p2], …}, npr. {"0": [17, 7], "1": [7, 18]}.
-- Runda bez ključa = niko u njoj nije dobio ni izgubio bodove (0 : 0).
-- NULL = partija je počela prije ove migracije, pa bodovi po rundama nisu poznati.
--
-- Bodove upisuje okidač, a ne svaka igra posebno: svih šest igara mijenja p1_score/p2_score
-- na svom mjestu, pa je razlika zbira jedini izvor koji važi za sve (i za buduće igre).
-- Računa se po STAROJ rundi: kraj kviza u istom UPDATE-u dodaje bodove i prelazi na sljedeću
-- rundu (_kviz_commit). BEFORE okidač ne pravi novi UPDATE, pa Realtime šalje jednu poruku.

-- Prvo kolona bez podrazumijevane vrijednosti (postojeće partije ostaju NULL), pa tek onda default.
alter table public.duels add column stage_points jsonb;
alter table public.duels alter column stage_points set default '{}'::jsonb;

create or replace function public._duel_track_points()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  k text := old.stage::text;
begin
  new.stage_points := jsonb_set(
    new.stage_points,
    array[k],
    jsonb_build_array(
      coalesce((new.stage_points -> k ->> 0)::integer, 0) + new.p1_score - old.p1_score,
      coalesce((new.stage_points -> k ->> 1)::integer, 0) + new.p2_score - old.p2_score
    )
  );
  return new;
end;
$$;

revoke execute on function public._duel_track_points() from public, anon, authenticated;

create trigger duels_track_points
  before update on public.duels
  for each row
  when (
    new.stage_points is not null
    and (new.p1_score <> old.p1_score or new.p2_score <> old.p2_score)
  )
  execute function public._duel_track_points();
