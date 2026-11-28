-- Anesove igrice — Šestoboj: Ko ne zna, ne zna i Asocijacije ulaze u partiju (zamjenjuje
-- planirani 0014_asocijacije_on.sql — obje igre se uključuju zajedno).
-- Pokreni jednom u Supabase SQL editoru, NAKON 0013_asocijacije.sql i 0015_kviz.sql, i tek KAD
-- je verzija s ekranima za kviz i Asocijacije objavljena (push na main). Stari klijenti ne znaju
-- prikazati 'kviz' ni 'asocijacije'.
--
-- Partija (redoslijed kao MINI_GAME_ORDER u names.ts): Slagalica × 2, Moj broj × 2, Parovi × 2,
-- Ko ne zna, ne zna × 1 (10 pitanja; domaćin samo odlučuje izjednačenje u milisekundi),
-- Asocijacije × 2 (svaki igrač je jednom domaćin). Ukupno 9 rundi.
-- Važi samo za nove partije; partije u toku zadržavaju svoj spisak rundi.

create or replace function public._duel_stages()
returns text[]
language sql
immutable
set search_path = ''
as $$ select array['rijec', 'rijec', 'broj', 'broj', 'parovi', 'parovi', 'kviz', 'asocijacije', 'asocijacije']::text[] $$;

revoke execute on function public._duel_stages() from public, anon, authenticated;
