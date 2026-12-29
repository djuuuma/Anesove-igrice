// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node sevdah.mjs <putanja do repoa>`.
// Test 0055 u PGlite (Supabase stub): sevdah_sync (upis, spajanje, ponavljanje bez promjene, loši
// podaci, granice), tuđi redovi i prava, tri značke na svakom pragu, stare značke (i Sudoku i
// Klikeri) i ponovno pokretanje migracije.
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
const MIG = '0055_sevdah.sql';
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
/** Vraća „pjesma:merak …“ ili { error, code }. */
const sync = async (uid, r, role) => {
  const x = await kao(uid, 'select public.sevdah_sync($1::jsonb) as o', [typeof r === 'string' || r === null ? r : JSON.stringify(r)], role);
  return x.rows ? x.rows[0].o.map((n) => `${n.pjesma}:${n.merak}`).join(' ') : x;
};
const p = (pjesma, merak) => ({ pjesma, merak });
const uBazi = async (uid) => JSON.stringify((await db.query('select * from public.sevdah_napredak where user_id = $1 order by pjesma', [uid])).rows);
const provjeri = async (uid) => (await kao(uid, 'select public.dostignuca_provjeri() as r')).rows?.[0].r;
const novo = (r) => (r?.novo ?? []).map((x) => `${x.id}:${x.stepen}`).sort().join(' ');

// ---------------------------------------------------------------------------
console.log('stare značke prije i poslije migracije');
await db.exec('update public.dostignuca_postavke set pocetak = now()');
const sudokuNivoi = Array.from({ length: 5 }, (_, i) => ({ nivo: i + 1, zvjezdice: 3, ms: 1000 }));
await kao(id.G, 'select * from public.sudoku_sync($1::jsonb)', [JSON.stringify(sudokuNivoi.slice(0, 4))]);
await kao(id.G, 'select public.klikeri_sync($1::jsonb)', [JSON.stringify(Array.from({ length: 9 }, (_, i) => ({ nivo: i + 1, zvjezdice: 3, udarci: 2 })))]);
await kao(id.G, 'select public.dostignuca_javi($1::jsonb)', [JSON.stringify({ 'slozi.kombo': 3 })]);
const mjere = async (uid, samo = null) =>
  JSON.stringify((await db.query(
    `select m.id, m.vrijednost from public._dostignuca_sve_mjere($1, public._dostignuca_pocetak($1)) m
     where $2::text[] is null or m.id = any ($2) order by m.id`, [uid, samo])).rows);
const mjerePrije = await mjere(id.G), stare = JSON.parse(mjerePrije).map((m) => m.id); // kasnije migracije dodaju nove
await migracija();
for (const f of migs.filter((f) => f > MIG)) await db.exec(readFileSync(join(migDir, f), 'utf8'));
ok((await mjere(id.G, stare)) === mjerePrije && ['sudoku.nivoi', 'klikeri.zvjezdice', 'slozi.kombo', 'block-escape.nivoi'].every((x) => mjerePrije.includes(x)), 'vrijednosti svih starih značaka su iste');
await kao(id.G, 'select * from public.sudoku_sync($1::jsonb)', [JSON.stringify(sudokuNivoi)]);
await kao(id.G, 'select public.klikeri_sync($1::jsonb)', [JSON.stringify([{ nivo: 10, zvjezdice: 3, udarci: 2 }])]);
ok(novo(await provjeri(id.G)) === 'klikeri.zvjezdice:1 sudoku.nivoi:1', 'Sudoku i Klikeri i dalje daju bronzu');
ok((await db.query(`select name from public.games where id = 'sevdah'`)).rows[0]?.name === 'Sevdah', 'red u games');

