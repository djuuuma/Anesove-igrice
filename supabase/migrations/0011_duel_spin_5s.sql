-- Duža vrtnja (slot mašina) između „Generiši“ i igranja: 3 s → 5 s.
-- Klijent (0.13.5+) vrijeme zaustavljanja pločica računa iz updated_at → play_from, pa radi
-- i sa starom (3 s) i s novom vrijednošću. Pokreni ručno (SQL editor).
create or replace function public._duel_spin_seconds()
returns integer
language sql
immutable
set search_path = ''
as $$ select 5 $$;
