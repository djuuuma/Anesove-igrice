// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node cuvari-carsije.mjs <putanja do repoa>`.
// Test 0040 u PGlite (Supabase stub): cuvari_carsije_sync spaja napredak (medalje se samo dodaju,
// talas se pamti najveći), odbija loše podatke bez djelimičnog upisa, čuva granicu od 50 mapa, ne
// otkriva tuđi napredak i radi samo za prijavljene. Rang-lista ide po broju medalja, pa po
// najvećem talasu, bez skrivenih naloga; get_my_cuvari_carsije_bodovi daje vrijednost za karticu.
// PGlite ima jednu vezu, pa istovremeni pozivi ovdje nisu provjereni (savjetodavno zaključavanje
// to rješava u pravoj bazi).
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
const MIG = '0040_cuvari_carsije.sql';
for (const f of readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort()) await db.exec(readFileSync(join(migDir, f), 'utf8'));
await db.exec(readFileSync(join(migDir, MIG), 'utf8')); // ponovno pokretanje

const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
const C = '00000000-0000-0000-0000-00000000000c';
const D = '00000000-0000-0000-0000-00000000000d';
const T = '00000000-0000-0000-0000-00000000000f';
await db.exec(`insert into auth.users values
  ('${A}', 'ana@anesove-igrice.local', '{"username":"ana"}'),
  ('${B}', 'bobo@anesove-igrice.local', '{"username":"bobo"}'),
  ('${C}', 'cica@anesove-igrice.local', '{"username":"cica"}'),
  ('${D}', 'dado@anesove-igrice.local', '{"username":"dado"}'),
  ('${T}', 'tester@anesove-igrice.local', '{"username":"tester"}');
  insert into public.skriveni_nalozi (user_id) values ('${T}');`);

/** Pozovi funkciju kao igrač `uid` (prazno = neprijavljen) s ulogom `role`. */
const kao = async (uid, sql, params, role = 'authenticated') => {
  await db.exec('reset role');
  await db.query(`select set_config('test.uid', $1, false)`, [uid]);
  await db.exec(`set role ${role}`);
  try {
    return { rows: (await db.query(sql, params)).rows };
  } catch (e) {
    return { error: e.message };
  } finally {
    await db.exec('reset role');
  }
};
const sync = (uid, maps, role) => kao(uid, 'select * from public.cuvari_carsije_sync($1::jsonb)', [JSON.stringify(maps)], role);
const red = (map_id, med = '', talas = 0) =>
  ({ map_id, lako: med.includes('L'), srednje: med.includes('S'), tesko: med.includes('T'), talas });
const fmt = (rows) => (rows ?? []).map((r) => `${r.map_id}:${r.lako ? 'L' : ''}${r.srednje ? 'S' : ''}${r.tesko ? 'T' : ''}/${r.talas}`).join(' ');

console.log('osnovno');
ok((await db.query(`select name from public.games where id = 'cuvari-carsije'`)).rows[0]?.name === 'Čuvari čaršije', 'red u games');
let r = await sync(A, [red('bascarsija', 'L', 30), red('ferhadija', '', 12)]);
ok(fmt(r.rows) === 'bascarsija:L/30 ferhadija:/12', `prvi upis (${fmt(r.rows)} ${r.error ?? ''})`);
r = await sync(A, [red('bascarsija', 'T', 8), red('bascarsija', 'S', 41)]);
ok(fmt(r.rows) === 'bascarsija:LST/41 ferhadija:/12', `medalje se dodaju, talas najveći, i duplikati u pozivu (${fmt(r.rows)})`);
r = await sync(A, [red('bascarsija', '', 3)]);
ok(fmt(r.rows) === 'bascarsija:LST/41 ferhadija:/12', 'stariji uređaj ne briše medalje ni talas');
r = await sync(A, []);
ok(fmt(r.rows) === 'bascarsija:LST/41 ferhadija:/12', 'prazan niz samo čita');
ok((await sync(B, [])).rows?.length === 0, 'drugi igrač ne vidi tuđi napredak');
r = await sync(A, [red('mapa-4', 'L', 999)]);
ok(fmt(r.rows).includes('mapa-4:L/999'), 'nova mapa (iz novije verzije) i talas 999 prolaze');

