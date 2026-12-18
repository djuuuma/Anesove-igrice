-- Anesove igrice — Slagalica (Šestoboj): odvojen lični rekord i statistika za grupu i dvoboj.
--
-- Pokreni u Supabase SQL editoru PRIJE objave klijenta koji ima modove Dvoboj/Grupa (push na
-- main): scores.game_id je strani ključ na games.id, pa bi bez reda 'sestoboj-grupa' svaki
-- rezultat grupe bio odbijen. Starim verzijama ne smeta (one i grupu čuvaju pod 'sestoboj').
-- Može se pokrenuti ponovo: pokreni je još jednom POSLIJE objave, da i rezultate grupe koje
-- su stari klijenti u međuvremenu sačuvali pod 'sestoboj' prebaci pod grupu.
--
-- Rang-lista (ukupno pobjeda, 0038) se ne mijenja: broji dvoboje i grupe iz tabela duels i
-- grupe, ne iz scores. Mijenja se samo lični rekord i statistika u Postavkama.
-- Ako se verzija povuče, red ostavi: brisanje bi obrisalo i rezultate grupe.

insert into public.games (id, name) values ('sestoboj-grupa', 'Slagalica – Grupa')
on conflict (id) do update set name = excluded.name;

-- ---------------------------------------------------------------------------
-- Stari rezultati grupe: do sada su se čuvali pod 'sestoboj' (zajedno s dvobojem).
-- ---------------------------------------------------------------------------
-- Rezultat je iz grupe ako je sačuvan do 10 minuta poslije kraja završene grupe u kojoj je
-- igrač bio do kraja (nije izašao), s tačno njegovim bodovima (klijent ga šalje čim vidi kraj,
-- obično za sekundu). Ako isti rezultat jednako dobro odgovara i završenom dvoboju istog
-- igrača, ne zna se odakle je, pa ostaje pod dvobojem. updated_at završene partije je vrijeme
-- njenog kraja (ne mijenja se poslije, vidi 0038/0044).

update public.scores s
set game_id = 'sestoboj-grupa'
where s.game_id = 'sestoboj'
  and exists (
    select 1
    from public.grupe g
    cross join lateral jsonb_array_elements(g.igraci) p
    where g.status = 'finished'
      and p ->> 'id' = s.user_id::text
      and not coalesce((p ->> 'left')::boolean, false)
      and greatest(0, (p ->> 'score')::integer) = s.score
      and s.created_at >= g.updated_at
      and s.created_at < g.updated_at + interval '10 minutes'
  )
  and not exists (
    select 1
    from public.duels d
    where d.status = 'finished'
      and s.user_id in (d.p1, d.p2)
      and greatest(0, case when s.user_id = d.p1 then d.p1_score else d.p2_score end) = s.score
      and s.created_at >= d.updated_at
      and s.created_at < d.updated_at + interval '10 minutes'
  );
