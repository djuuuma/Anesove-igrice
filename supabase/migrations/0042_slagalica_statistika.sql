-- Anesove igrice — statistika u Postavkama: pobjede, porazi i neriješeno u Slagalici.
--
-- Pokreni jednom u Supabase SQL editoru, NAKON 0038_skriveni_nalozi.sql i PRIJE objave verzije
-- koja je uključuje (push na main). Starim verzijama ne smeta: samo se dodaje nova funkcija.
-- Može se pokrenuti ponovo (create or replace).
--
-- get_my_duel_record() → jedan red (wins, losses, draws) za prijavljenog igrača, iz dvoboja i
-- grupa. Pravila, ista kao za rang-listu (_sestoboj_pobjede, 0025/0029/0038):
--  * Broje se samo završene partije (status 'finished'); otkazane, nedovršene i one koje još
--    čekaju se ne broje.
--  * Partija u kojoj je igrao skriveni nalog (skriveni_nalozi) se ne broji nikome — ni pobjeda,
--    ni poraz, ni neriješeno (i skriveni igrač ima sve nule).
--  * Pobjede = tačno broj iz _sestoboj_pobjede() (isto što pokazuju kartica i rang-lista).
--  * Dvoboj:
--      - poraz: protivnik je pobijedio na bodove, ILI sam ja predao (forfeit_by = ja);
--      - neriješeno: kraj bez pobjednika i bez predaje (jednako bodova);
--      - protivnik je predao: ne broji se (ni pobjeda, kao na rang-listi, ni poraz).
--  * Grupa:
--      - izašao sam iz partije (oznaka left): poraz, kako god partija završila;
--      - partija prekinuta jer je ostalo manje od 2 aktivna igrača (ended_early), a ja nisam
--        izašao: ne broji se;
--      - pobijedio je neko drugi: poraz;
--      - bez pobjednika (izjednačenje za prvo mjesto): neriješeno ako sam među najboljima od
--        aktivnih igrača, inače poraz.

create or replace function public.get_my_duel_record()
returns table (wins bigint, losses bigint, draws bigint)
language sql
stable
security definer -- igrač inače vidi samo svoje partije i ne zna ko je skriven; vraća samo zbir
set search_path = ''
as $$
  with me as (
    select (select auth.uid()) as id
  ),
  ishodi as (
    -- dvoboji
    select case
      when d.forfeit_by = me.id then 'poraz'
      when d.forfeit_by is not null then null
      when d.winner = me.id then 'pobjeda'
      when d.winner is not null then 'poraz'
      else 'nerijeseno'
    end as ishod
    from public.duels d
    cross join me
    where me.id is not null
      and d.status = 'finished'
      and me.id in (d.p1, d.p2)
      and not exists (select 1 from public.skriveni_nalozi h where h.user_id in (d.p1, d.p2))
    union all
    -- grupe
    select case
      when ja.e is null then null
      when coalesce((ja.e ->> 'left')::boolean, false) then 'poraz'
      when g.ended_early then null
      when g.winner = me.id then 'pobjeda'
      when g.winner is not null then 'poraz'
      when coalesce((ja.e ->> 'score')::integer, 0) >= (
        select max((x ->> 'score')::integer)
        from jsonb_array_elements(g.igraci) x
        where not coalesce((x ->> 'left')::boolean, false)
      ) then 'nerijeseno'
      else 'poraz'
    end
    from public.grupe g
    cross join me
    left join lateral (
      select e from jsonb_array_elements(g.igraci) e where e ->> 'id' = me.id::text limit 1
    ) ja on true
    where me.id is not null
      and g.status = 'finished'
      and me.id = any (g.clanovi)
      and not exists (select 1 from public.skriveni_nalozi h where h.user_id = any (g.clanovi))
  )
  select
    (select count(*) from public._sestoboj_pobjede() s cross join me where s.user_id = me.id),
    count(*) filter (where ishod = 'poraz'),
    count(*) filter (where ishod = 'nerijeseno')
  from ishodi;
$$;

revoke execute on function public.get_my_duel_record() from public, anon;
grant execute on function public.get_my_duel_record() to authenticated;
