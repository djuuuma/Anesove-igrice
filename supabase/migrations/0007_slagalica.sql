-- Anesove igrice — Šestoboj: mini-igra „Slagalica“ (ključ 'rijec').
-- Pokreni jednom u Supabase SQL editoru, NAKON 0006_duel_broj_10_points.sql.
-- Zatim napuni rječnik: Table Editor → slagalica_words → Insert → Import data from CSV →
-- supabase/seed/slagalica_words.csv (ili SQL editor: slagalica_words_1.sql … _12.sql redom).
--
-- Ova migracija samo PRIPREMA bazu (rječnik, generisanje slova, bodovanje). Partije i dalje
-- igraju samo Moj broj, dok klijent ne dobije ekran za Slagalicu; tada se _duel_stages()
-- mijenja u posebnoj migraciji.
--
-- Pravila (ista kao src/games/sestoboj/logic/slagalica.ts — drži ih usklađenim!):
-- - 12 pločica iz abecede od 30 slova; dž, lj, nj su jedna pločica,
-- - igrač šalje {idx: [indeksi pločica 0..11]}; server sastavi riječ i potraži je u rječniku
--   (igrač smije i oblike riječi: kuće, kući…),
-- - računar daje samo potvrđeni osnovni oblik (computer = true): najdužu moguću riječ
--   u 45 % rundi, kraću za 1 slovo u 35 %, za 2 u 20 % (nikad ispod 5 slova),
-- - bodovi: broj slova + 6 za dužu riječ od protivnika + bonus prema računaru
--   (3 = iste dužine, 6 = duža). Ista dužina → pobjeđuje domaćin. Gubitnik dobija samo
--   broj slova svoje ispravne riječi. Neispravna riječ = 0.

-- ---------------------------------------------------------------------------
-- Pločice
-- ---------------------------------------------------------------------------

create or replace function public._slagalica_alphabet()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array['a','b','c','č','ć','d','dž','đ','e','f','g','h','i','j','k',
               'l','lj','m','n','nj','o','p','r','s','š','t','u','v','z','ž']::text[]
$$;

-- Učestalost pločica (‰) iz osnovnih oblika; isti redoslijed kao _slagalica_alphabet().
-- Izvor: scripts/data/slagalica-tezine.json (TILE_WEIGHTS u slagalica.ts).
create or replace function public._slagalica_weights()
returns numeric[]
language sql
immutable
set search_path = ''
as $$
  select array[130.6, 14.2, 13.5, 14.3, 4.7, 23.9, 0.9, 2.3, 69.3, 3.7, 14.0, 5.2, 115.2,
               21.6, 34.9, 28.3, 9.5, 21.1, 55.2, 12.7, 73.3, 48.8, 69.3, 40.0, 11.1, 73.9,
               29.5, 34.1, 19.4, 5.5]::numeric[]
$$;

-- Rastavi riječ na pločice (dž, lj, nj = jedna pločica).
create or replace function public._slagalica_tiles(p_word text)
returns text[]
language plpgsql
immutable
set search_path = ''
as $$
declare
  out text[] := '{}';
  i integer := 1;
  n integer := length(p_word);
  two text;
begin
  while i <= n loop
    two := substr(p_word, i, 2);
    if two in ('dž', 'lj', 'nj') then
      out := out || two;
      i := i + 2;
    else
      out := out || substr(p_word, i, 1);
      i := i + 1;
    end if;
  end loop;
  return out;
end;
$$;

-- Koliko puta se javlja svaka od 30 pločica. null ako ima znak izvan abecede.
create or replace function public._slagalica_counts(p_tiles text[])
returns smallint[]
language plpgsql
immutable
set search_path = ''
as $$
declare
  alph text[] := public._slagalica_alphabet();
  c smallint[] := array_fill(0::smallint, array[30]);
  t text;
  k integer;
begin
  foreach t in array coalesce(p_tiles, '{}') loop
    k := array_position(alph, t);
    if k is null then
      return null;
    end if;
    c[k] := c[k] + 1;
  end loop;
  return c;
end;
$$;

