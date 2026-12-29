// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node sudoku.mjs <putanja do repoa>`.
// Test 0052 u PGlite (Supabase stub): sudoku_sync (prvi upis, spajanje zvjezdica i vremena posebno,
// ponavljanje bez promjene, loši podaci bez nepredviđene greške, granice), tuđi redovi i prava,
// rang-lista (izjednačenje, skriveni nalog, granica broja redova), get_my_sudoku, tri značke na svakom
// pragu, stare značke i ponovno pokretanje migracije.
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
const MIG = '0052_sudoku.sql';
const migracija = () => db.exec(readFileSync(join(migDir, MIG), 'utf8'));
const migs = readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort();
for (const f of migs.filter((f) => f < MIG)) await db.exec(readFileSync(join(migDir, f), 'utf8'));

const imena = { A: 'ana', B: 'bobo', C: 'cica', D: 'dino', E: 'eda', F: 'fikret', G: 'goga', T: 'tester' };
const id = Object.fromEntries(Object.keys(imena).map((k, i) => [k, `00000000-0000-0000-0000-0000000000${i + 10}`]));
await db.exec(`insert into auth.users values ${Object.entries(imena)
  .map(([k, n]) => `('${id[k]}', '${n}@anesove-igrice.local', '{"username":"${n}"}')`)
  .join(',')};
  insert into public.skriveni_nalozi (user_id) values ('${id.T}');`);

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
/** `r` je niz ili gotov JSON tekst; vraća „nivo:zvjezdice:ms …“ ili { error, code }. */
const sync = async (uid, r, role) => {
  const x = await kao(uid, 'select * from public.sudoku_sync($1::jsonb)',
    [typeof r === 'string' || r === null ? r : JSON.stringify(r)], role);
  return x.rows ? x.rows.map((n) => `${n.nivo}:${n.zvjezdice}:${n.ms}`).join(' ') : x;
};
const n = (nivo, zvjezdice, ms) => ({ nivo, zvjezdice, ms });
const uBazi = async (uid) =>
  JSON.stringify((await db.query('select * from public.sudoku_napredak where user_id = $1 order by nivo', [uid])).rows);
const provjeri = async (uid) => (await kao(uid, 'select public.dostignuca_provjeri() as r')).rows?.[0].r;
const novo = (r) => (r?.novo ?? []).map((x) => `${x.id}:${x.stepen}`).sort().join(' ');

// ---------------------------------------------------------------------------
console.log('stare značke prije i poslije migracije');
await db.exec('update public.dostignuca_postavke set pocetak = now()');
const beNivoi = Array.from({ length: 20 }, (_, i) => ({ level_id: `k1-${String(i + 1).padStart(2, '0')}`, stars: 3, points: 900 }));
await kao(id.G, 'select * from public.block_escape_sync($1::jsonb)', [JSON.stringify(beNivoi.slice(0, 19))]);
await kao(id.G, `insert into public.scores (game_id, score, duration_ms) values ('slozi', 12000, 60000)`);
await kao(id.G, 'select public.dostignuca_javi($1::jsonb)', [JSON.stringify({ 'slozi.kombo': 3 })]);
const mjere = async (uid) =>
  JSON.stringify((await db.query(
    `select m.id, m.vrijednost from public._dostignuca_sve_mjere($1, public._dostignuca_pocetak($1)) m
     join public.dostignuca_spisak s on s.id = m.id and s.redoslijed < 36 order by m.id`, [uid])).rows);
const otkljucano = async (uid) =>
  JSON.stringify((await db.query('select * from public.dostignuca where user_id = $1 order by id, stepen', [uid])).rows);
const mjerePrije = await mjere(id.G);
const otkljucanoPrije = await otkljucano(id.G);
await migracija();
for (const f of migs.filter((f) => f > MIG)) await db.exec(readFileSync(join(migDir, f), 'utf8'));
ok((await mjere(id.G)) === mjerePrije && mjerePrije.includes('block-escape.nivoi') && mjerePrije.includes('slozi.kombo'),
  'vrijednosti svih starih značaka su iste');