// ---------------------------------------------------------------------------
console.log('usklađivanje');
ok((await sync(id.A, [])) === '', 'bez napretka prazno');
let r = await sync(id.A, [p('b-pjesma', 700), p('a', 1)]);
ok(r === 'a:1 b-pjesma:700', `prvi upis (${JSON.stringify(r)})`);
r = await sync(id.A, [p('a', 400), p('b-pjesma', 650), p('c', 10), p('c', 900), p('c', 30)]);
ok(r === 'a:400 b-pjesma:700 c:900', `ostaje bolji, i kad je pjesma tri puta u pozivu (${JSON.stringify(r)})`);
await db.exec(`update public.sevdah_napredak set updated_at = '2026-01-01T00:00:00Z'`);
const staro = await uBazi(id.A);
await sync(id.A, [p('a', 400), p('c', 5)]);
ok((await uBazi(id.A)) === staro, 'isti i lošiji merak ne mijenjaju ništa, ni updated_at');

console.log('granice i loši podaci');
ok((await sync(id.B, '[{"pjesma":"x","merak":1000.0},{"pjesma":"y","merak":1}]')) === 'x:1000 y:1', 'najmanja i najveća vrijednost prolaze, i pisane kao 1000.0');
const mnogo = (n, od = 0) => Array.from({ length: n }, (_, i) => p(`n${i + od}`, 5));
r = await sync(id.B, mnogo(101));
ok(r.error === 'too_many_pjesme' && r.code === '22023', '101 red: too_many_pjesme');
ok(typeof (await sync(id.B, mnogo(98))) === 'string', 'ukupno 100 pjesama prolazi');
const puna = await uBazi(id.B);
r = await sync(id.B, [p('previse', 9)]);
ok(r.error === 'too_many_pjesme' && (await uBazi(id.B)) === puna, '101. pjesma je odbijena i ništa nije upisano');
const prije = await uBazi(id.A), red = (extra) => [{ ...p('d', 500), ...extra }];
for (const [bad, label] of [
  [null, 'sql null'], ['null', 'json null'], ['5', 'broj'], [{}, 'objekat'], [[null], 'red null'], [[5], 'red je broj'], [[[]], 'red je niz'], [[{}], 'prazan red'],
  ...[null, '2', 'NaN', '', true, [2], { a: 2 }, 0, -1, 1.5, 1001, 32768].map((v) => [red({ merak: v }), `merak = ${JSON.stringify(v)}`]),
  ...['1e400', '1e-400'].map((v) => [JSON.stringify(red({ merak: '#' })).replace('"#"', v), `merak = ${v}`]),
  ...[null, 5, true, '', 'Velika', 'razmak ovdje', 'č', 'a\nb', 'a'.repeat(41), ['a']].map((v) => [red({ pjesma: v }), `pjesma = ${JSON.stringify(v)}`]),
  [[p('e', 1), p('f', 0)], 'jedan loš red među dobrima'],
]) {
  const x = await sync(id.A, bad);
  ok(x.error === 'invalid_pjesme' && x.code === '22023', `odbijeno: ${label}${x.error === 'invalid_pjesme' ? '' : ` (${JSON.stringify(x)})`}`);
}
ok((await uBazi(id.A)) === prije, 'odbijeni pozivi nisu ništa upisali (sve ili ništa)');

// ---------------------------------------------------------------------------
console.log('prava');
r = await sync('', [p('a', 1)]);
ok(r.error === 'not_authenticated' && r.code === '28000', 'bez prijave nema usklađivanja');
const odbijeno = (x) => /permission denied/.test(x.error ?? '');
r = await kao(id.A, 'select distinct user_id from public.sevdah_napredak');
ok(r.rows?.length === 1 && r.rows[0].user_id === id.A, 'igrač čita samo svoje redove');
const prava = async () =>
  odbijeno(await kao(id.A, 'select * from public.sevdah_napredak', [], 'anon')) && odbijeno(await sync(id.A, [], 'anon'))
  && odbijeno(await kao(id.A, 'select * from public._sevdah_mjere($1)', [id.B])) && odbijeno(await kao(id.A, 'select * from public._dostignuca_sve_mjere($1, now())', [id.B]));
