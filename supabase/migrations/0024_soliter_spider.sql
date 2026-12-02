-- Anesove igrice — Soliter: mod Spider (rezultati, rekord i posebna rang-lista).
-- Pokreni jednom u Supabase SQL editoru, PRIJE prve prijavljene probe Spidera (i na preview adresi)
-- i prije objave (push na main): scores.game_id je strani ključ na games.id, pa bi bez ovog reda
-- svaki Spider rezultat bio odbijen.
-- Postojeći rezultati ('soliter' = mod Klasični) se ne mijenjaju. Starim verzijama ne smeta.
-- Ako se verzija povuče, red ostavi: brisanje bi obrisalo i Spider rezultate.

insert into public.games (id, name) values ('soliter-spider', 'Soliter – Spider')
on conflict (id) do update set name = excluded.name;
