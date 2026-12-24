-- Anesove igrice — dnevni izazov s ciljem (plan: docs/plan-dnevni-cilj.md).
--
-- Pokreni jednom u Supabase SQL editoru, PRIJE objave verzije koja ga uključuje (push na main).
-- Starim verzijama aplikacije ne smeta: stari izazov (0049) i dalje radi, a ovdje su samo nova
-- kolona, nove tabele i funkcije. Može se pokrenuti ponovo: spisak ciljeva se ažurira, a
-- ispunjeni izazovi i dan početka ostaju.
--
-- Svaki dan (ponoć po sarajevskom vremenu) je na redu jedan cilj iz spiska, isti za sve, npr.
-- „Ostvari 10.000 bodova u jednoj partiji“ u igri Block Blast. Cilj se ispuni običnim partijama
-- (tabela scores) tog dana, bez ograničenja broja pokušaja, i jednom donosi XP za nivo.
--
-- 1) dnevni_ciljevi: spisak ciljeva; na redu je (dan − dostignuca_postavke.dnevni_od) mod broj.
--    mjera: 'bodovi' = najveći rezultat, 'partije' = broj partija s bar `prag` bodova,
--    'vrijeme' = najkraća partija (ms) s bar `prag` bodova (manje je bolje).
-- 2) dnevni_ispunjeni: jedan red po igraču i danu, sa XP koji je tada donio.
-- 3) XP ulazi u _dostignuca_bodovi, pa u nivo, okvir avatara i profil.
-- 4) _dostignuca_provjeri (poslije svake partije) upiše ispunjen izazov i vrati ga u `izazov`.
-- 5) dnevni_izazov(p_dan): cilj dana, moj napredak, moja sedmica i ko ga je ispunio (bez
--    skrivenih naloga).

-- ---------------------------------------------------------------------------
-- Tabele
-- ---------------------------------------------------------------------------

-- Prvi dan s ciljem; raniji dani se ne računaju.
alter table public.dostignuca_postavke add column if not exists dnevni_od date;
update public.dostignuca_postavke
set dnevni_od = (now() at time zone 'Europe/Sarajevo')::date
where dnevni_od is null;

create table if not exists public.dnevni_ciljevi (
  redoslijed smallint primary key check (redoslijed >= 0),
  igra       text not null references public.games (id),
  tekst      text not null check (char_length(tekst) between 1 and 80),
  mjera      text not null check (mjera in ('bodovi', 'partije', 'vrijeme')),
  prag       integer not null default 0 check (prag >= 0),
  cilj       integer not null check (cilj > 0),
  xp         smallint not null check (xp between 1 and 50)
);

-- Redoslijed ide 0, 1, 2… bez rupa (po njemu se bira dan); ista igra ne ide dva dana zaredom.
insert into public.dnevni_ciljevi (redoslijed, igra, tekst, mjera, prag, cilj, xp) values
  (0, 'slozi',          'Ostvari 10.000 bodova u jednoj partiji',   'bodovi',  0,    10000,  10),
  (1, 'block-escape',   'Riješi 3 nivoa',                           'partije', 0,    3,      5),
  (2, 'soliter',        'Dobij jednu partiju',                      'partije', 1000, 1,      10),
  (3, 'ludi-spust',     'Završi 3 nivoa',                           'partije', 0,    3,      5),
  (4, 'slozi',          'Ostvari 20.000 bodova u jednoj partiji',   'bodovi',  0,    20000,  15),
  (5, 'soliter-spider', 'Ostvari 25.000 bodova u jednoj seriji',    'bodovi',  0,    25000,  10),
  (6, 'block-escape',   'Riješi 5 nivoa',                           'partije', 0,    5,      10),
  (7, 'slozi',          'Ostvari bar 3.000 bodova u 3 partije',     'partije', 3000, 3,      10),
  (8, 'soliter',        'Dobij partiju za manje od 4 minute',       'vrijeme', 1000, 240000, 15),
  (9, 'ludi-spust',     'Završi 5 nivoa',                           'partije', 0,    5,      10)
on conflict (redoslijed) do update set
  igra = excluded.igra, tekst = excluded.tekst, mjera = excluded.mjera,
  prag = excluded.prag, cilj = excluded.cilj, xp = excluded.xp;