let p = await provjeri(id.G);
ok(p.novo.length === 0 && (await otkljucano(id.G)) === otkljucanoPrije, 'ništa novo, otključane ostaju');
await kao(id.G, 'select * from public.block_escape_sync($1::jsonb)', [JSON.stringify(beNivoi)]);
ok(novo(await provjeri(id.G)) === 'block-escape.nivoi:1', '20. nivo Block Escapea: bronza Putnika (izvor baza)');
p = (await kao(id.G, 'select public.dostignuca_javi($1::jsonb) as r', [JSON.stringify({ 'slozi.kombo': 5 })])).rows?.[0].r;
ok(novo(p) === 'slozi.kombo:2', `kombo 5: srebro (izvor igra) (${novo(p)})`);
ok((await db.query(`select name from public.games where id = 'sudoku'`)).rows[0]?.name === 'Sudoku', 'red u games');

// ---------------------------------------------------------------------------
console.log('usklađivanje');
ok((await sync(id.A, [])) === '', 'prazan niz bez napretka: prazno');
let r = await sync(id.A, [n(3, 2, 90_000), n(1, 1, 60_000)]);
ok(r === '1:1:60000 3:2:90000', `prvi upis, poredano po nivou (${JSON.stringify(r)})`);
r = await sync(id.A, [n(1, 3, 70_000)]);
ok(r === '1:3:60000 3:2:90000', `više zvjezdica, sporije: ostaje kraće vrijeme (${JSON.stringify(r)})`);
r = await sync(id.A, [n(3, 1, 80_000)]);
ok(r === '1:3:60000 3:2:80000', `manje zvjezdica, brže: ostaje više zvjezdica (${JSON.stringify(r)})`);
r = await sync(id.A, [n(2, 1, 50_000), n(2, 3, 55_000), n(2, 2, 40_000)]);
ok(r === '1:3:60000 2:3:40000 3:2:80000', `isti nivo tri puta u pozivu: najbolje od svakog (${JSON.stringify(r)})`);

await db.exec(`update public.sudoku_napredak set updated_at = '2026-01-01T00:00:00Z'`);
const staro = await uBazi(id.A);
r = await sync(id.A, [n(1, 3, 60_000), n(2, 3, 40_000), n(3, 2, 80_000)]);
ok(r === '1:3:60000 2:3:40000 3:2:80000' && (await uBazi(id.A)) === staro, 'ponovljen poziv ne mijenja ništa, ni updated_at');
await sync(id.A, [n(1, 1, 99_000), n(3, 2, 80_001)]);
ok((await uBazi(id.A)) === staro, 'lošiji rezultat ne mijenja ništa, ni updated_at');
ok((await sync(id.A, [])) === '1:3:60000 2:3:40000 3:2:80000' && (await uBazi(id.A)) === staro, 'prazan niz samo čita');
await sync(id.A, [n(1, 3, 59_999), n(2, 3, 40_000)]);
const vremena = (await db.query(`select nivo, updated_at > '2026-06-01' as nov from public.sudoku_napredak where user_id = $1 order by nivo`, [id.A])).rows;
ok(vremena.map((x) => x.nov).join() === 'true,false,false', 'updated_at se mijenja samo na popravljenom nivou');

console.log('granice');
ok((await sync(id.B, [n(1, 1, 1), n(20, 3, 86_400_000)])) === '1:1:1 20:3:86400000', 'najmanje i najveće vrijednosti prolaze');
ok((await sync(id.B, '[{"nivo":2.0,"zvjezdice":3.0,"ms":5.0e3}]')) === '1:1:1 2:3:5000 20:3:86400000', 'cijeli brojevi pisani kao 2.0 i 5.0e3 prolaze');
ok((await sync(id.B, Array.from({ length: 100 }, () => n(2, 3, 5000)))) === '1:1:1 2:3:5000 20:3:86400000', '100 redova prolazi');
r = await sync(id.B, Array.from({ length: 101 }, () => n(2, 3, 5000)));
ok(r.error === 'too_many_rezultati' && r.code === '22023', '101 red: too_many_rezultati');

