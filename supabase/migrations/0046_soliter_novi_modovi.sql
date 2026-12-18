-- Anesove igrice — Soliter: novi modovi „Tri karte“ (Klasični, otvaranje po tri karte) i
-- „Spider 2 boje“, svaki sa svojim rezultatima, rekordom i rang-listom.
-- Pokreni jednom u Supabase SQL editoru, PRIJE prve prijavljene probe novih modova (i na preview
-- adresi) i prije objave (push na main): scores.game_id je strani ključ na games.id, pa bi bez
-- ovih redova svaki rezultat novog moda bio odbijen.
-- Postojeći rezultati (Klasični i Spider) se ne mijenjaju. Starim verzijama aplikacije ne smeta
-- (do ažuriranja u statistici samo ne znaju naziv moda). Može se pokrenuti ponovo.
-- Ako se verzija povuče, redove ostavi: brisanje bi obrisalo i rezultate tih modova.

insert into public.games (id, name) values
  ('soliter-tri', 'Soliter – Tri karte'),
  ('soliter-spider-2', 'Soliter – Spider 2 boje')
on conflict (id) do update set name = excluded.name;
