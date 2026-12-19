-- Anesove igrice — nova igra Ludi spust: rezultati i rang-lista.
--
-- Rezultat igrača je zbir najboljih bodova svih nivoa (računa ga telefon); igra ga šalje poslije
-- svakog završenog nivoa, pa radi obična rang-lista (najbolji rezultat) bez nove funkcije.
-- Pokreni jednom u Supabase SQL editoru PRIJE prve prijavljene probe igre i prije objave
-- (push na main): scores.game_id je strani ključ na games.id, pa bi bez ovog reda svaki rezultat
-- bio odbijen (igra radi, ali prikaže „Rezultat nije sačuvan.“).
-- Starim verzijama aplikacije ne smeta. Može se pokrenuti ponovo.

insert into public.games (id, name) values ('ludi-spust', 'Ludi spust')
on conflict (id) do update set name = excluded.name;
