-- Anesove igrice — Šalter: napredak na nalogu i pet znački. Plan: docs/plan-salter-nalog.md (§4, §5).
--
-- Pokreni jednom u Supabase SQL editoru PRIJE objave (push na main): bez salter_sacuvaj napredak
-- ostaje samo na uređaju, a bez novih redova u dostignuca_spisak baza odbija značke igre.
-- Starim verzijama aplikacije ne smeta. Može se pokrenuti ponovo.
--
-- Jedan red po igraču: cijela Karijera kao jsonb. Svako čuvanje povećava `izdanje`, a uređaj pamti od
-- kojeg je krenuo (p_osnova), pa se vidi kad je na drugom uređaju igrano dalje. Sadržaj se ovdje ne
-- provjerava: igra ga pri čitanju pušta kroz `ocistiZapis`, a Karijera nema rang-listu. Red u `games`
-- ne treba, jer igra ne upisuje u `scores`.

create table if not exists public.salter_karijera (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  -- broj čuvanja, od 1
  izdanje integer not null default 1 check (izdanje >= 1),
  -- verzija zapisa (`v`)
  verzija smallint not null check (verzija between 1 and 99),
  -- slučajna oznaka uređaja koji je zadnji upisao
  uredjaj text not null check (uredjaj ~ '^[A-Za-z0-9_-]{8,64}$'),
  zapis jsonb not null check (jsonb_typeof(zapis) = 'object' and octet_length(zapis::text) <= 32768),
  updated_at timestamptz not null default now()
);

alter table public.salter_karijera enable row level security;

drop policy if exists salter_karijera_select_own on public.salter_karijera;
create policy salter_karijera_select_own on public.salter_karijera
  for select to authenticated using (user_id = (select auth.uid()));

-- Upis samo preko salter_sacuvaj (nema insert/update/delete politika ni prava).
revoke all on public.salter_karijera from public, anon, authenticated;
grant select on public.salter_karijera to authenticated;

-- Sačuvaj Karijeru. p_osnova = izdanje od kojeg je uređaj krenuo (0 = još nije ništa slao ni uzeo).
--  * sačuvano: {"sacuvano": true, "izdanje": n, "updated_at": …}
--  * na nalogu je novije: {"sacuvano": false, "izdanje": n, "verzija": v, "updated_at": …, "zapis": {…}}
-- Prihvata kad reda nema, kad je osnova = izdanje, ili kad je zadnji upisao isti uređaj (izgubljen
-- odgovor: telefon se ne smije posvađati sam sa sobom). Zapis niže verzije nikad ne pregazi noviji.
create or replace function public.salter_sacuvaj(p_osnova integer, p_uredjaj text, p_zapis jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v numeric;
  k public.salter_karijera%rowtype;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  -- Redom, da se broj čita tek kad je sigurno broj; null u bilo kojem uslovu je greška.
  if p_osnova is null or p_osnova < 0
     or p_uredjaj is null or p_uredjaj !~ '^[A-Za-z0-9_-]{8,64}$'
     or p_zapis is null or jsonb_typeof(p_zapis) <> 'object' then
    raise exception 'invalid_zapis' using errcode = '22023';
  end if;
  if (p_zapis -> 'pocela') is distinct from 'true'::jsonb
     or jsonb_typeof(p_zapis -> 'v') is distinct from 'number'
     or octet_length(p_zapis::text) > 32768 then
    raise exception 'invalid_zapis' using errcode = '22023';
  end if;
  v := (p_zapis ->> 'v')::numeric;
  if v not between 1 and 99 or v <> trunc(v) then
    raise exception 'invalid_zapis' using errcode = '22023';
  end if;

  -- istovremeni pozivi istog igrača idu jedan po jedan (i kad reda još nema)
  perform pg_advisory_xact_lock(hashtext('salter_sacuvaj:' || uid::text));

  select * into k from public.salter_karijera s where s.user_id = uid;

  if not found then
    insert into public.salter_karijera (user_id, verzija, uredjaj, zapis)
    values (uid, v::smallint, p_uredjaj, p_zapis)
    returning * into k;
  elsif v >= k.verzija and (p_osnova = k.izdanje or p_uredjaj = k.uredjaj) then
    update public.salter_karijera s
    set izdanje = s.izdanje + 1, verzija = v::smallint, uredjaj = p_uredjaj, zapis = p_zapis, updated_at = now()
    where s.user_id = uid
    returning * into k;
  else
    return jsonb_build_object('sacuvano', false, 'izdanje', k.izdanje, 'verzija', k.verzija,
                              'updated_at', k.updated_at, 'zapis', k.zapis);
  end if;

  return jsonb_build_object('sacuvano', true, 'izdanje', k.izdanje, 'updated_at', k.updated_at);
end;
$$;

revoke execute on function public.salter_sacuvaj(integer, text, jsonb) from public, anon;
grant execute on function public.salter_sacuvaj(integer, text, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Značke (0047): sve javlja igra. Tekst je u aplikaciji.
-- ---------------------------------------------------------------------------

insert into public.dostignuca_spisak (id, redoslijed, izvor, pragovi, manje, granica, tajna) values
  ('salter.mjesta',            31, 'igra', '{1,3,6}',             false, 6,    false),
  ('salter.pecati',            32, 'igra', '{6,12,18}',           false, 36,   false),
  ('salter.konsenzus',         33, 'igra', '{1}',                 false, 1,    false),
  ('salter.penzija',           34, 'igra', '{1}',                 false, 1,    false),
  ('salter.garaza',            35, 'igra', '{1}',                 false, 1,    true)
on conflict (id) do update set
  redoslijed = excluded.redoslijed, izvor = excluded.izvor, pragovi = excluded.pragovi,
  manje = excluded.manje, granica = excluded.granica, tajna = excluded.tajna;
