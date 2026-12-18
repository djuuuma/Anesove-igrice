-- Anesove igrice — admin u Postavkama: sakrivanje naloga s rang-lista i nova lozinka za igrača.
--
-- Pokreni jednom u Supabase SQL editoru, NAKON 0038_skriveni_nalozi.sql i PRIJE objave verzije
-- koja je uključuje (push na main). Starim verzijama ne smeta: samo se dodaju tabela i funkcije.
-- Može se pokrenuti ponovo (create … if not exists / or replace; „anes“ se ponovo doda u admine).
--
-- 1) Tabela admini(user_id): ko je admin. RLS uključen, bez politika i prava za klijenta: tabelu
--    čitaju samo funkcije ispod i Edge Function admin-lozinka (service_role).
--    Na početku je admin samo nalog „anes“ (ime bez obzira na velika i mala slova).
-- 2) admin_je_li(): da li je prijavljeni igrač admin (aplikacija tada pokaže admin ekran).
-- 3) admin_igraci(): svi igrači s oznakom da li su skriveni i da li su admini (samo za admina).
-- 4) admin_sakrij(p_user_id, p_skriven): sakrij nalog s rang-lista ili ga vrati (samo za admina);
--    isto kao ručni SQL iz README → „Skriveni nalozi“.
-- Lozinku mijenja Edge Function `admin-lozinka` (supabase/functions/admin-lozinka), jer za to
-- treba service_role ključ, a on nikad ne ide u aplikaciju. Funkcija provjeri da je pozivalac
-- u tabeli admini.
--
-- Dodaj admina:
--   insert into public.admini (user_id)
--   select id from public.profiles where lower(username) = 'ime' on conflict do nothing;

create table if not exists public.admini (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admini enable row level security;
-- Nema politika ni prava: klijent ne vidi ko je admin.
revoke all on public.admini from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Provjera (privatno): greška ako prijavljeni igrač nije admin.
-- ---------------------------------------------------------------------------

create or replace function public._admin_provjeri()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not exists (select 1 from public.admini a where a.user_id = (select auth.uid())) then
    raise exception 'not_admin' using errcode = '42501';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Funkcije za aplikaciju
-- ---------------------------------------------------------------------------

create or replace function public.admin_je_li()
returns boolean
language sql
stable
security definer -- čita tabelu admini, vraća samo da/ne za prijavljenog
set search_path = ''
as $$
  select exists (select 1 from public.admini a where a.user_id = (select auth.uid()));
$$;

create or replace function public.admin_igraci()
returns table (
  user_id uuid,
  username text,
  skriven boolean,
  admin boolean,
  created_at timestamptz
)
language plpgsql
stable
security definer -- samo admin: svi igrači i ko je skriven
set search_path = ''
as $$
begin
  perform public._admin_provjeri();
  return query
    select
      p.id,
      p.username,
      exists (select 1 from public.skriveni_nalozi h where h.user_id = p.id),
      exists (select 1 from public.admini a where a.user_id = p.id),
      p.created_at
    from public.profiles p
    order by lower(p.username);
end;
$$;

create or replace function public.admin_sakrij(p_user_id uuid, p_skriven boolean)
returns boolean
language plpgsql
volatile
security definer -- samo admin: upis u skriveni_nalozi
set search_path = ''
as $$
begin
  perform public._admin_provjeri();
  if p_user_id is null or p_skriven is null
     or not exists (select 1 from public.profiles p where p.id = p_user_id) then
    raise exception 'unknown_user' using errcode = '22023';
  end if;
  if p_skriven then
    insert into public.skriveni_nalozi (user_id) values (p_user_id) on conflict do nothing;
  else
    delete from public.skriveni_nalozi h where h.user_id = p_user_id;
  end if;
  return p_skriven;
end;
$$;

-- ---------------------------------------------------------------------------
-- Prava
-- ---------------------------------------------------------------------------

revoke execute on function public._admin_provjeri() from public, anon, authenticated;

revoke execute on function
  public.admin_je_li(), public.admin_igraci(), public.admin_sakrij(uuid, boolean)
from public, anon;
grant execute on function
  public.admin_je_li(), public.admin_igraci(), public.admin_sakrij(uuid, boolean)
to authenticated;

-- ---------------------------------------------------------------------------
-- Prvi admin: Anes
-- ---------------------------------------------------------------------------

insert into public.admini (user_id)
select p.id from public.profiles p where lower(p.username) = 'anes'
on conflict do nothing;