create table if not exists public.dnevni_ispunjeni (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  dan         date not null,
  igra        text not null references public.games (id),
  tekst       text not null,
  xp          smallint not null check (xp between 1 and 50),
  achieved_at timestamptz not null default now(),
  primary key (user_id, dan)
);
create index if not exists dnevni_ispunjeni_dan_idx on public.dnevni_ispunjeni (dan, achieved_at);

-- Klijent ne čita ni ne piše ove tabele direktno: sve ide preko funkcija ispod.
alter table public.dnevni_ciljevi enable row level security;
alter table public.dnevni_ispunjeni enable row level security;
revoke all on public.dnevni_ciljevi, public.dnevni_ispunjeni from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Pravila (privatno)
-- ---------------------------------------------------------------------------

-- Cilj na redu za dan (bez reda = dan je prije početka).
create or replace function public._dnevni_cilj(p_dan date)
returns setof public.dnevni_ciljevi
language sql
stable
set search_path = ''
as $$
  select c.*
  from public.dnevni_ciljevi c
  cross join public.dostignuca_postavke s
  where p_dan >= s.dnevni_od
    and c.redoslijed = (p_dan - s.dnevni_od) % (select count(*) from public.dnevni_ciljevi);
$$;

-- Moja vrijednost za cilj dana, iz običnih partija tog dana; null = još ništa.
-- Redovi bez trajanja su usklađivanje rekorda (Block Escape, Ludi spust), ne partije.
create or replace function public._dnevni_vrijednost(p_uid uuid, p_dan date)
returns integer
language sql
stable
set search_path = ''
as $$
  select case c.mjera
           when 'bodovi' then max(s.score)
           when 'vrijeme' then min(s.duration_ms)
           else nullif(count(s.id), 0)::integer
         end
  from public._dnevni_cilj(p_dan) c
  left join public.scores s
    on s.user_id = p_uid
   and s.game_id = c.igra
   and s.score >= c.prag
   and s.duration_ms > 0
   and s.created_at >= p_dan::timestamp at time zone 'Europe/Sarajevo'
   and s.created_at < (p_dan + 1)::timestamp at time zone 'Europe/Sarajevo'
  group by c.mjera;
$$;

-- Upiši ispunjen izazov (danas, i juče ako je provjera zakasnila preko ponoći). Vraća samo ono
-- što je sada upisano, pa se poruka i XP dobiju jednom.
create or replace function public._dnevni_upisi(p_uid uuid)
returns setof public.dnevni_ispunjeni
language sql
set search_path = ''
as $$
  insert into public.dnevni_ispunjeni (user_id, dan, igra, tekst, xp)
  select p_uid, d.dan, c.igra, c.tekst, c.xp
  from (select (now() at time zone 'Europe/Sarajevo')::date - n as dan from generate_series(0, 1) n) d
  cross join lateral public._dnevni_cilj(d.dan) c
  cross join lateral (select public._dnevni_vrijednost(p_uid, d.dan) as v) m
  where case when c.mjera = 'vrijeme' then m.v < c.cilj else m.v >= c.cilj end
  on conflict (user_id, dan) do nothing
  returning *;
$$;

-- Bodovi za nivo: značke (0047) i XP iz dnevnih izazova.
create or replace function public._dostignuca_bodovi(p_uid uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  select (
    coalesce((
      select sum(public._dostignuca_bodovi_stepena(cardinality(s.pragovi), d.stepen))
      from public.dostignuca d
      join public.dostignuca_spisak s on s.id = d.id
      where d.user_id = p_uid
    ), 0)
    + coalesce((select sum(i.xp) from public.dnevni_ispunjeni i where i.user_id = p_uid), 0)
  )::integer;
$$;

-- Kao u 0047, uz `izazov`: [{dan, igra, tekst, xp}] izazovi ispunjeni baš ovom provjerom.
create or replace function public._dostignuca_provjeri(p_uid uuid)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  od timestamptz := public._dostignuca_pocetak(p_uid);
  novo jsonb := '[]'::jsonb;
  izazov jsonb := '[]'::jsonb;
begin
  if od is not null then
    -- istovremene provjere istog igrača idu jedna po jedna
    perform pg_advisory_xact_lock(hashtext('dostignuca:' || p_uid::text));
    with upisano as (
      insert into public.dostignuca (user_id, id, stepen)
      select p_uid, z.id, z.stepen from public._dostignuca_zasluzeno(p_uid, od) z
      on conflict do nothing
      returning dostignuca.id, dostignuca.stepen, dostignuca.achieved_at
    )
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', u.id, 'stepen', u.stepen, 'at', u.achieved_at,
             'stepena', cardinality(s.pragovi), 'tajna', s.tajna) order by s.redoslijed, u.stepen), '[]'::jsonb)
    into novo
    from upisano u
    join public.dostignuca_spisak s on s.id = u.id;

    select coalesce(jsonb_agg(jsonb_build_object(
             'dan', i.dan, 'igra', i.igra, 'tekst', i.tekst, 'xp', i.xp) order by i.dan), '[]'::jsonb)
    into izazov
    from public._dnevni_upisi(p_uid) i;
  end if;
  return jsonb_build_object('novo', novo, 'izazov', izazov,
    'bodovi', public._dostignuca_bodovi(p_uid), 'ukljuceno', od is not null);
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC za aplikaciju
-- ---------------------------------------------------------------------------

