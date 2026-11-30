-- Anesove igrice — Block Blast (slug 'slozi'): svi bodovi ×5 od verzije 0.23.0.
-- Postojeći rezultati se množe istim faktorom, da rang-lista i rekordi ostanu pošteni.
--
-- Pokreni TAČNO JEDNOM u Supabase SQL editoru, odmah nakon objave verzije 0.23.0 (push na main).
-- Drugo pokretanje bi bodove pomnožilo ponovo, zato se pamti oznaka u komentaru tabele
-- i blok se tada preskače.
-- personal_bests je pogled nad scores, pa se ažurira sam.

do $$
begin
  if coalesce(obj_description('public.scores'::regclass, 'pg_class'), '') like '%slozi_x5%' then
    raise notice 'slozi bodovi su već pomnoženi — preskačem';
    return;
  end if;

  update public.scores
  set score = least(score * 5, 10000000)
  where game_id = 'slozi';

  comment on table public.scores is 'slozi_x5: bodovi za slozi pomnoženi sa 5 (v0.23.0)';
end
$$;