console.log('loši podaci (sve ili ništa)');
for (const [bad, label] of [
  [[{ ...red('obala'), talas: 1000 }], 'talas preko 999'],
  [[{ ...red('obala'), talas: -1 }], 'negativan talas'],
  [[{ ...red('obala'), talas: 4.5 }], 'talas s decimalama'],
  [[{ ...red('obala'), talas: '4' }], 'talas kao tekst'],
  [[{ ...red('obala'), lako: 1 }], 'medalja kao broj'],
  [[{ map_id: 'obala', lako: true, srednje: false, talas: 3 }], 'nedostaje medalja'],
  [[{ ...red('Obala') }], 'velika slova u mapi'],
  [[{ ...red('o') }], 'prekratka mapa'],
  [[{ ...red('obala; drop table x') }], 'čudna mapa'],
  [[5], 'red nije objekat'],
  [{ map_id: 'obala' }, 'nije niz'],
]) {
  // ispravan red uz loš: ni on se ne smije upisati
  const res = await sync(A, Array.isArray(bad) ? [red('obala', 'LST', 50), ...bad] : bad);
  ok(/invalid_maps/.test(res.error ?? ''), `odbijeno: ${label}`);
}
ok(!fmt((await sync(A, [])).rows).includes('obala'), 'odbijen poziv nije ništa upisao');
ok(/too_many_maps/.test((await sync(A, Array.from({ length: 51 }, () => red('obala', 'L', 1)))).error ?? ''), 'više od 50 redova u pozivu');

console.log('granica od 50 mapa');
const mape = Array.from({ length: 51 }, (_, i) => `m${String(i).padStart(2, '0')}`);
r = await sync(B, mape.slice(0, 50).map((m) => red(m, 'L', 1)));
ok(r.rows?.length === 50, `50 mapa staje (${r.rows?.length})`);
ok(/too_many_maps/.test((await sync(B, [red(mape[50], 'L', 1)])).error ?? ''), '51. mapa je odbijena');
ok((await sync(B, [])).rows?.length === 50, '…i ništa nije upisano');

console.log('prava');
ok(/not_authenticated/.test((await sync('', [])).error ?? ''), 'bez prijave nema poziva');
ok(/permission denied/.test((await sync(A, [], 'anon')).error ?? ''), 'anon ne smije pozvati funkciju');
const direct = await kao(A, `insert into public.cuvari_carsije_progress (user_id, map_id, lako) values ('${A}', 'obala', true)`, []);
ok(/permission denied/.test(direct.error ?? ''), 'direktan upis je odbijen');
const seen = (await kao(A, 'select user_id from public.cuvari_carsije_progress', [])).rows ?? [];
ok(seen.length === 3 && seen.every((x) => x.user_id === A), `igrač čita samo svoje redove (${seen.length})`);

console.log('rang-lista i kartica');
await db.exec(`delete from public.cuvari_carsije_progress where user_id = '${B}'`);
await sync(B, [red('bascarsija', 'LS', 40), red('ferhadija', 'L', 30)]); // 3 medalje, talas 40
await sync(C, [red('bascarsija', 'LST', 12)]); // 3 medalje, talas 12
await sync(D, [red('bascarsija', '', 9)]); // bez medalja, talas 9
await sync(T, [red('bascarsija', 'LST', 999), red('ferhadija', 'LST', 999)]); // skriven
const board = (uid, role, limit = 50) => kao(uid, 'select * from public.get_cuvari_carsije_leaderboard($1)', [limit], role);
const lb = await board(C);
const line = (lb.rows ?? []).map((x) => `${x.rank}.${x.username}:${x.medalje}/${x.talas}`).join(' ');
ok(line === '1.ana:4/999 2.bobo:3/40 3.cica:3/12 4.dado:0/9', `po medaljama, pa talasu, bez skrivenog (${line} ${lb.error ?? ''})`);
ok((await board(A, 'authenticated', 2)).rows?.length === 2, 'granica broja redova');
ok((await board('')).rows?.length === 0, 'bez prijave prazno');
ok(/permission denied/.test((await board(A, 'anon')).error ?? ''), 'anon ne smije pozvati rang-listu');
const moje = async (uid, role) => {
  const x = await kao(uid, 'select public.get_my_cuvari_carsije_bodovi() as b', [], role);
  return x.error ?? x.rows[0].b;
};
ok((await moje(B)) === 3040, `kartica: medalje × 1000 + najveći talas (${await moje(B)})`);
ok((await moje('00000000-0000-0000-0000-000000000099')) === 0, 'kartica bez napretka: 0');
ok(/permission denied/.test(String(await moje(A, 'anon'))), 'anon ne smije pozvati karticu');

console.log(fails ? `\n${fails} neuspjelo` : '\nsve prošlo');
process.exit(fails ? 1 : 0);