ok(await prava(), 'anon ne smije ništa, a privatne funkcije su zatvorene');
for (const [sql, label] of [
  [`insert into public.sevdah_napredak (user_id, pjesma, merak) values ('${id.A}', 'z', 1000)`, 'insert'],
  ['update public.sevdah_napredak set merak = 1000', 'update'], ['delete from public.sevdah_napredak', 'delete'], ['truncate public.sevdah_napredak', 'truncate'],
]) ok(odbijeno(await kao(id.A, sql)), `direktan ${label} je odbijen`);

// ---------------------------------------------------------------------------
console.log('značke');
const spisak = (await db.query(`select * from public.dostignuca_spisak where id like 'sevdah.%' order by redoslijed`)).rows;
const [pj, me] = spisak.map((s) => s.pragovi);
console.log('  ', spisak.map((s) => `${s.redoslijed} ${s.id}:${s.pragovi.join('/')}:${s.izvor}`).join(' '));
ok(spisak.map((s) => `${s.redoslijed}${s.id}${s.izvor}`).join() === '42sevdah.pjesmebaza,43sevdah.merakbaza,44sevdah.bez-dahaigra', 'spisak i redoslijed');
ok((await db.query('select count(*)::integer as n, count(distinct redoslijed)::integer as r from public.dostignuca_spisak')).rows.every((x) => x.n >= 44 && x.r === x.n), 'redoslijed bez duplikata');
const sevdahove = async (sta) => novo(await provjeri(id.C)).split(' ').filter((x) => x.startsWith(sta)).join(' ');
for (let k = 0, n = 0; k < 3; k++) {
  for (; n < pj[k] - 1; n++) await sync(id.C, [p(`p${n}`, 750)]);
  await sync(id.C, [p(`p${n}`, 749)]);
  ok(!(await sevdahove('sevdah.pjesme')), `${pj[k] - 1} pjesama od 75 % i jedna sa 74,9 %: ništa`);
  await sync(id.C, [p(`p${n++}`, 750)]);
  ok((await sevdahove('sevdah.pjesme')) === `sevdah.pjesme:${k + 1}`, `${pj[k]} pjesama od 75 %`);
}
await db.query('delete from public.sevdah_napredak where user_id = $1', [id.C]);
await db.query(`delete from public.dostignuca where user_id = $1 and id like 'sevdah.%'`, [id.C]);
const doZbira = async (z) => { for (let n = 0; z > 0; n++, z -= 1000) await sync(id.C, [p(`p${n}`, Math.min(1000, z))]); };
for (let k = 0; k < 3; k++) {
  await doZbira(me[k] - 1);
  ok(!(await sevdahove('sevdah.merak')), `${me[k] - 1} bodova: ništa`);
  await doZbira(me[k]);
  ok((await sevdahove('sevdah.merak')) === `sevdah.merak:${k + 1}`, `${me[k]} bodova`);
}
const javi = async (v) => (await kao(id.C, 'select public.dostignuca_javi($1::jsonb) as r', [JSON.stringify({ 'sevdah.bez-daha': v })])).rows?.[0].r;
ok(novo(await javi(1)) === 'sevdah.bez-daha:1', 'podvig javlja igra');

// ---------------------------------------------------------------------------
console.log('ponovno pokretanje');
const stanje = async () => JSON.stringify([
  (await db.query('select * from public.sevdah_napredak order by user_id, pjesma')).rows,
  (await db.query('select * from public.dostignuca order by user_id, id, stepen')).rows,
  (await db.query('select * from public.dostignuca_spisak order by redoslijed')).rows,
  (await db.query('select * from public.games order by id')).rows,
]);
const s1 = await stanje();
await migracija();
ok((await stanje()) === s1, 'merak, značke, spisak i igre ostaju isti');
ok(await prava(), 'prava ostaju ista');
await db.query('delete from auth.users where id = $1', [id.C]);
ok((await uBazi(id.C)) === '[]', 'brisanjem naloga nestaje i merak');

console.log(fails ? `\n${fails} neuspjelo` : '\nsve prošlo');
process.exit(fails ? 1 : 0);
