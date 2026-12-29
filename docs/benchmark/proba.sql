-- PROBA, nije migracija: ovim su dobijeni brojevi za Slagalicu u proba.json (docs/plan-100x.md, korak 1).
-- Pokretanje nad lokalnom bazom: DODATNI_SQL=docs/benchmark/proba.sql node scripts/benchmark/pokreni.mjs baza
-- Za pravu migraciju fali: RLS i zabrana čitanja za slagalica_kompleti, više kompleta i sql test.
create or replace function public._slagalica_computer_staro(p_letters text[])
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  best integer := public._slagalica_best_len(p_letters);
  r numeric := random() * 100;
  drop_by integer;
  target integer;
  cw text;
  cl integer;
begin
  if best = 0 then
    return jsonb_build_object('word', null, 'len', 0);
  end if;
  drop_by := case when r < 45 then 0 when r < 80 then 1 else 2 end;
  target := greatest(least(best, 5), best - drop_by);

  select f.word, f.len into cw, cl
  from public._slagalica_fits(p_letters) f
  where f.len <= target
  order by f.len desc, random()
  limit 1;

  if cw is null then
    select f.word, f.len into cw, cl
    from public._slagalica_fits(p_letters) f
    order by f.len desc, random()
    limit 1;
  end if;
  return jsonb_build_object('word', cw, 'len', cl);
end;
$$;
create or replace function public._slagalica_fits(p_letters text[])
returns table (word text, len smallint)
language sql
stable
set search_path = ''
as $$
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
create or replace function public._slagalica_letters_novo()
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
create table public.slagalica_kompleti (id integer primary key, slova text[] not null unique, najduza smallint not null, rijeci jsonb not null);
insert into public.slagalica_kompleti
  select k.id, k.slova, max(f.len), jsonb_object_agg(f.len, f.ws)
  from (select row_number() over () as id, l as slova from (select distinct public._slagalica_letters_novo() l from generate_series(1, 300)) z) k,
    lateral (select w.len, to_jsonb((array_agg(w.word order by md5(w.word)))[1:20]) ws from public._slagalica_fits(k.slova) w group by w.len) f
  group by k.id, k.slova;
analyze public.slagalica_kompleti;
create or replace function public._slagalica_letters() returns text[] language sql volatile set search_path = '' as $$
  select coalesce((select k.slova from public.slagalica_kompleti k where k.id = (select 1 + floor(random() * max(id))::int from public.slagalica_kompleti)), public._slagalica_letters_novo())
$$;
create or replace function public._slagalica_computer(p_letters text[]) returns jsonb language plpgsql volatile set search_path = '' as $$
declare k public.slagalica_kompleti; r numeric := random() * 100; cilj integer; d integer; ws jsonb;
begin
  select * into k from public.slagalica_kompleti where slova = p_letters;
  if not found then return public._slagalica_computer_staro(p_letters); end if;
  cilj := greatest(least(k.najduza, 5), k.najduza - case when r < 45 then 0 when r < 80 then 1 else 2 end);
  select e.key::int, e.value into d, ws from jsonb_each(k.rijeci) e where e.key::int <= cilj order by e.key::int desc limit 1;
  return jsonb_build_object('word', ws ->> floor(random() * jsonb_array_length(ws))::int, 'len', d);
end; $$;
