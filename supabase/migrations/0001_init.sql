-- Anesove igrice — početna šema (korisnici, igre, rezultati, rang-lista).
-- Pokreni jednom u Supabase SQL editoru (ili `supabase db push`).

-- ---------------------------------------------------------------------------
-- Tabele
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  created_at timestamptz not null default now()
);

-- Korisničko ime je jedinstveno bez obzira na velika/mala slova.
create unique index profiles_username_lower_key on public.profiles (lower(username));

create table public.games (
  id text primary key check (id ~ '^[a-z0-9-]{1,40}$'), -- = slug igre u launcheru
  name text not null
);

insert into public.games (id, name) values ('slozi', 'Složi!')
on conflict (id) do update set name = excluded.name;

create table public.scores (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  game_id text not null references public.games (id) on delete cascade,
  score integer not null check (score >= 0 and score <= 10000000),
  duration_ms integer not null check (duration_ms >= 0 and duration_ms <= 86400000), -- max 24 h
  created_at timestamptz not null default now()
);

create index scores_game_score_idx on public.scores (game_id, score desc, created_at);
create index scores_user_game_score_idx on public.scores (user_id, game_id, score desc);
create index scores_user_created_idx on public.scores (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Profil se pravi automatski kad se korisnik registruje
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  uname text := coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1));
begin
  if uname is null or uname !~ '^[A-Za-z0-9_]{3,20}$' then
    raise exception 'invalid_username' using errcode = '22023';
  end if;
  -- Aplikacija pravi email kao <korisnicko_ime malim slovima>@<domena>.
  -- Ovo sprječava "zauzimanje" tuđeg imena preko API-ja s drugačijim emailom.
  if lower(uname) <> lower(split_part(coalesce(new.email, ''), '@', 1)) then
    raise exception 'username_email_mismatch' using errcode = '22023';
  end if;

  insert into public.profiles (id, username) values (new.id, uname);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Osnovna zaštita pri upisu rezultata (rate limit, server postavlja user_id/vrijeme)
-- ---------------------------------------------------------------------------

create or replace function public.scores_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  recent integer;
begin
  -- Korisnik ne može podmetnuti tuđi user_id ni lažno vrijeme.
  if auth.uid() is not null then
    new.user_id := auth.uid();
  end if;
  new.created_at := now();

  -- Serijalizuj upise istog korisnika da se limit ne zaobiđe paralelnim zahtjevima.
  perform pg_advisory_xact_lock(hashtext(new.user_id::text));

  select count(*) into recent
  from public.scores
  where user_id = new.user_id
    and created_at > now() - interval '1 minute';

  if recent >= 10 then
    raise exception 'rate_limited: previše rezultata u minuti' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

create trigger scores_before_insert
  before insert on public.scores
  for each row execute function public.scores_before_insert();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.games enable row level security;
alter table public.scores enable row level security;

-- Prijavljeni korisnici vide sva korisnička imena (za rang-listu).
create policy profiles_select_authenticated on public.profiles
  for select to authenticated using (true);

create policy games_select_all on public.games
  for select to anon, authenticated using (true);

-- Pojedinačne partije vidi samo vlasnik; rang-lista ide preko get_leaderboard().
create policy scores_select_own on public.scores
  for select to authenticated using (user_id = (select auth.uid()));

create policy scores_insert_own on public.scores
  for insert to authenticated with check (user_id = (select auth.uid()));

-- Nema update/delete politika => izmjena i brisanje rezultata nisu dozvoljeni.

-- Supabase po defaultu daje sva prava anon/authenticated ulogama; suzi ih.
revoke all on public.profiles, public.games, public.scores from anon, authenticated;
grant select on public.profiles to authenticated;
grant select on public.games to anon, authenticated;
grant select on public.scores to authenticated;
grant insert (game_id, score, duration_ms) on public.scores to authenticated;

-- ---------------------------------------------------------------------------
-- Lični rekord: view koji poštuje RLS (security_invoker) => vidiš samo svoje.
-- ---------------------------------------------------------------------------

create view public.personal_bests
with (security_invoker = true)
as
select
  s.user_id,
  s.game_id,
  max(s.score) as best_score,
  count(*) as games_played,
  max(s.created_at) as last_played_at
from public.scores s
group by s.user_id, s.game_id;

revoke all on public.personal_bests from anon, authenticated;
grant select on public.personal_bests to authenticated;

-- ---------------------------------------------------------------------------
-- Rang-lista: SECURITY DEFINER funkcija (namjerno) — čita sve rezultate, ali
-- vraća samo najbolji rezultat po korisniku, i samo prijavljenim korisnicima.
-- ---------------------------------------------------------------------------

create or replace function public.get_leaderboard(p_game_id text, p_limit integer default 50)
returns table (
  rank bigint,
  user_id uuid,
  username text,
  best_score integer,
  achieved_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  with best as (
    select distinct on (s.user_id) s.user_id, s.score, s.created_at
    from public.scores s
    where s.game_id = p_game_id
    order by s.user_id, s.score desc, s.created_at asc
  )
  select
    rank() over (order by b.score desc)::bigint,
    b.user_id,
    p.username,
    b.score,
    b.created_at
  from best b
  join public.profiles p on p.id = b.user_id
  where (select auth.uid()) is not null
  order by b.score desc, b.created_at asc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

revoke execute on function public.get_leaderboard(text, integer) from public, anon;
grant execute on function public.get_leaderboard(text, integer) to authenticated;

-- Trigger funkcije ne trebaju biti pozivljive preko API-ja.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.scores_before_insert() from public, anon, authenticated;
