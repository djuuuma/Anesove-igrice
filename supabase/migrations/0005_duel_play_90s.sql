-- Anesove igrice — Šestoboj: runda "Moj broj" traje 90 s (umjesto 60 s).
-- Pokreni jednom u Supabase SQL editoru, NAKON 0004_duel_host_generate.sql.
-- Klijent (PLAY_MS u src/games/sestoboj/view/SestobojApp.ts) mora imati isto trajanje.

create or replace function public._duel_play_seconds(p_type text)
returns integer
language sql
immutable
set search_path = ''
as $$ select case p_type when 'broj' then 90 else 90 end $$;
