// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node klikeri.mjs <putanja do repoa>`.
// Test 0054 u PGlite (Supabase stub): klikeri_sync (upis, spajanje zvjezdica i udaraca posebno,
// ponavljanje bez promjene, loši podaci, granice), pobjede iz rezultata, tuđi redovi i prava, tri
// značke na svakom pragu, stare značke (i Sudoku) i ponovno pokretanje migracije.
// PGlite ima jednu vezu, pa istovremeni pozivi ovdje nisu provjereni.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const repo = process.argv[2];
const db = new PGlite();
let fails = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`);
  if (!cond) fails++;
};

await db.exec(`
  create role anon; create role authenticated; create role service_role;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  create publication supabase_realtime;
  -- kao Supabase: nove tabele i funkcije su otvorene ulogama dok ih migracija ne zatvori
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
`);
const migDir = join(repo, 'supabase/migrations');
const MIG = '0054_klikeri.sql';
const migracija = () => db.exec(readFileSync(join(migDir, MIG), 'utf8'));
const migs = readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort();
for (const f of migs.filter((f) => f < MIG)) await db.exec(readFileSync(join(migDir, f), 'utf8'));

const imena = { A: 'ana', B: 'bobo', C: 'cica', G: 'goga' };
const id = Object.fromEntries(Object.keys(imena).map((k, i) => [k, `00000000-0000-0000-0000-0000000000${i + 10}`]));
await db.exec(`insert into auth.users values ${Object.entries(imena)
  .map(([k, n]) => `('${id[k]}', '${n}@anesove-igrice.local', '{"username":"${n}"}')`)
  .join(',')};`);

/** Pozovi kao igrač `uid` (prazno = neprijavljen) s ulogom `role`. */
const kao = async (uid, sql, params = [], role = 'authenticated') => {
  await db.exec('reset role');
  await db.query(`select set_config('test.uid', $1, false)`, [uid]);
  await db.exec(`set role ${role}`);
  try {
    return { rows: (await db.query(sql, params)).rows };
  } catch (e) {
    return { error: e.message, code: e.code };
  } finally {
    await db.exec('reset role');
  }
};
/** Vraća „nivo:zvjezdice:udarci … | pobjede“ ili { error, code }. */
const sync = async (uid, r, role) => {
  const x = await kao(uid, 'select public.klikeri_sync($1::jsonb) as o',
    [typeof r === 'string' || r === null ? r : JSON.stringify(r)], role);
  return x.rows ? `${x.rows[0].o.nivoi.map((n) => `${n.nivo}:${n.zvjezdice}:${n.udarci}`).join(' ')} | ${x.rows[0].o.pobjede}` : x;
};
const n = (nivo, zvjezdice, udarci) => ({ nivo, zvjezdice, udarci });
const isti = (od, doo, z) => Array.from({ length: doo - od + 1 }, (_, i) => n(od + i, z, 3));
const uBazi = async (uid) =>
  JSON.stringify((await db.query('select * from public.klikeri_napredak where user_id = $1 order by nivo', [uid])).rows);
const provjeri = async (uid) => (await kao(uid, 'select public.dostignuca_provjeri() as r')).rows?.[0].r;
const novo = (r) => (r?.novo ?? []).map((x) => `${x.id}:${x.stepen}`).sort().join(' ');
/** Upiši rezultate mimo okidača (najviše 10 u minuti, i upisao bi ih prijavljenom igraču). */
const rezultati = async (uid, igra, bodovi) => {
  await db.exec('alter table public.scores disable trigger scores_before_insert');
  await db.query('insert into public.scores (user_id, game_id, score, duration_ms) select $1, $2, b, 60000 from unnest($3::int[]) b', [uid, igra, bodovi]);
  await db.exec('alter table public.scores enable trigger scores_before_insert');
};

// ---------------------------------------------------------------------------
console.log('stare značke prije i poslije migracije');
await db.exec('update public.dostignuca_postavke set pocetak = now()');
const sudokuNivoi = Array.from({ length: 5 }, (_, i) => ({ nivo: i + 1, zvjezdice: 3, ms: 1000 }));
await kao(id.G, 'select * from public.sudoku_sync($1::jsonb)', [JSON.stringify(sudokuNivoi.slice(0, 4))]);
await kao(id.G, 'select public.dostignuca_javi($1::jsonb)', [JSON.stringify({ 'slozi.kombo': 3 })]);
const mjere = async (uid, samo = null) =>
  JSON.stringify((await db.query(
    `select m.id, m.vrijednost from public._dostignuca_sve_mjere($1, public._dostignuca_pocetak($1)) m
     where $2::text[] is null or m.id = any ($2) order by m.id`, [uid, samo])).rows);
const mjerePrije = await mjere(id.G), stare = JSON.parse(mjerePrije).map((m) => m.id); // kasnije migracije dodaju nove
await migracija();
for (const f of migs.filter((f) => f > MIG)) await db.exec(readFileSync(join(migDir, f), 'utf8'));
ok((await mjere(id.G, stare)) === mjerePrije && ['sudoku.nivoi', 'slozi.kombo', 'block-escape.nivoi'].every((x) => mjerePrije.includes(x)), 'vrijednosti svih starih značaka su iste');
await kao(id.G, 'select * from public.sudoku_sync($1::jsonb)', [JSON.stringify(sudokuNivoi)]);
ok(novo(await provjeri(id.G)) === 'sudoku.nivoi:1', '5. nivo Sudokua i dalje daje bronzu');
ok((await db.query(`select id from public.games where id like 'klikeri%' order by id`)).rows.map((x) => x.id).join() === 'klikeri,klikeri-izazovi', 'redovi u games');

// ---------------------------------------------------------------------------
console.log('usklađivanje');
ok((await sync(id.A, [])) === ' | 0', 'bez napretka prazno');
let r = await sync(id.A, [n(3, 2, 4), n(1, 1, 3)]);
ok(r === '1:1:3 3:2:4 | 0', `prvi upis, poredano po nivou (${JSON.stringify(r)})`);
r = await sync(id.A, [n(1, 3, 5), n(3, 1, 2)]);
ok(r === '1:3:3 3:2:2 | 0', `najbolje od svakog posebno (${JSON.stringify(r)})`);
r = await sync(id.A, [n(2, 1, 5), n(2, 3, 6), n(2, 2, 4)]);
ok(r === '1:3:3 2:3:4 3:2:2 | 0', `isti nivo tri puta u pozivu (${JSON.stringify(r)})`);
await db.exec(`update public.klikeri_napredak set updated_at = '2026-01-01T00:00:00Z'`);
const staro = await uBazi(id.A);
await sync(id.A, [n(1, 3, 3), n(2, 1, 9), n(3, 2, 2)]);
ok((await uBazi(id.A)) === staro, 'isti i lošiji rezultat ne mijenjaju ništa, ni updated_at');

console.log('pobjede');
await rezultati(id.A, 'klikeri', [999, 1000, 4350, 0, 600]);
await rezultati(id.A, 'klikeri-izazovi', [1200]);
await rezultati(id.B, 'klikeri', [5000]);
r = await sync(id.A, []);
ok(r.endsWith('| 2'), `samo moji rezultati od 1000 naviše u igri „klikeri“ (${r})`);

console.log('granice i loši podaci');
ok((await sync(id.B, [n(1, 1, 1), n(40, 3, 20)])) === '1:1:1 40:3:20 | 1', 'najmanje i najveće vrijednosti prolaze');
ok((await sync(id.B, '[{"nivo":2.0,"zvjezdice":3.0,"udarci":5.0e0}]')) === '1:1:1 2:3:5 40:3:20 | 1', 'cijeli brojevi pisani kao 2.0 prolaze');
r = await sync(id.B, Array.from({ length: 101 }, () => n(2, 3, 5)));
ok(r.error === 'too_many_nivoi' && r.code === '22023', '101 red: too_many_nivoi');
const prije = await uBazi(id.A), red = (extra) => [{ ...n(5, 2, 3), ...extra }];
for (const [bad, label] of [
  [null, 'sql null'], ['null', 'json null'], ['5', 'broj'], [{}, 'objekat'], [[null], 'red null'], [[5], 'red je broj'], [[[]], 'red je niz'], [[{}], 'prazan red'],
  ...['nivo', 'zvjezdice', 'udarci'].flatMap((k) => [
    ...[null, '2', 'NaN', '', true, [2], { a: 2 }, 0, -1, 1.5].map((v) => [red({ [k]: v }), `${k} = ${JSON.stringify(v)}`]),
    ...['1e400', '1e-400'].map((v) => [JSON.stringify(red({ [k]: '#' })).replace('"#"', v), `${k} = ${v}`]),
  ]),
  [red({ nivo: 41 }), 'nivo = 41'], [red({ nivo: 32768 }), 'nivo preko smallint'], [red({ zvjezdice: 4 }), 'zvjezdice = 4'], [red({ udarci: 21 }), 'udarci = 21'],
  [[n(4, 3, 1), n(6, 4, 1)], 'jedan loš red među dobrima'],
]) {
  const x = await sync(id.A, bad);
  ok(x.error === 'invalid_nivoi' && x.code === '22023', `odbijeno: ${label}${x.error === 'invalid_nivoi' ? '' : ` (${JSON.stringify(x)})`}`);
}
ok((await uBazi(id.A)) === prije, 'odbijeni pozivi nisu ništa upisali (sve ili ništa)');

// ---------------------------------------------------------------------------
console.log('prava');
r = await sync('', [n(1, 3, 1)]);
ok(r.error === 'not_authenticated' && r.code === '28000', 'bez prijave nema usklađivanja');
const odbijeno = (x) => /permission denied/.test(x.error ?? '');
r = await kao(id.A, 'select distinct user_id from public.klikeri_napredak');
ok(r.rows?.length === 1 && r.rows[0].user_id === id.A, 'igrač čita samo svoje redove');
const prava = async () =>
  odbijeno(await kao(id.A, 'select * from public.klikeri_napredak', [], 'anon')) && odbijeno(await sync(id.A, [], 'anon'))
  && odbijeno(await kao(id.A, 'select * from public._klikeri_mjere($1)', [id.B])) && odbijeno(await kao(id.A, 'select public._klikeri_pobjede($1)', [id.B]))
  && odbijeno(await kao(id.A, 'select * from public._dostignuca_sve_mjere($1, now())', [id.B]));
ok(await prava(), 'anon ne smije ništa, a privatne funkcije su zatvorene');
for (const [sql, label] of [
  [`insert into public.klikeri_napredak (user_id, nivo, zvjezdice, udarci) values ('${id.A}', 9, 3, 1)`, 'insert'],
  ['update public.klikeri_napredak set udarci = 1', 'update'], ['delete from public.klikeri_napredak', 'delete'], ['truncate public.klikeri_napredak', 'truncate'],
]) ok(odbijeno(await kao(id.A, sql)), `direktan ${label} je odbijen`);

// ---------------------------------------------------------------------------
console.log('značke');
const spisak = (await db.query(`select * from public.dostignuca_spisak where id like 'klikeri.%' order by redoslijed`)).rows;
const line = spisak.map((s) => `${s.redoslijed} ${s.id}:${s.pragovi.join('/')}:${s.izvor}`).join(' ');
ok(line === '39 klikeri.pobjede:10/50/150:baza 40 klikeri.zvjezdice:30/75/120:baza 41 klikeri.niz:1:igra', line);
ok((await db.query('select count(*)::integer as n, count(distinct redoslijed)::integer as r from public.dostignuca_spisak')).rows.every((x) => x.n >= 41 && x.r === x.n), 'redoslijed bez duplikata');
const klikerske = async (uid) => novo(await provjeri(uid)).split(' ').filter((x) => x.startsWith('klikeri.')).join(' ');
const korak = async (radnja, ocekivano, label) => { await radnja(); const x = await klikerske(id.C); ok(x === ocekivano, `${label}: ${x || 'ništa'}`); };
const pobjeda = (k) => () => rezultati(id.C, 'klikeri', Array(k).fill(1500));
await korak(() => sync(id.C, isti(1, 9, 3)), '', '27 zvjezdica');
await korak(() => sync(id.C, isti(10, 10, 3)), 'klikeri.zvjezdice:1', '30 zvjezdica');
await korak(() => sync(id.C, isti(11, 25, 3)), 'klikeri.zvjezdice:2', '75 zvjezdica');
await korak(() => sync(id.C, [...isti(26, 39, 3), n(40, 2, 5)]), '', '119 zvjezdica');
await korak(() => sync(id.C, isti(40, 40, 3)), 'klikeri.zvjezdice:3', '120 zvjezdica');
await korak(pobjeda(9), '', '9 pobjeda');
await korak(pobjeda(1), 'klikeri.pobjede:1', '10 pobjeda');
await korak(pobjeda(40), 'klikeri.pobjede:2', '50 pobjeda');
await korak(pobjeda(100), 'klikeri.pobjede:3', '150 pobjeda');
const javi = async (v) => (await kao(id.C, 'select public.dostignuca_javi($1::jsonb) as r', [JSON.stringify({ 'klikeri.niz': v })])).rows?.[0].r;
ok(novo(await javi(1)) === 'klikeri.niz:1', 'podvig javlja igra');

// ---------------------------------------------------------------------------
console.log('ponovno pokretanje');
const stanje = async () => JSON.stringify([
  (await db.query('select * from public.klikeri_napredak order by user_id, nivo')).rows,
  (await db.query('select * from public.dostignuca order by user_id, id, stepen')).rows,
  (await db.query('select * from public.dostignuca_spisak order by redoslijed')).rows,
  (await db.query('select * from public.games order by id')).rows,
]);
const s1 = await stanje();
await migracija();
ok((await stanje()) === s1, 'napredak, značke, spisak i igre ostaju isti');
ok(await prava(), 'prava ostaju ista');
await db.query('delete from auth.users where id = $1', [id.C]);
ok((await uBazi(id.C)) === '[]', 'brisanjem naloga nestaje i napredak');

console.log(fails ? `\n${fails} neuspjelo` : '\nsve prošlo');
process.exit(fails ? 1 : 0);
