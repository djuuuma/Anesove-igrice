-- Anesove igrice — Šestoboj: Parovi ulaze u partiju.
-- Pokreni jednom u Supabase SQL editoru, NAKON 0010_parovi.sql (i 0011_duel_spin_5s.sql), i
-- tek KAD je verzija s ekranom za Parove objavljena (push na main). Stari klijenti ne znaju
-- prikazati 'parovi'.
--
-- Partija: Slagalica × 2, Moj broj × 2, Parovi × 2 (svaki igrač je jednom domaćin u svakoj igri).
-- Važi samo za nove partije; partije u toku zadržavaju svoj spisak rundi.

create or replace function public._duel_stages()
returns text[]
language sql
immutable
set search_path = ''
as $$ select array['rijec', 'rijec', 'broj', 'broj', 'parovi', 'parovi']::text[] $$;

revoke execute on function public._duel_stages() from public, anon, authenticated;