console.log('loši podaci');
const prije = await uBazi(id.A);
const red = (extra) => [{ ...n(5, 2, 1000), ...extra }];
for (const [bad, label] of [
  [null, 'sql null'],
  ['null', 'json null'],
  ['5', 'broj'],
  ['true', 'true'],
  ['"tekst"', 'tekst'],
  [{}, 'objekat'],
  [n(5, 2, 1000), 'objekat umjesto niza'],
  [[null], 'red null'],
  [[5], 'red je broj'],
  [['nivo'], 'red je tekst'],
  [[true], 'red je true'],
  [[[]], 'red je niz'],
  [[[n(5, 2, 1000)]], 'niz u nizu'],
  [[{}], 'prazan red'],
  [[{ zvjezdice: 2, ms: 1000 }], 'nema nivo'],
  [[{ nivo: 5, ms: 1000 }], 'nema zvjezdice'],
  [[{ nivo: 5, zvjezdice: 2 }], 'nema ms'],
  ...['nivo', 'zvjezdice', 'ms'].flatMap((k) => [
    [red({ [k]: null }), `${k} = null`],
    [red({ [k]: '2' }), `${k} kao tekst`],
    [red({ [k]: 'NaN' }), `${k} = "NaN"`],
    [red({ [k]: 'Infinity' }), `${k} = "Infinity"`],
    [red({ [k]: '' }), `${k} = ""`],
    [red({ [k]: true }), `${k} = true`],
    [red({ [k]: [2] }), `${k} kao niz`],
    [red({ [k]: { a: 2 } }), `${k} kao objekat`],
    [red({ [k]: 0 }), `${k} = 0`],
    [red({ [k]: -1 }), `${k} = -1`],
    [red({ [k]: 1.5 }), `${k} = 1.5`],
    [JSON.stringify(red({ [k]: '#' })).replace('"#"', '1e400'), `${k} = 1e400`],
    [JSON.stringify(red({ [k]: '#' })).replace('"#"', '-1e400'), `${k} = -1e400`],
    [JSON.stringify(red({ [k]: '#' })).replace('"#"', '1e-400'), `${k} = 1e-400`],
    [JSON.stringify(red({ [k]: '#' })).replace('"#"', '1.00000000000000000000000001'), `${k} jedva iznad 1`],
  ]),
  [red({ nivo: 21 }), 'nivo = 21'],
  [red({ nivo: 32768 }), 'nivo preko smallint'],
  [red({ zvjezdice: 4 }), 'zvjezdice = 4'],
  [red({ zvjezdice: 65537 }), 'zvjezdice preko smallint'],
  [red({ ms: 86_400_001 }), 'ms preko 24 sata'],
  [red({ ms: 2_147_483_648 }), 'ms preko integer'],
  [[n(4, 3, 1000), n(5, 2, 1000), n(6, 4, 1000)], 'jedan loš red među dobrima'],
]) {
  const x = await sync(id.A, bad);
  ok(x.error === 'invalid_rezultati' && x.code === '22023', `odbijeno: ${label}${x.error === 'invalid_rezultati' ? '' : ` (${JSON.stringify(x)})`}`);
}
ok((await uBazi(id.A)) === prije, 'odbijeni pozivi nisu ništa upisali (sve ili ništa)');

// ---------------------------------------------------------------------------
console.log('prava');
r = await sync('', [n(1, 3, 1000)]);
ok(r.error === 'not_authenticated' && r.code === '28000', 'bez prijave nema usklađivanja');
const vidi = (uid, role) => kao(uid, 'select distinct user_id from public.sudoku_napredak', [], role);
r = await vidi(id.A);
ok(r.rows?.length === 1 && r.rows[0].user_id === id.A, 'igrač čita samo svoje redove');
ok((await kao(id.A, 'select * from public.sudoku_napredak where user_id = $1', [id.B])).rows?.length === 0, 'tuđi redovi se ne vide ni kad se traže');
ok((await vidi('')).rows?.length === 0, 'bez prijave prazno');
const odbijeno = (x) => /permission denied/.test(x.error ?? '');
const anonOdbijen = async () =>
  odbijeno(await vidi(id.A, 'anon')) && odbijeno(await sync(id.A, [], 'anon'))
  && odbijeno(await kao(id.A, 'select * from public.get_sudoku_leaderboard()', [], 'anon'))
  && odbijeno(await kao(id.A, 'select public.get_my_sudoku()', [], 'anon'));
ok(await anonOdbijen(), 'anon ne smije čitati tabelu ni pozvati nijednu funkciju');
const direktno = [
  [`insert into public.sudoku_napredak (user_id, nivo, zvjezdice, ms) values ('${id.A}', 9, 3, 1)`, 'insert'],
  ['update public.sudoku_napredak set ms = 1', 'update'],
  ['delete from public.sudoku_napredak', 'delete'],
  ['truncate public.sudoku_napredak', 'truncate'],
];
for (const [sql, label] of direktno) ok(odbijeno(await kao(id.A, sql)), `direktan ${label} je odbijen`);
const privatneOdbijene = async () =>
  odbijeno(await kao(id.A, 'select * from public._sudoku_mjere($1)', [id.B]))
  && odbijeno(await kao(id.A, 'select * from public._dostignuca_sve_mjere($1, now())', [id.B]));
