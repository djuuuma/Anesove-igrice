-- Anesove igrice — Slagalica (Šestoboj): „Revanš“ na kraju partije (dvoboj i grupa).
--
-- Pokreni jednom u Supabase SQL editoru. Može se pokrenuti ponovo. Redoslijed prema objavi
-- klijenta nije bitan:
--  * stari klijenti nove kolone ne čitaju i nove funkcije ne zovu — soba za revanš je za njih
--    obična soba s kodom;
--  * novi klijent pokazuje dugme „Revanš“ tek kad red partije ima kolonu revans_id (baza bez ove
--    migracije → kraj partije izgleda kao i prije).
--
-- Kako radi:
--  1) Prvi igrač koji na kraju partije pritisne „Revanš“ (duel_revans / grupa_revans) napravi
--     novu sobu koja čeka (kao duel_create / grupa_create) i upiše je u STARI, završeni red:
--     revans_id = nova soba, revans_by = ko je traži. To je jedan UPDATE starog reda, pa ga
--     ostali igrači, koji još slušaju taj red preko Realtime-a, odmah vide („ana traži revanš!“).
--  2) Ostali igrači stare partije istim RPC-om uđu u tu sobu jednim dodirom (dodir = spreman):
--     dvoboj prelazi u fazu ready (osnivač još pritisne „Spreman sam“), u grupi osnivač pokrene
--     partiju kad su svi tu. Kroz revanš mogu ući samo igrači stare partije (_duel_lock_mine /
--     _grupa_lock_mine). Soba je inače obična: osnivač može poslati i kod.
--  3) Ako soba za revanš više ne čeka (otkazana, istekla, u nju je ušao neko drugi), sljedeći
--     „Revanš“ napravi novu i prepiše revans_id / revans_by.
--
-- updated_at starog reda se NE mijenja: to je vrijeme pobjede (_sestoboj_pobjede, 0038) i
-- redoslijed na rang-listi. Klijent prihvata poruku s istim updated_at (isNewerOrSame).
-- Pobjede, skriveni nalozi (0038) i bodovi se ne mijenjaju: revanš je nova, obična partija.

-- ---------------------------------------------------------------------------
-- Kolone
-- ---------------------------------------------------------------------------

alter table public.duels
  add column if not exists revans_id uuid references public.duels (id) on delete set null;
alter table public.duels add column if not exists revans_by uuid;
alter table public.grupe
  add column if not exists revans_id uuid references public.grupe (id) on delete set null;
alter table public.grupe add column if not exists revans_by uuid;

-- ---------------------------------------------------------------------------
-- Dvoboj
-- ---------------------------------------------------------------------------

-- Revanš završenog dvoboja p_id: uđi u protivnikovu sobu za revanš ako čeka, inače napravi
-- svoju. Vraća {duel, now} sobe za revanš.
create or replace function public.duel_revans(p_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  uname text;
  d public.duels;
  r public.duels;
  opp uuid;
  new_id uuid;
begin
  d := public._duel_lock_mine(p_id);
  if d.status <> 'finished' or d.p2 is null then
    raise exception 'revans_closed' using errcode = 'P0001';
  end if;
  select username into uname from public.profiles where id = uid;
  if uname is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  opp := case when uid = d.p1 then d.p2 else d.p1 end;

  if d.revans_id is not null then
    select * into r from public.duels where id = d.revans_id for update;
    if found then
      -- Već sam u revanšu (moja soba koja čeka ili partija u toku): samo je vrati.
      if (r.status = 'waiting' and r.p1 = uid) or (r.status = 'playing' and uid in (r.p1, r.p2)) then
        return public._duel_out(r.id);
      end if;
      -- Protivnikova soba čeka → uđi (kao duel_join); moj dodir znači i „spreman“.
      if r.status = 'waiting' and r.p1 = opp and r.created_at > now() - interval '2 hours' then
        perform public._grupa_leave_waiting(uid, null);
        update public.duels set
          p2 = uid, p2_name = uname, status = 'playing', stage = 0, phase = 'ready',
          stage_data = null, stage_result = null, deadline = null,
          p1_ready = false, p2_ready = true, updated_at = now()
        where id = r.id;
        return public._duel_out(r.id);
      end if;
    end if;
  end if;

  -- Nova soba za revanš (kao duel_create; moje druge sobe koje čekaju se otkazuju / napuštaju).
  perform public._grupa_leave_waiting(uid, null);
  perform pg_advisory_xact_lock(hashtext('sestoboj_code'));
  insert into public.duels (code, p1, p1_name, stages)
  values (public._sestoboj_new_code(), uid, uname, public._duel_stages())
  returning id into new_id;
  update public.duels set revans_id = new_id, revans_by = uid where id = p_id;
  return public._duel_out(new_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Grupa
-- ---------------------------------------------------------------------------

-- Revanš završene grupne partije p_id: uđi u sobu za revanš ako čeka (dodir = spreman), inače
-- napravi novu (ja sam osnivač). Vraća {grupa, now} sobe za revanš.
create or replace function public.grupa_revans(p_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  uname text;
  g public.grupe;
  r public.grupe;
  n integer;
  new_id uuid;
begin
  g := public._grupa_lock_mine(p_id);
  if g.status <> 'finished' then
    raise exception 'revans_closed' using errcode = 'P0001';
  end if;
  select username into uname from public.profiles where id = uid;
  if uname is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;

  if g.revans_id is not null then
    select * into r from public.grupe where id = g.revans_id for update;
    if found then
      -- Već sam u revanšu: samo ga vrati.
      if r.status in ('waiting', 'playing') and r.clanovi @> array[uid] then
        return public._grupa_out(r.id);
      end if;
      -- Soba za revanš čeka → uđi (kao grupa_join), odmah spreman.
      if r.status = 'waiting' and r.created_at > now() - public._grupa_lobby_interval() then
        n := jsonb_array_length(r.igraci);
        if n >= public._grupa_max_players() then
          raise exception 'grupa_full' using errcode = 'P0001';
        end if;
        perform public._grupa_leave_waiting(uid, r.id);
        update public.grupe set
          clanovi = clanovi || uid,
          igraci = igraci || jsonb_build_array(public._grupa_player(uid, uname, n, true)),
          updated_at = now()
        where id = r.id;
        return public._grupa_out(r.id);
      end if;
    end if;
  end if;

  -- Nova soba za revanš (kao grupa_create).
  perform public._grupa_leave_waiting(uid, null);
  update public.grupe set status = 'cancelled', updated_at = now()
  where status = 'waiting' and created_at < now() - public._grupa_lobby_interval();
  perform pg_advisory_xact_lock(hashtext('sestoboj_code'));
  insert into public.grupe (code, owner, clanovi, igraci)
  values (public._sestoboj_new_code(), uid, array[uid],
          jsonb_build_array(public._grupa_player(uid, uname, 0, true)))
  returning id into new_id;
  update public.grupe set revans_id = new_id, revans_by = uid where id = p_id;
  return public._grupa_out(new_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Prava: RPC samo za prijavljene (kolone mijenjaju samo funkcije, klijent nema UPDATE).
-- ---------------------------------------------------------------------------

revoke execute on function public.duel_revans(uuid), public.grupa_revans(uuid) from public, anon;
grant execute on function public.duel_revans(uuid), public.grupa_revans(uuid) to authenticated;