-- Bit-maska pločica koje se javljaju (bit k-1 za k-tu pločicu abecede).
create or replace function public._slagalica_mask(p_counts smallint[])
returns integer
language sql
immutable
set search_path = ''
as $$
  select coalesce(sum(1 << (i - 1)), 0)::integer
  from generate_series(1, 30) as i
  where p_counts[i] > 0
$$;

-- ---------------------------------------------------------------------------
-- Rječnik
-- ---------------------------------------------------------------------------

-- Sve riječi koje igrač smije (osnovni oblici + oblici). computer = smije je dati računar.
-- len/mask/counts popunjava okidač; mask/counts samo za riječi računara (za pretragu).
create table public.slagalica_words (
  word text primary key check (word ~ '^[a-zčćđšž]+$'),
  computer boolean not null default false,
  len smallint not null default 0 check (len between 3 and 12),
  mask integer,
  counts smallint[]
);

create index slagalica_words_computer_len on public.slagalica_words (len desc) where computer;

-- Klijent ne čita rječnik direktno; koriste ga samo funkcije ispod.
alter table public.slagalica_words enable row level security;
revoke all on public.slagalica_words from anon, authenticated;

create or replace function public._slagalica_words_fill()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  tiles text[] := public._slagalica_tiles(new.word);
begin
  new.len := cardinality(tiles);
  if new.computer then
    new.counts := public._slagalica_counts(tiles);
    new.mask := public._slagalica_mask(new.counts);
  else
    new.counts := null;
    new.mask := null;
  end if;
  return new;
end;
$$;

create trigger slagalica_words_fill
  before insert or update of word, computer on public.slagalica_words
  for each row execute function public._slagalica_words_fill();