ok(await privatneOdbijene(), 'privatne funkcije su zatvorene');

// ---------------------------------------------------------------------------
console.log('rang-lista');
await db.exec('delete from public.sudoku_napredak');
const upisi = async (uid, redovi, kad) => {
  await sync(uid, redovi);
  await db.query('update public.sudoku_napredak set updated_at = $2 where user_id = $1', [uid, kad]);
};
await upisi(id.A, [n(1, 3, 1000), n(2, 3, 1000)], '2026-12-01');
await upisi(id.B, [n(1, 2, 90_000), n(2, 2, 90_000), n(3, 2, 90_000)], '2026-12-02');
await upisi(id.D, [n(4, 2, 20_000), n(5, 2, 20_000), n(6, 2, 20_000)], '2026-12-04');
await upisi(id.C, [n(1, 2, 10_000), n(2, 2, 20_000), n(3, 2, 30_000)], '2026-12-03');
await upisi(id.E, [n(1, 3, 500_000), n(2, 3, 500_000), n(3, 1, 500_000)], '2026-12-05');
await upisi(id.T, Array.from({ length: 20 }, (_, i) => n(i + 1, 3, 1000)), '2026-12-01');
const lista = async (uid, limit) =>
  (await kao(uid, limit === undefined ? 'select * from public.get_sudoku_leaderboard()' : `select * from public.get_sudoku_leaderboard(${limit})`)).rows;
let l = await lista(id.A);
ok(Object.keys(l[0]).join() === 'rank,user_id,username,zvjezdice,ms,achieved_at', 'kolone po dogovoru');
const redom = l.map((x) => `${x.rank}.${x.username}:${x.zvjezdice}:${x.ms}`).join(' ');
ok(redom === '1.eda:7:1500000 2.cica:6:60000 2.dino:6:60000 4.bobo:6:270000 5.ana:6:2000', `poredak (${redom})`);
ok(l[4].username === 'ana', 'iste zvjezdice iz manje nivoa su ispod, iako je zbir vremena kraći');
ok(l[1].rank === l[2].rank && l[1].username === 'cica', 'potpuno izjednačeni dijele mjesto, raniji je prvi');
ok(!l.some((x) => x.username === 'tester') && !(await lista(id.T)).some((x) => x.username === 'tester'), 'skriveni nalog nije na listi, ni kad je sam gleda');
ok(!l.some((x) => x.username === 'fikret'), 'bez napretka nema na listi');
ok((await lista('')).length === 0, 'bez prijave prazno');
await db.exec(`
  insert into auth.users
  select ('10000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid, 'igrac' || i || '@anesove-igrice.local',
         jsonb_build_object('username', 'igrac' || i)
  from generate_series(1, 120) i;
  insert into public.sudoku_napredak (user_id, nivo, zvjezdice, ms)
  select ('10000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid, 1, 1, 1000 + i from generate_series(1, 120) i;`);
const duzine = [];
for (const x of [undefined, 'null', 3, 100, 1000, 0, -5]) duzine.push((await lista(id.A, x)).length);
ok(duzine.join() === '50,50,3,100,100,1,1', `broj redova: podrazumijevano 50, granice 1–100 (${duzine.join()})`);

console.log('get_my_sudoku');
const moje = async (uid) => (await kao(uid, 'select public.get_my_sudoku() as z')).rows?.[0].z;
ok((await moje(id.E)) === 7 && (await moje(id.T)) === 60, 'zbir mojih zvjezdica (i skriveni vidi svoje)');
ok((await moje(id.F)) === 0 && (await moje('')) === 0, 'bez napretka i bez prijave 0');

// ---------------------------------------------------------------------------
console.log('značke');
const spisak = (await db.query(`select * from public.dostignuca_spisak where id like 'sudoku.%' order by redoslijed`)).rows;
const line = spisak.map((s) => `${s.redoslijed} ${s.id}:${s.pragovi.join('/')}`).join(' ');
ok(line === '36 sudoku.nivoi:5/10/20 37 sudoku.zvjezdice:20/40/60 38 sudoku.podvig:1'
  && spisak.every((s) => s.izvor === 'baza' && s.granica === null && !s.tajna && !s.manje), line);
