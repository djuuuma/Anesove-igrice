// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node block-escape.mjs <putanja do repoa>`.
// Test 0026 i 0027 u PGlite (Supabase stub): block_escape_sync spaja napredak (veće zvjezdice i bodovi,
// posebno), odbija loše podatke bez djelimičnog upisa, čuva granicu od 500 nivoa, ne otkriva tuđi
// napredak i radi samo za prijavljene. PGlite ima jednu vezu, pa istovremeni pozivi ovdje nisu
// provjereni (savjetodavno zaključavanje to rješava u pravoj bazi).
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
`);
const migDir = join(repo, 'supabase/migrations');
for (const f of readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort()) await db.exec(readFileSync(join(migDir, f), 'utf8'));
await db.exec(readFileSync(join(migDir, '0026_block_escape.sql'), 'utf8')); // ponovno pokretanje
await db.exec(readFileSync(join(migDir, '0027_block_escape_rang_nivoi.sql'), 'utf8'));
await db.exec(readFileSync(join(migDir, '0038_skriveni_nalozi.sql'), 'utf8')); // zadnja verzija rang-liste

const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
await db.exec(`insert into auth.users values
  ('${A}', 'ana@anesove-igrice.local', '{"username":"ana"}'),
  ('${B}', 'bobo@anesove-igrice.local', '{"username":"bobo"}');`);

const sync = async (uid, rows, role = 'authenticated') => {
  await db.exec(`reset role`);
  await db.query(`select set_config('test.uid', $1, false)`, [uid]);
  await db.exec(`set role ${role}`);
  try {
    return { rows: (await db.query('select * from public.block_escape_sync($1::jsonb)', [JSON.stringify(rows)])).rows };
  } catch (e) {
    return { error: e.message };
  } finally {
    await db.exec(`reset role`);
  }
};
const fmt = (rows) => (rows ?? [{ level_id: 'GREŠKA', stars: 0, points: 0 }]).map((r) => `${r.level_id}:${r.stars}/${r.points}`).join(' ');

console.log('osnovno');
ok((await db.query(`select name from public.games where id = 'block-escape'`)).rows[0]?.name === 'Block Escape', 'red u games');
let r = await sync(A, [{ level_id: 'k1-01', stars: 3, points: 700 }, { level_id: 'k1-02', stars: 1, points: 600 }]);
ok(fmt(r.rows) === 'k1-01:3/700 k1-02:1/600', `prvi upis (${fmt(r.rows ?? [])})`);
r = await sync(A, [{ level_id: 'k1-01', stars: 2, points: 900 }, { level_id: 'k1-01', stars: 1, points: 950 }]);
ok(fmt(r.rows) === 'k1-01:3/950 k1-02:1/600', `zvjezdice i bodovi se spajaju posebno, i duplikati u pozivu (${fmt(r.rows ?? [])})`);
r = await sync(A, [{ level_id: 'k1-02', stars: 1, points: 500 }]);
ok(fmt(r.rows) === 'k1-01:3/950 k1-02:1/600', 'slabiji rezultat ne mijenja bolji');
r = await sync(A, []);
ok(fmt(r.rows) === 'k1-01:3/950 k1-02:1/600', 'prazan niz samo čita');
r = await sync(B, []);
ok(r.rows.length === 0, 'drugi igrač ne vidi tuđi napredak');

console.log('loši podaci (sve ili ništa)');
for (const [bad, label] of [
  [[{ level_id: 'k1-03', stars: 4, points: 700 }], 'zvjezdice 4'],
  [[{ level_id: 'k1-03', stars: 2, points: 499 }], 'bodovi ispod 500'],
  [[{ level_id: 'k1-03', stars: 2, points: 1001 }], 'bodovi iznad 1000'],
  [[{ level_id: 'k1-03', stars: 2, points: 700.5 }], 'bodovi s decimalama'],
  [[{ level_id: 'k1-03', stars: '2', points: 700 }], 'zvjezdice kao tekst'],
  [[{ level_id: 'nivo', stars: 2, points: 700 }], 'neispravan nivo'],
  [[{ level_id: 'k1-03', stars: 2 }], 'nedostaju bodovi'],
  [[5], 'red nije objekat'],
  [{ level_id: 'k1-03' }, 'nije niz'],
]) {
  // ispravan red uz loš: ni on se ne smije upisati
  const res = await sync(A, Array.isArray(bad) ? [{ level_id: 'k1-04', stars: 3, points: 1000 }, ...bad] : bad);
  ok(/invalid_results/.test(res.error ?? ''), `odbijeno: ${label}`);
}
r = await sync(A, []);
ok(!fmt(r.rows).includes('k1-04') && !fmt(r.rows).includes('k1-03'), 'odbijen poziv nije ništa upisao');
ok(/too_many_results/.test((await sync(A, Array.from({ length: 501 }, () => ({ level_id: 'k1-01', stars: 1, points: 500 })))).error ?? ''), 'više od 500 redova u pozivu');

console.log('granica od 500 nivoa');
const ids = [];
for (let w = 1; w <= 9 && ids.length < 520; w++) for (let n = 0; n < 100 && ids.length < 520; n++) ids.push(`k${w}-${String(n).padStart(2, '0')}`);
r = await sync(B, ids.slice(0, 500).map((level_id) => ({ level_id, stars: 1, points: 500 })));
ok(r.rows?.length === 500, `500 nivoa staje (${r.rows?.length})`);
r = await sync(B, [{ level_id: ids[510], stars: 1, points: 500 }]);
ok(/too_many_levels/.test(r.error ?? ''), '501. nivo je odbijen');
ok((await sync(B, [])).rows.length === 500, '…i ništa nije upisano');

console.log('prava');
ok(/not_authenticated/.test((await sync('', [])).error ?? ''), 'bez prijave nema poziva');
ok(/permission denied/.test((await sync(A, [], 'anon')).error ?? ''), 'anon ne smije pozvati funkciju');
await db.query(`select set_config('test.uid', $1, false)`, [A]);
await db.exec(`set role authenticated`);
let direct = '';
try { await db.query(`insert into public.block_escape_progress (user_id, level_id, stars, points) values ('${A}', 'k1-05', 3, 1000)`); } catch (e) { direct = e.message; }
const seen = (await db.query('select user_id from public.block_escape_progress')).rows;
await db.exec(`reset role`);
ok(/permission denied/.test(direct), 'direktan upis je odbijen');
ok(seen.length === 2 && seen.every((x) => x.user_id === A), `igrač čita samo svoje redove (${seen.length})`);

console.log('rang-lista po nivou (0027)');
const C = '00000000-0000-0000-0000-00000000000c';
const D = '00000000-0000-0000-0000-00000000000d';
await db.exec(`insert into auth.users values
  ('${C}', 'cica@anesove-igrice.local', '{"username":"cica"}'),
  ('${D}', 'dado@anesove-igrice.local', '{"username":"dado"}');`);
await sync(C, [{ level_id: 'k1-02', stars: 1, points: 600 }]);
await sync(D, [{ level_id: 'k2-01', stars: 1, points: 500 }, { level_id: 'k1-01', stars: 1, points: 500 }]);
const board = async (uid, role = 'authenticated', limit = 50) => {
  await db.exec('reset role');
  await db.query(`select set_config('test.uid', $1, false)`, [uid]);
  await db.exec(`set role ${role}`);
  try {
    return { rows: (await db.query('select * from public.get_block_escape_leaderboard($1)', [limit])).rows };
  } catch (e) {
    return { error: e.message };
  } finally {
    await db.exec('reset role');
  }
};
const lb = await board(C);
const line = (lb.rows ?? []).map((x) => `${x.rank}.${x.username}:${x.furthest}`).join(' ');
ok(line === '1.bobo:179 2.dado:21 3.ana:2 3.cica:2', `poredak po najdaljem nivou, k2-01 = 21., isti nivo dijeli mjesto (${line})`);
ok(lb.rows?.[2]?.username === 'ana' && Number(lb.rows[2].stars) === 4, 'unutar istog nivoa prvo više zvjezdica');
ok((await board(A, 'authenticated', 2)).rows?.length === 2, 'granica broja redova');
ok((await board(A, 'authenticated', 1000)).rows?.length === 4, 'velika granica vraća sve (najviše 100)');
ok((await board('')).rows?.length === 0, 'bez prijave prazno');
ok(/permission denied/.test((await board(A, 'anon')).error ?? ''), 'anon ne smije pozvati rang-listu');

console.log(fails ? `\n${fails} neuspjelo` : '\nsve prošlo');
process.exit(fails ? 1 : 0);
