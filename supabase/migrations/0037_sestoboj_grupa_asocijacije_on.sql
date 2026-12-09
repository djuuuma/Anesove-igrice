-- Anesove igrice — Šestoboj: Asocijacije ulaze u grupnu igru → puna partija.
-- Pokreni NAKON 0036_sestoboj_grupa_asocijacije.sql i tek KAD je na main objavljen klijent koji
-- zna prikazati grupne Asocijacije (stariji klijenti bi zapeli na toj rundi). Zamjenjuje 0035
-- (isti spisak + asocijacije × N), pa redoslijed 0033 → 0035 → 0037 ili samo 0037 daje isto.
-- Partije koje su već počele zadržavaju svoj spisak rundi. Može se pokrenuti ponovo.
-- Redoslijed kao u planu: rijec, rijec, broj, broj, sifra, parovi, kviz + asocijacije × N
-- (domaćin i-te runde Asocijacija je igrač na mjestu i).

create or replace function public._grupa_stages(p_n integer)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array['rijec', 'rijec', 'broj', 'broj', 'sifra', 'parovi', 'kviz']::text[]
         || array_fill('asocijacije'::text, array[greatest(p_n, 0)])
$$;

revoke execute on function public._grupa_stages(integer) from public, anon, authenticated;
