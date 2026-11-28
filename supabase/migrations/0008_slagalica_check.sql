-- Anesove igrice — Šestoboj / Slagalica: provjera riječi dok igrač slaže.
-- Pokreni jednom u Supabase SQL editoru, NAKON 0007_slagalica.sql.
--
-- Igrač vidi „✓ riječ postoji“ / „✗ nema u rječniku“ prije nego što preda riječ.
-- Ne otkriva ništa osim da li riječ postoji (ono što bi i predaja pokazala); bodove i dalje
-- računa samo _duel_resolve. Samo za prijavljene igrače.

create or replace function public.slagalica_check(p_word text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_word is not null
    and length(p_word) between 3 and 24
    and exists (select 1 from public.slagalica_words w where w.word = lower(p_word))
$$;

revoke execute on function public.slagalica_check(text) from public, anon;
grant execute on function public.slagalica_check(text) to authenticated;