-- Riječi računara koje se mogu složiti od ponuđenih pločica.
create or replace function public._slagalica_fits(p_letters text[])
returns table (word text, len smallint)
language sql
stable
set search_path = ''
as $$
  with r as (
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

-- Dužina najduže riječi računara; ide od najdužih i staje na prvoj koja se može složiti.
create or replace function public._slagalica_best_len(p_letters text[])
returns integer
language plpgsql
stable
set search_path = ''
as $$
declare
  c smallint[] := public._slagalica_counts(p_letters);
  m integer := public._slagalica_mask(c);
  rec record;
begin
  for rec in
    select w.len, w.counts from public.slagalica_words w
    where w.computer and (w.mask & ~m) = 0
    order by w.len desc
  loop
    if not exists (select 1 from unnest(rec.counts, c) as u(need, have) where need > have) then
      return rec.len;
    end if;
  end loop;
  return 0;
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

-- ---------------------------------------------------------------------------
-- Generisanje slova
-- ---------------------------------------------------------------------------

-- Jedan komplet od 12 pločica: 4–6 samoglasnika (25/50/25 %), ostalo suglasnici po
-- učestalosti; isto slovo najviše 2 puta, rijetko (težina < 10) najviše jednom. Izmiješano.
create or replace function public._slagalica_draw()
returns text[]
language plpgsql
volatile
set search_path = ''
as $$
declare
  alph text[] := public._slagalica_alphabet();
  wts numeric[] := public._slagalica_weights();
  rack text[] := '{}';
  r numeric := random() * 100;
  nv integer;
  n integer;
  k integer;
  t text;
  want_vowel boolean;
  total numeric;
  pick numeric;
  last_ok text;
  chosen text;
  allowed boolean;
begin
  nv := case when r < 25 then 4 when r < 75 then 5 else 6 end;
  for n in 1..12 loop
    want_vowel := n <= nv;
    total := 0;
    for k in 1..30 loop
      t := alph[k];
      allowed := (t in ('a', 'e', 'i', 'o', 'u')) = want_vowel
        and (select count(*) from unnest(rack) x where x = t)
            < (case when wts[k] < 10 then 1 else 2 end);
      if allowed then
        total := total + wts[k];
      end if;
    end loop;

    pick := random() * total;
    chosen := null;
    for k in 1..30 loop
      t := alph[k];
      allowed := (t in ('a', 'e', 'i', 'o', 'u')) = want_vowel
        and (select count(*) from unnest(rack) x where x = t)
            < (case when wts[k] < 10 then 1 else 2 end);
      if allowed then
        last_ok := t;
        if pick < wts[k] then
          chosen := t;
          exit;
        end if;
        pick := pick - wts[k];
      end if;
    end loop;
    rack := rack || coalesce(chosen, last_ok);
  end loop;

  return array(select x from unnest(rack) x order by random());
end;
$$;

-- Komplet za rundu: izvlači ponovo dok računar ne može složiti bar 7 slova (najviše 20
-- pokušaja; inače najbolji od izvučenih).
create or replace function public._slagalica_letters()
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

-- Riječ od predanih indeksa ({idx}); null ako izbor nije ispravan.
create or replace function public._slagalica_word(p_letters text[], p_idx jsonb)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  used integer[] := '{}';
  w text := '';
  e jsonb;
  i integer;
begin
  if cardinality(p_letters) <> 12 or p_idx is null or jsonb_typeof(p_idx) <> 'array'
     or jsonb_array_length(p_idx) not between 3 and 12 then
    return null;
  end if;
  for e in select value from jsonb_array_elements(p_idx) loop
    if jsonb_typeof(e) <> 'number' or e::text !~ '^\d{1,2}$' then
      return null;
    end if;
    i := e::text::integer;
    if i > 11 or i = any(used) then
      return null;
    end if;
    used := used || i;
    w := w || p_letters[i + 1];
  end loop;
  return w;
end;
$$;

-- ---------------------------------------------------------------------------
-- Uključivanje u dvoboj
-- ---------------------------------------------------------------------------

-- Slagalica traje 60 s, Moj broj 90 s (klijent: PLAY_MS u SestobojApp.ts).
create or replace function public._duel_play_seconds(p_type text)
returns integer
language sql
immutable
set search_path = ''
as $$ select case p_type when 'rijec' then 60 when 'broj' then 90 else 90 end $$;

create or replace function public._duel_new_stage_data(p_type text)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
begin
  if p_type = 'broj' then
    return jsonb_build_object(
      'type', 'broj',
      'numbers', jsonb_build_array(
        1 + floor(random() * 9)::int,
        1 + floor(random() * 9)::int,
        1 + floor(random() * 9)::int,
        1 + floor(random() * 9)::int,
        (array[10, 15, 20])[1 + floor(random() * 3)::int],
        (array[25, 50, 75, 100])[1 + floor(random() * 4)::int]
      ),
      'target', 100 + floor(random() * 900)::int
    );
  end if;
  if p_type = 'rijec' then
    return jsonb_build_object('type', 'rijec', 'letters', to_jsonb(public._slagalica_letters()));
  end if;
  raise exception 'unknown_stage_type' using errcode = 'P0001';
end;
$$;

-- Završi rundu: bodovi, pa prikaz rezultata — jednom izmjenom (Realtime).
-- Grana 'broj' je ista kao u 0006_duel_broj_10_points.sql.
create or replace function public._duel_resolve(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.duels;
  a1 jsonb;
  a2 jsonb;
  nums integer[];
  target integer;
  v1 bigint;
  v2 bigint;
  d1 bigint;
  d2 bigint;
  host_is_p1 boolean;
  pts1 integer := 0;
  pts2 integer := 0;
  letters text[];
  w1 text;
  w2 text;
  ok1 boolean;
  ok2 boolean;
  l1 integer;
  l2 integer;
  comp jsonb;
  cl integer;
  win1 boolean;
  wl integer;
  bonus integer := 0;
begin
  select * into d from public.duels where id = p_id;
  host_is_p1 := public._duel_host(d.stage, d.p1, d.p2) = d.p1;
  select answer into a1 from public.duel_answers
    where duel_id = p_id and stage = d.stage and user_id = d.p1;
  select answer into a2 from public.duel_answers
    where duel_id = p_id and stage = d.stage and user_id = d.p2;

  if d.stage_data ->> 'type' = 'broj' then
    nums := array(select jsonb_array_elements_text(d.stage_data -> 'numbers')::integer);
    target := (d.stage_data ->> 'target')::integer;
    v1 := public._broj_eval(nums, a1 -> 'rpn');
    v2 := public._broj_eval(nums, a2 -> 'rpn');
    d1 := abs(target - v1);
    d2 := abs(target - v2);

    -- Bliži pobjeđuje (10 bodova); jednako blizu → domaćin.
    if d1 is not null or d2 is not null then
      if d2 is null or d1 < d2 or (d1 = d2 and host_is_p1) then
        pts1 := 10;
      else
        pts2 := 10;
      end if;
    end if;

    update public.duels set
      phase = 'reveal',
      stage_result = jsonb_build_object(
        'type', 'broj',
        'host', case when host_is_p1 then 'p1' else 'p2' end,
        'p1', jsonb_build_object('rpn', a1 -> 'rpn', 'value', v1, 'points', pts1),
        'p2', jsonb_build_object('rpn', a2 -> 'rpn', 'value', v2, 'points', pts2)
      ),
      p1_score = p1_score + pts1,
      p2_score = p2_score + pts2,
      deadline = now() + make_interval(secs => public._duel_reveal_seconds()),
      updated_at = now()
    where id = p_id;

  elsif d.stage_data ->> 'type' = 'rijec' then
    letters := array(select jsonb_array_elements_text(d.stage_data -> 'letters'));
    w1 := public._slagalica_word(letters, a1 -> 'idx');
    w2 := public._slagalica_word(letters, a2 -> 'idx');
    ok1 := w1 is not null and exists (select 1 from public.slagalica_words where word = w1);
    ok2 := w2 is not null and exists (select 1 from public.slagalica_words where word = w2);
    l1 := case when ok1 then jsonb_array_length(a1 -> 'idx') end;
    l2 := case when ok2 then jsonb_array_length(a2 -> 'idx') end;
    comp := public._slagalica_computer(letters);
    cl := coalesce((comp ->> 'len')::integer, 0);

    -- Duža riječ pobjeđuje (ista dužina → domaćin): slova + 6 + bonus prema računaru.
    -- Gubitnik dobija samo broj slova svoje ispravne riječi.
    if l1 is not null or l2 is not null then
      win1 := l2 is null or (l1 is not null and (l1 > l2 or (l1 = l2 and host_is_p1)));
      wl := case when win1 then l1 else l2 end;
      bonus := case when wl > cl then 6 when wl = cl then 3 else 0 end;
      pts1 := case when win1 then l1 + 6 + bonus else coalesce(l1, 0) end;
      pts2 := case when win1 then coalesce(l2, 0) else l2 + 6 + bonus end;
    end if;

    update public.duels set
      phase = 'reveal',
      stage_result = jsonb_build_object(
        'type', 'rijec',
        'host', case when host_is_p1 then 'p1' else 'p2' end,
        'computer', comp,
        'p1', jsonb_build_object('word', w1, 'len', coalesce(l1, 0), 'valid', ok1, 'points', pts1),
        'p2', jsonb_build_object('word', w2, 'len', coalesce(l2, 0), 'valid', ok2, 'points', pts2)
      ),
      p1_score = p1_score + pts1,
      p2_score = p2_score + pts2,
      deadline = now() + make_interval(secs => public._duel_reveal_seconds()),
      updated_at = now()
    where id = p_id;
  end if;
end;
$$;

-- Pomoćne funkcije nisu za API.
revoke execute on function
  public._slagalica_alphabet(), public._slagalica_weights(), public._slagalica_tiles(text),
  public._slagalica_counts(text[]), public._slagalica_mask(smallint[]),
  public._slagalica_words_fill(), public._slagalica_fits(text[]),
  public._slagalica_best_len(text[]), public._slagalica_computer(text[]),
  public._slagalica_draw(), public._slagalica_letters(), public._slagalica_word(text[], jsonb),
  public._duel_play_seconds(text), public._duel_new_stage_data(text), public._duel_resolve(uuid)
from public, anon, authenticated;