-- Izazov za dan (null = danas; prima samo danas i juče). null = za taj dan nema cilja.
-- Ispunjen izazov koji provjera poslije partije nije stigla upisati upiše se i ovdje.
-- `sedmica` su moji ispunjeni dani u sedmici tog dana (ponedjeljak–nedjelja), a `od` prvi dan kad
-- sam mogao igrati izazov (početak izazova ili dan registracije): raniji dani nisu propušteni.
create or replace function public.dnevni_izazov(p_dan date default null)
returns jsonb
language plpgsql
security definer -- čita tuđe ispunjene izazove i piše moj; vraća samo imena i vrijeme
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  danas date := (now() at time zone 'Europe/Sarajevo')::date;
  v_dan date := coalesce(p_dan, danas);
  c public.dnevni_ciljevi;
  moj public.dnevni_ispunjeni;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if v_dan not between danas - 1 and danas then
    raise exception 'pogresan_dan' using errcode = '22023';
  end if;
  select * into c from public._dnevni_cilj(v_dan);
  if not found then
    return null;
  end if;
  if public._dostignuca_pocetak(uid) is not null then
    perform public._dnevni_upisi(uid);
  end if;
  select * into moj from public.dnevni_ispunjeni i where i.user_id = uid and i.dan = v_dan;
  return jsonb_build_object(
    'dan', v_dan,
    'igra', c.igra,
    'tekst', c.tekst,
    'mjera', c.mjera,
    'cilj', c.cilj,
    'xp', coalesce(moj.xp, c.xp),
    'vrijednost', public._dnevni_vrijednost(uid, v_dan),
    'ispunjen', moj.user_id is not null,
    'od', (
      select greatest(s.dnevni_od, (p.created_at at time zone 'Europe/Sarajevo')::date)
      from public.dostignuca_postavke s, public.profiles p
      where p.id = uid
    ),
    'sedmica', (
      select coalesce(jsonb_agg(i.dan order by i.dan), '[]'::jsonb)
      from public.dnevni_ispunjeni i
      where i.user_id = uid
        and i.dan >= date_trunc('week', v_dan::timestamp)::date
        and i.dan < date_trunc('week', v_dan::timestamp)::date + 7
    ),
    'igraci', (
      select coalesce(jsonb_agg(jsonb_build_object('id', x.user_id, 'ime', x.username, 'at', x.achieved_at)
                                order by x.achieved_at, x.username), '[]'::jsonb)
      from (
        select i.user_id, p.username, i.achieved_at
        from public.dnevni_ispunjeni i
        join public.profiles p on p.id = i.user_id
        where i.dan = v_dan
          and not exists (select 1 from public.skriveni_nalozi h where h.user_id = i.user_id)
        order by i.achieved_at, p.username
        limit 100
      ) x
    )
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Prava
-- ---------------------------------------------------------------------------

revoke execute on function
  public._dnevni_cilj(date), public._dnevni_vrijednost(uuid, date), public._dnevni_upisi(uuid),
  public._dostignuca_bodovi(uuid), public._dostignuca_provjeri(uuid)
from public, anon, authenticated;

revoke execute on function public.dnevni_izazov(date) from public, anon;
grant execute on function public.dnevni_izazov(date) to authenticated;
