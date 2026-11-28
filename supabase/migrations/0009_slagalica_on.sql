-- Anesove igrice — Šestoboj: Slagalica ulazi u partiju.
-- Pokreni jednom u Supabase SQL editoru, NAKON 0008_slagalica_check.sql, i tek KAD je verzija
-- s ekranom za Slagalicu objavljena (push na main). Stari klijenti ne znaju prikazati 'rijec'.
--
-- Partija: Slagalica × 2, pa Moj broj × 2 (svaki igrač je jednom domaćin u svakoj igri).
-- Važi samo za nove partije; partije u toku zadržavaju svoj spisak rundi.

create or replace function public._duel_stages()
returns text[]
language sql
immutable
set search_path = ''
as $$ select array['rijec', 'rijec', 'broj', 'broj']::text[] $$;

revoke execute on function public._duel_stages() from public, anon, authenticated;