ok((await db.query('select count(*)::integer as n, count(distinct redoslijed)::integer as r from public.dostignuca_spisak')).rows.every((x) => x.n >= 38 && x.r === x.n), 'spisak ima bar 38 znački, redoslijed bez duplikata');
ok(!(await db.query('select igre from public.dostignuca_postavke')).rows[0].igre.includes('sudoku'), '„Svestrani“ i dalje ne traži Sudoku');

ok(novo(await provjeri(id.F)) === '', 'bez napretka ništa');
/** Upiše nivoe sa starim vremenom (napredak se broji bez obzira na početak) i vrati nove stepene. */
const korak = async (redovi, ocekivano, label) => {
  await upisi(id.F, redovi, '2026-01-01');
  const x = novo(await provjeri(id.F));
  ok(x === ocekivano, `${label}: ${x || 'ništa'}`);
};
const isti = (od, doo, z) => Array.from({ length: doo - od + 1 }, (_, i) => n(od + i, z, 1000));
await korak(isti(1, 4, 3), '', '4 nivoa');
await korak(isti(5, 5, 3), 'sudoku.nivoi:1', '5 nivoa');
await korak([n(6, 3, 1000), n(7, 1, 1000)], '', '19 zvjezdica');
await korak(isti(7, 7, 2), 'sudoku.zvjezdice:1', '20 zvjezdica');
await korak(isti(8, 9, 1), '', '9 nivoa');
await korak(isti(10, 10, 1), 'sudoku.nivoi:2', '10 nivoa');
await korak([...isti(11, 15, 3), n(16, 1, 1000)], '', '39 zvjezdica');
await korak(isti(16, 16, 2), 'sudoku.zvjezdice:2', '40 zvjezdica');
await korak(isti(17, 19, 3), '', '19 nivoa');
await korak(isti(20, 20, 2), 'sudoku.nivoi:3', '20 nivoa, zadnji s 2 zvjezdice (nije podvig)');
await korak(isti(1, 19, 3), '', '59 zvjezdica, zadnji nivo i dalje 2');
await korak(isti(20, 20, 3), 'sudoku.podvig:1 sudoku.zvjezdice:3', 'nivo 20 s 3 zvjezdice');
p = await provjeri(id.F);
ok(p.novo.length === 0 && p.bodovi === 195, `sve tri značke = 195 bodova (${p.bodovi}), ponovna provjera ništa ne dodaje`);
await sync(id.C, [n(20, 3, 1000)]);
ok(novo(await provjeri(id.C)) === 'sudoku.podvig:1', 'podvig ne traži ostale nivoe');
await sync(id.D, [n(19, 3, 1000), n(20, 1, 1000)]);
ok(!novo(await provjeri(id.D)).includes('podvig'), 'nivo 19 s 3 i nivo 20 s 1 zvjezdicom nisu podvig');
const prof = (await kao(id.A, `select public.profil('fikret') as p`)).rows[0].p;
ok(prof.mjere['sudoku.nivoi'] === 20 && prof.mjere['sudoku.zvjezdice'] === 60 && prof.mjere['sudoku.podvig'] === 1 && prof.spisak.length >= 38,
  'profil: vrijednosti za trake i spisak');

// ---------------------------------------------------------------------------
console.log('ponovno pokretanje');
const stanje = async () => JSON.stringify([
  (await db.query('select * from public.sudoku_napredak order by user_id, nivo')).rows,
  (await db.query('select * from public.dostignuca order by user_id, id, stepen')).rows,
  (await db.query('select * from public.dostignuca_spisak order by redoslijed')).rows,
  (await db.query('select * from public.games order by id')).rows,
]);
const s1 = await stanje();
await migracija();
ok((await stanje()) === s1, 'napredak, značke, spisak i igre ostaju isti');
ok((await anonOdbijen()) && (await privatneOdbijene()) && odbijeno(await kao(id.A, direktno[0][0])), 'prava ostaju ista');
ok((await sync(id.A, [n(1, 3, 900)])) === '1:3:900 2:3:1000' && (await provjeri(id.F)).bodovi === 195, 'usklađivanje i značke rade i poslije');
await db.query('delete from auth.users where id = $1', [id.F]);
ok((await uBazi(id.F)) === '[]', 'brisanjem naloga nestaje i napredak');

console.log(fails ? `\n${fails} neuspjelo` : '\nsve prošlo');
process.exit(fails ? 1 : 0);
