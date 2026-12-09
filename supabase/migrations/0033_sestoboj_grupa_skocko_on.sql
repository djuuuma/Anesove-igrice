-- Anesove igrice — Šestoboj: Skocko ulazi u grupnu igru (uz kviz iz 0031).
-- Pokreni NAKON 0032_sestoboj_grupa_skocko.sql i tek KAD je na main objavljen klijent koji zna
-- prikazati grupni Skocko (stariji klijenti bi zapeli na toj rundi). Zamjenjuje 0031 (isti spisak
-- + sifra), pa redoslijed 0031 → 0033 ili samo 0033 daje isto. Partije koje su već počele
-- zadržavaju svoj spisak rundi. Može se pokrenuti ponovo.
-- Redoslijed kao u planu: rijec, rijec, broj, broj, sifra, (parovi — faza 6), kviz.

create or replace function public._grupa_stages(p_n integer)
returns text[]
language sql
immutable
set search_path = ''
as $$ select array['rijec', 'rijec', 'broj', 'broj', 'sifra', 'kviz']::text[] $$;

revoke execute on function public._grupa_stages(integer) from public, anon, authenticated;
