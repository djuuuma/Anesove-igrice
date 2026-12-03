-- Anesove igrice — Šestoboj, Skočko: duže vrijeme.
--   * igrač na potezu: 90 s za svih 6 pokušaja (ranije 60 s)
--   * protivnikov 7. pokušaj: 25 s (ranije 15 s), najava i dalje 3 s
--
-- Pokreni jednom u Supabase SQL editoru, PRIJE objave verzije koja je uključuje (push na main).
-- Mora se poklapati s HOST_PLAY_MS i OPPONENT_PLAY_MS u src/games/sestoboj/logic/skocko.ts.
-- Važi za runde koje počnu nakon pokretanja; može se pokrenuti ponovo.
-- _duel_play_seconds je prepisana iz 0018_skocko.sql, promijenjena je samo grana 'sifra'.

create or replace function public._skocko_extra_seconds()
returns integer
language sql
immutable
set search_path = ''
as $$ select 25 $$;

create or replace function public._duel_play_seconds(p_type text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_type
    when 'rijec' then 60
    when 'broj' then 90
    when 'sifra' then 90
    when 'parovi' then public._parovi_move_seconds()
    when 'asocijacije' then public._asoc_turn_seconds()
    when 'kviz' then 0
    else 90 end
$$;

-- create or replace čuva prava, ali ih ponovimo da migracija stoji sama za sebe.
revoke execute on function
  public._skocko_extra_seconds(), public._duel_play_seconds(text)
from public, anon, authenticated;
