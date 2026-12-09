-- Anesove igrice — Šestoboj: Parovi ulaze u grupnu igru (uz Skocko i kviz iz 0033).
-- Pokreni NAKON 0034_sestoboj_grupa_parovi.sql i tek KAD je na main objavljen klijent koji zna
-- prikazati grupne Parove (stariji klijenti bi zapeli na toj rundi). Zamjenjuje 0033 (isti spisak
-- + parovi), pa redoslijed 0033 → 0035 ili samo 0035 daje isto. Partije koje su već počele
-- zadržavaju svoj spisak rundi. Može se pokrenuti ponovo.
-- Redoslijed kao u planu: rijec, rijec, broj, broj, sifra, parovi, kviz (+ asocijacije — faza 7).

create or replace function public._grupa_stages(p_n integer)
returns text[]
language sql
immutable
set search_path = ''
as $$ select array['rijec', 'rijec', 'broj', 'broj', 'sifra', 'parovi', 'kviz']::text[] $$;

revoke execute on function public._grupa_stages(integer) from public, anon, authenticated;
