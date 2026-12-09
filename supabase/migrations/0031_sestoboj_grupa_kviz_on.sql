-- Anesove igrice — Šestoboj: Ko ne zna, ne zna ulazi u grupnu igru.
-- Pokreni NAKON 0030_sestoboj_grupa_kviz.sql i tek KAD je na main objavljen klijent koji zna
-- prikazati grupni kviz (stariji klijenti bi zapeli na toj rundi). Partije koje su već počele
-- zadržavaju svoj spisak rundi. Može se pokrenuti ponovo.

create or replace function public._grupa_stages(p_n integer)
returns text[]
language sql
immutable
set search_path = ''
as $$ select array['rijec', 'rijec', 'broj', 'broj', 'kviz']::text[] $$;

revoke execute on function public._grupa_stages(integer) from public, anon, authenticated;
