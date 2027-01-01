// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node cuvari-carsije.mjs <putanja do repoa>`.
// Test 0040 i 0056 u PGlite (Supabase stub): cuvari_carsije_sync spaja napredak (medalje i pečati se
// samo dodaju, talas se pamti najveći), i za stariju aplikaciju koja pečate ne šalje, odbija loše podatke bez djelimičnog upisa, čuva granicu od 50 mapa, ne
// otkriva tuđi napredak i radi samo za prijavljene. Rang-lista ide po broju medalja i pečata, pa po
// najvećem talasu, bez skrivenih naloga; get_my_cuvari_carsije_bodovi daje vrijednost za karticu. Značka „Pečati“
// na svakom pragu, stare značke, prava i ponovno pokretanje 0056, i to preko napretka upisanog prije nje.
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
  -- kao Supabase: nove tabele i funkcije su otvorene ulogama dok ih migracija ne zatvori
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
`);
const migDir = join(repo, 'supabase/migrations');
const MIG = '0056_cuvari_zadaci.sql';
const migracija = (f) => db.exec(readFileSync(join(migDir, f), 'utf8'));
const migs = readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort();
for (const f of migs.filter((f) => f < MIG)) await migracija(f);
await migracija('0040_cuvari_carsije.sql'); // ponovno pokretanje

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

console.log('napredak od prije 0056');
await sync(D, [red('obala', 'LS', 44)]);
const starRed = async () => JSON.stringify((await db.query(`select map_id, lako, srednje, tesko, talas, updated_at from public.cuvari_carsije_progress where user_id = '${D}'`)).rows);
const prije0056 = await starRed();
for (const f of migs.filter((f) => f >= MIG)) await migracija(f);
await migracija(MIG); // ponovno pokretanje
ok((await starRed()) === prije0056, 'medalje, talas i vrijeme ostaju isti');
ok(JSON.stringify((await sync(D, [])).rows) === '[{"map_id":"obala","lako":true,"srednje":true,"tesko":false,"talas":44,"zadaci":[]}]', 'sync sad vraća i prazne zadatke');
await db.exec(`delete from public.cuvari_carsije_progress where user_id = '${D}'`);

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

console.log('pečati');
const pec = (rows) => (rows ?? []).filter((x) => x.zadaci.length).map((x) => `${x.map_id}:${x.zadaci.join('+')}`).join(' ');
const sp = (map_id, zadaci, med = '', talas = 0) => ({ ...red(map_id, med, talas), zadaci });
const uBazi = async (uid) => JSON.stringify((await db.query('select * from public.cuvari_carsije_progress where user_id = $1 order by map_id', [uid])).rows);
r = await sync(A, [sp('bascarsija', ['roj', 'nane', 'roj'])]);
ok(pec(r.rows) === 'bascarsija:nane+roj' && fmt(r.rows).startsWith('bascarsija:LST/41'), `pečati po abecedi, bez ponavljanja, medalje ostaju (${pec(r.rows)} ${r.error ?? ''})`);
const sPecatima = await uBazi(A);
r = await sync(A, [red('bascarsija', 'L', 2), sp('ferhadija', [])]);
ok(pec(r.rows) === 'bascarsija:nane+roj' && (await uBazi(A)) === sPecatima, 'starija aplikacija (bez zadataka) ne briše pečate, a red se ne mijenja');
await sync(A, [sp('bascarsija', ['nane'])]);
ok((await uBazi(A)) === sPecatima, 'pečat koji već ima ne mijenja ni updated_at');
r = await sync(A, [sp('bascarsija', ['fildzan']), sp('bascarsija', ['nane']), sp('ferhadija', ['suprotno'])]);
ok(pec(r.rows) === 'bascarsija:fildzan+nane+roj ferhadija:suprotno', `drugi uređaj dodaje svoje, i ista mapa dvaput u pozivu (${pec(r.rows)})`);
r = await sync(C, [sp('obala', ['cetiri'])]);
ok(pec(r.rows) === 'obala:cetiri' && fmt(r.rows) === 'obala:/0', 'nova mapa samo s pečatom');
const deset = Array.from({ length: 10 }, (_, i) => `z${i}`);
ok(pec((await sync(C, [sp('obala', deset.slice(0, 9))])).rows).split('+').length === 10, '10 pečata na mapi staje');
const puna = await uBazi(C);
r = await sync(C, [sp('bezistan', ['skupo']), sp('obala', ['jedanaesti'])]);
ok(r.error === 'too_many_zadaci' && (await uBazi(C)) === puna, '11. pečat je odbijen i ništa nije upisano');
r = await sync(C, [sp('bezistan', deset), sp('bezistan', ['jos'])]);
ok(r.error === 'too_many_zadaci' && (await uBazi(C)) === puna, 'ni 11 iz dva reda iste mape');
for (const z of ['nane', null, 5, {}, true, [5], [null], [['a']], ['Nane'], ['a'], ['na ne'], ['č-a'], ['nane\n'], ['a'.repeat(32)], ['roj', ''], [...deset, 'z10']]) {
  const x = await sync(C, [sp('bezistan', ['skupo']), sp('vijecnica', z)]);
  ok(x.error === 'invalid_maps', `odbijeno: zadaci = ${JSON.stringify(z).slice(0, 40)}${x.error === 'invalid_maps' ? '' : ` (${JSON.stringify(x)})`}`);
}
ok((await uBazi(C)) === puna, 'odbijeni pozivi nisu ništa upisali');
await db.exec(`delete from public.cuvari_carsije_progress where user_id = '${C}'; update public.cuvari_carsije_progress set zadaci = '{}' where user_id = '${A}'`);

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
await sync(C, [sp('bascarsija', ['nane', 'roj'])]); // 3 medalje + 2 pečata, talas 12
await sync(D, [sp('bascarsija', ['nane'])]);
const lb2 = ((await board(C)).rows ?? []).map((x) => `${x.rank}.${x.username}:${x.medalje}/${x.talas}`).join(' ');
ok(lb2 === '1.cica:5/12 2.ana:4/999 3.bobo:3/40 4.dado:1/9', `pečati se broje kao medalje (${lb2})`);
ok((await board(A, 'authenticated', 2)).rows?.length === 2, 'granica broja redova');
ok((await board('')).rows?.length === 0, 'bez prijave prazno');
ok(/permission denied/.test((await board(A, 'anon')).error ?? ''), 'anon ne smije pozvati rang-listu');
const moje = async (uid, role) => {
  const x = await kao(uid, 'select public.get_my_cuvari_carsije_bodovi() as b', [], role);
  return x.error ?? x.rows[0].b;
};
ok((await moje(B)) === 3040, `kartica: medalje × 1000 + najveći talas (${await moje(B)})`);
ok((await moje(C)) === 5012, `kartica broji i pečate (${await moje(C)})`);
ok((await moje('00000000-0000-0000-0000-000000000099')) === 0, 'kartica bez napretka: 0');
ok(/permission denied/.test(String(await moje(A, 'anon'))), 'anon ne smije pozvati karticu');

console.log('značka „Pečati“');
const E = '00000000-0000-0000-0000-00000000000e';
await db.exec(`insert into auth.users values ('${E}', 'ema@anesove-igrice.local', '{"username":"ema"}'); update public.dostignuca_postavke set pocetak = now() - interval '1 day'`);
const znacke = async () => {
  const x = await kao(E, 'select public.dostignuca_provjeri() as r');
  return x.error ?? x.rows[0].r.novo.map((z) => `${z.id}:${z.stepen}`).sort().join(' ');
};
const [{ pragovi, redoslijed }] = (await db.query(`select * from public.dostignuca_spisak where id = 'cuvari-carsije.pecati'`)).rows;
ok(pragovi.join() === '5,20,54' && (await db.query('select count(*) as n from public.dostignuca_spisak where redoslijed = $1', [redoslijed])).rows[0].n === 1, `pragovi ${pragovi.join('/')}, svoj redoslijed (${redoslijed})`);
await sync(E, [red('bascarsija', 'L', 30)]);
ok((await znacke()) === 'cuvari-carsije.medalje:1 cuvari-carsije.talas:1', 'stare značke se dobijaju kao i prije');
// po tri pečata na svakoj mapi
const doPecata = (n) => sync(E, Array.from({ length: Math.ceil(n / 3) }, (_, i) => sp(`mapa-${i}`, ['a1', 'a2', 'a3'].slice(0, Math.min(3, n - i * 3)))));
for (const [k, n] of pragovi.entries()) {
  await doPecata(n - 1);
  ok((await znacke()) === '', `${n - 1} pečata: ništa`);
  await doPecata(n);
  ok((await znacke()) === `cuvari-carsije.pecati:${k + 1}`, `${n} pečata: stepen ${k + 1}, a „Čuvar“ broji samo medalje`);
}

console.log('prava i ponovno pokretanje');
const zatvoreno = async () => {
  const o = [];
  for (const f of ['_cuvari_mjere($1)', '_dostignuca_sve_mjere($1, now())']) for (const u of ['anon', 'authenticated']) o.push((await kao(A, `select * from public.${f}`, [B], u)).error);
  for (const f of ['cuvari_carsije_sync(\'[]\')', 'get_cuvari_carsije_leaderboard()', 'get_my_cuvari_carsije_bodovi()']) o.push((await kao(A, `select * from public.${f}`, [], 'anon')).error);
  o.push((await kao(A, `update public.cuvari_carsije_progress set zadaci = '{x1}'`)).error);
  return o.every((x) => /permission denied/.test(x ?? '')) && !(await sync(A, [])).error;
};
ok(await zatvoreno(), 'privatne funkcije su zatvorene, anon ne smije ništa, direktna izmjena pečata odbijena');
const stanje = async () => JSON.stringify([
  (await db.query('select * from public.cuvari_carsije_progress order by user_id, map_id')).rows,
  (await db.query('select * from public.dostignuca order by user_id, id, stepen')).rows,
  (await db.query('select * from public.dostignuca_spisak order by redoslijed, id')).rows,
]);
const s1 = await stanje();
await migracija(MIG);
ok((await stanje()) === s1, 'napredak, značke i spisak ostaju isti');
ok(await zatvoreno(), 'prava ostaju ista');

console.log(fails ? `\n${fails} neuspjelo` : '\nsve prošlo');
process.exit(fails ? 1 : 0);
