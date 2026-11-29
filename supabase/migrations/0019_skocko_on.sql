-- Anesove igrice — Šestoboj: Skocko ulazi u partiju.
-- Pokreni jednom u Supabase SQL editoru, NAKON 0018_skocko.sql, i tek
-- KAD je verzija s ekranom za Skocko objavljena (push na main). Stari klijenti ne znaju
-- prikazati 'sifra'.
--
-- Partija (11 rundi): Slagalica × 2, Moj broj × 2, Skocko × 2, Parovi × 2, Ko ne zna × 1,
-- Asocijacije × 2 — spisak iz 0016 plus Skocko (domaćin pogađa, protivnik ima 7. pokušaj).
-- Važi samo za nove partije; partije u toku zadržavaju svoj spisak rundi.

create or replace function public._duel_stages()
returns text[]
language sql
immutable
set search_path = ''
as $$ select array['rijec', 'rijec', 'broj', 'broj', 'sifra', 'sifra', 'parovi', 'parovi', 'kviz', 'asocijacije', 'asocijacije']::text[] $$;

revoke execute on function public._duel_stages() from public, anon, authenticated;
