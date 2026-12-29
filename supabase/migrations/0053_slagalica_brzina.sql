-- 0053: Slagalica — riječ računara i nova slova bez pretrage rječnika usred runde.
--
-- Prije: _slagalica_fits je pomoćni upit (`with r as`) Postgres „razlio“ u glavni, pa su se ista
-- slova ponovo brojala za svaku od ~19.700 riječi računara (oko 700 ms u svakoj rundi „riječ“).
-- Sada:
--   1. slova se broje jednom (`materialized`);
--   2. kompleti slova i riječi računara za njih se spreme unaprijed (slagalica_kompleti), pa runda
--      samo pročita jedan red. Izbor riječi je isti kao prije: najduža u 45 % rundi, jedno slovo
--      kraća u 35 %, dva kraća u 20 % (najmanje 5), i svaka riječ te dužine ima jednaku šansu.
--
-- Dok je tabela prazna (ili komplet nije u njoj, npr. dvoboj započet prije migracije), sve radi kao
-- prije, samo brže. Poslije primjene, a i kad se promijeni rječnik, tabela se puni u dijelovima
-- (jedan poziv je oko 15–20 s):
--   truncate public.slagalica_kompleti;              -- samo kad se mijenja rječnik
--   select public._slagalica_napuni(500);            -- ponoviti 10 puta, za 5.000 kompleta

-- Riječi računara koje se mogu složiti od ponuđenih pločica.
create or replace function public._slagalica_fits(p_letters text[])
returns table (word text, len smallint)
language sql
stable
set search_path = ''
as $$
  -- materialized: bez toga se brojanje slova ponavlja za svaku riječ
  with r as materialized (
    select c, public._slagalica_mask(c) as m
    from (select public._slagalica_counts(p_letters) as c) x
  )
  select w.word, w.len
  from public.slagalica_words w, r
  where w.computer
    -- maska prvo (jeftino), brojanje pločica samo za riječi koje prođu masku
    and case when (w.mask & ~r.m) = 0
          then not exists (select 1 from unnest(w.counts, r.c) as u(need, have) where need > have)
          else false end
$$;

-- Riječi iz kojih računar bira, po dužini: {"9": ["…"], "8": ["…"]}. Samo dužine koje mogu doći na
-- red (najduža, jedno i dva slova kraća, a najmanje 5; ako takvih nema, prva kraća). null = nijedna.
create or replace function public._slagalica_rijeci(p_letters text[])
returns jsonb
language sql
stable
set search_path = ''
as $$
  with f as materialized (select word, len from public._slagalica_fits(p_letters)),
  naj as (select max(len)::integer as l from f),
  duzine as (
    select distinct coalesce(
      (select max(f.len) from f where f.len <= greatest(least(naj.l, 5), naj.l - kraca)),
      naj.l) as len
    from naj, generate_series(0, 2) as kraca
  )
  select jsonb_object_agg(x.len, x.rijeci)
  from (
    select f.len, jsonb_agg(f.word order by f.word) as rijeci
    from f join duzine d on d.len = f.len
    group by f.len
  ) x
$$;

-- Spremljeni kompleti slova s riječima računara. Klijent ih ne smije vidjeti: riječ računara bi se
-- znala prije kraja runde. RLS je uključen bez pravila; čitaju ih samo funkcije ispod.
create table if not exists public.slagalica_kompleti (
  id integer generated always as identity primary key,
  slova text[] not null unique check (cardinality(slova) = 12),
  rijeci jsonb not null
);
alter table public.slagalica_kompleti enable row level security;
revoke all on public.slagalica_kompleti from public, anon, authenticated;

-- Novi komplet: izvlači ponovo dok računar ne može složiti bar 7 slova (najviše 20 pokušaja;
-- inače najbolji od izvučenih). Isto što je do sada radio _slagalica_letters.
create or replace function public._slagalica_izvuci()
returns text[]
language plpgsql
volatile
set search_path = ''
as $$
declare
  rack text[];
  best_rack text[];
  best_len integer := -1;
  l integer;
  attempt integer;
begin
  for attempt in 1..20 loop
    rack := public._slagalica_draw();
    l := public._slagalica_best_len(rack);
    if l > best_len then
      best_len := l;
      best_rack := rack;
    end if;
    exit when l >= 7;
  end loop;
  return best_rack;
end;
$$;

-- Dodaj p_koliko novih kompleta; vraća koliko ih je ukupno. Pokreće se ručno (vidi uvod).
create or replace function public._slagalica_napuni(p_koliko integer)
returns integer
language plpgsql
volatile
set search_path = ''
as $$
declare
  i integer;
  s text[];
  r jsonb;
begin
  for i in 1..p_koliko loop
    s := public._slagalica_izvuci();
    r := public._slagalica_rijeci(s);
    if r is not null then
      insert into public.slagalica_kompleti (slova, rijeci) values (s, r) on conflict (slova) do nothing;
    end if;
  end loop;
  return (select count(*) from public.slagalica_kompleti);
end;
$$;

-- Slova za rundu: nasumičan spremljen komplet; ako ih nema, izvlače se na licu mjesta.
create or replace function public._slagalica_letters()
returns text[]
language plpgsql
volatile
set search_path = ''
as $$
declare
  n integer := (select max(id) from public.slagalica_kompleti);
  -- broj se izvuče prije upita: random() u uslovu bi se računao za svaki red
  od integer := 1 + floor(random() * n)::integer;
  s text[];
begin
  select k.slova into s from public.slagalica_kompleti k where k.id >= od order by k.id limit 1;
  return coalesce(s, public._slagalica_izvuci());
end;
$$;

-- Riječ računara: {word, len}. Namjerno ponekad kraća od najduže (vidi uvod).
create or replace function public._slagalica_computer(p_letters text[])
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  r numeric := random() * 100;
  rijeci jsonb := (select k.rijeci from public.slagalica_kompleti k where k.slova = p_letters);
  naj integer;
  cilj integer;
  duzina integer;
  izbor jsonb;
begin
  if rijeci is null then
    rijeci := public._slagalica_rijeci(p_letters);
  end if;
  if rijeci is null then
    return jsonb_build_object('word', null, 'len', 0);
  end if;
  naj := (select max(k::integer) from jsonb_object_keys(rijeci) k);
  cilj := greatest(least(naj, 5), naj - case when r < 45 then 0 when r < 80 then 1 else 2 end);
  duzina := coalesce((select max(k::integer) from jsonb_object_keys(rijeci) k where k::integer <= cilj), naj);
  izbor := rijeci -> duzina::text;
  return jsonb_build_object(
    'word', izbor ->> floor(random() * jsonb_array_length(izbor))::integer,
    'len', duzina);
end;
$$;

-- Pomoćne funkcije nisu za API.
revoke execute on function
  public._slagalica_fits(text[]), public._slagalica_rijeci(text[]), public._slagalica_izvuci(),
  public._slagalica_napuni(integer), public._slagalica_letters(), public._slagalica_computer(text[])
from public, anon, authenticated;
