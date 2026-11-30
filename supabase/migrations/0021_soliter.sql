-- Anesove igrice — nova igra Soliter (rezultati, rekord i rang-lista).
-- Pokreni jednom u Supabase SQL editoru, PRIJE objave verzije sa Soliterom (push na main):
-- scores.game_id je strani ključ na games.id, pa bi bez ovog reda svaki rezultat bio odbijen.
-- Starim verzijama aplikacije ne smeta.

insert into public.games (id, name) values ('soliter', 'Soliter')
on conflict (id) do update set name = excluded.name;
