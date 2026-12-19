-- Anesove igrice — objava znački (plan: docs/plan-dostignuca.md §9, §12).
--
-- Uključuje značke za sve igrače: od ovog trenutka (pocetak = now()) se broje partije, pobjede i
-- vrijednosti koje javljaju igre. Napredak Block Escapea i Čuvara čaršije se broji cijeli (O13).
-- Pokreće se jednom, uz objavu aplikacije s uključenim prekidačem (DOSTIGNUCA_UKLJUCENA, 0.50.0).
-- Ponovno pokretanje ne mijenja već upisan početak.

update public.dostignuca_postavke set pocetak = now() where pocetak is null;
