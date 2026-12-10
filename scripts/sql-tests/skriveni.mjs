// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node skriveni.mjs <putanja do repoa>`.
// Test 0038 u PGlite (Supabase stub): skriveni nalog nije ni na jednoj rang-listi, partija
// Slagalice sa skrivenim nalogom ne daje pobjedu nikome, get_my_duel_wins i
// get_my_block_escape_furthest vraćaju vrijednost za karticu, a tabelu i pomoćne funkcije
// klijent ne može čitati ni pozvati.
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
const MIG = '0038_skriveni_nalozi.sql';
for (const f of readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort()) await db.exec(readFileSync(join(migDir, f), 'utf8'));

const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
const C = '00000000-0000-0000-0000-00000000000c';
const T = '00000000-0000-0000-0000-00000000000f';
await db.exec(`insert into auth.users values
  ('${A}', 'ana@anesove-igrice.local', '{"username":"ana"}'),
  ('${B}', 'bobo@anesove-igrice.local', '{"username":"bobo"}'),
  ('${C}', 'cica@anesove-igrice.local', '{"username":"cica"}'),
  ('${T}', 'tester@anesove-igrice.local', '{"username":"Tester"}');`);

console.log('migracija');
ok((await db.query('select count(*)::int n from public.skriveni_nalozi')).rows[0].n === 0, 'prvo pokretanje: tester još ne postoji');
await db.exec(readFileSync(join(migDir, MIG), 'utf8')); // ponovno pokretanje sakrije postojećeg testera
let hidden = (await db.query('select user_id from public.skriveni_nalozi')).rows;
ok(hidden.length === 1 && hidden[0].user_id === T, 'ponovno pokretanje sakrije „Tester“ (ime bez obzira na velika slova)');
await db.exec(readFileSync(join(migDir, MIG), 'utf8'));
ok((await db.query('select count(*)::int n from public.skriveni_nalozi')).rows[0].n === 1, 'treće pokretanje ne pravi duplikat');

// Podaci se upisuju direktno (kao vlasnik baze); pravila igara testiraju pobjede.mjs i grupa.mjs.
let codes = 0;
/** Kodovi soba QAAA, QAAB, … (samo slova, bez 0 i 1). */
const nextCode = () => {
  const n = codes++;
  return 'Q' + [100, 10, 1].map((d) => 'ABCDEFGHJK'[Math.floor(n / d) % 10]).join('');
};
const duel = (p1, p2, winner, { forfeit = null, status = 'finished' } = {}) =>
  db.query(
    `insert into public.duels (code, status, p1, p2, p1_name, p2_name, stages, winner, forfeit_by)
     values ($1, $2, $3, $4, 'x', 'y', '{sifra}', $5, $6)`,
    [nextCode(), status, p1, p2, winner, forfeit],
  );
const grupa = (clanovi, winner, { early = false } = {}) =>
  db.query(
    `insert into public.grupe (code, status, owner, clanovi, igraci, winner, ended_early)
     values ($1, 'finished', $2, $3::uuid[], $4::jsonb, $5, $6)`,
    [nextCode(), clanovi[0], `{${clanovi.join(',')}}`, JSON.stringify(clanovi.map((id) => ({ id }))), winner, early],
  );

await db.exec(`insert into public.scores (user_id, game_id, score, duration_ms) values
  ('${A}', 'slozi', 100, 1000), ('${B}', 'slozi', 200, 1000), ('${T}', 'slozi', 300, 1000);`);
await duel(A, B, A); // broji se
await duel(A, T, A); // protiv skrivenog: ne broji se
await duel(T, A, A);
await duel(T, A, T);
await duel(B, A, A, { forfeit: B }); // predaja: ne broji se (0025)
await duel(B, C, B); // broji se
await duel(A, C, A, { status: 'playing' }); // nedovršena: ne broji se
await grupa([A, B, C], A); // broji se
await grupa([A, B, T], B); // skriveni u grupi: ne broji se nikome
await grupa([C, A, B], C, { early: true }); // prekinuta: ne broji se
await db.exec(`insert into public.block_escape_progress (user_id, level_id, stars, points) values
  ('${A}', 'k1-05', 3, 900), ('${A}', 'k2-01', 1, 500), ('${T}', 'k3-10', 2, 700);`);

const call = async (uid, sql, role = 'authenticated') => {
  await db.exec('reset role');
  await db.query(`select set_config('test.uid', $1, false)`, [uid]);
  await db.exec(`set role ${role}`);
  try {
    return { rows: (await db.query(sql)).rows };
  } catch (e) {
    return { error: e.message };
  } finally {
    await db.exec('reset role');
  }
};
const line = (rows, value) => (rows ?? []).map((r) => `${r.rank}.${r.username}=${r[value]}`).join(' ');
const scoresBoard = async (uid = A) => line((await call(uid, `select * from public.get_leaderboard('slozi', 50)`)).rows, 'best_score');
const winsBoard = async (uid = A) => line((await call(uid, 'select * from public.get_duel_wins_leaderboard(50)')).rows, 'wins');
const levelBoard = async (uid = A) => line((await call(uid, 'select * from public.get_block_escape_leaderboard(50)')).rows, 'furthest');
const myWins = async (uid) => Number((await call(uid, 'select public.get_my_duel_wins() v')).rows?.[0]?.v);
const myLevel = async (uid) => Number((await call(uid, 'select public.get_my_block_escape_furthest() v')).rows?.[0]?.v);

console.log('rang-liste bez skrivenog naloga');
let s = await scoresBoard();
ok(s === '1.bobo=200 2.ana=100', `bodovi: tester nije na listi, mjesta se ne preskaču (${s})`);
s = await winsBoard();
ok(s === '1.ana=2 2.bobo=1', `pobjede: ne broje se partije s testerom, predaja ni prekinuta grupa (${s})`);
s = await levelBoard();
ok(s === '1.ana=21', `Block Escape: tester nije na listi (${s})`);
ok((await call('', `select * from public.get_leaderboard('slozi', 50)`)).rows.length === 0, 'bez prijave nema redova');

console.log('vrijednost za karticu');
ok((await myWins(A)) === 2 && (await myWins(B)) === 1 && (await myWins(C)) === 0, 'moje pobjede: ana 2, bobo 1, cica 0');
ok((await myWins(T)) === 0, 'skriveni nalog nema pobjeda');
ok((await myWins('')) === 0, 'bez prijave 0');
ok((await myLevel(A)) === 21 && (await myLevel(B)) === 0, 'moj nivo: k2-01 = 21., bez napretka 0');
ok((await myLevel(T)) === 50, 'skriveni nalog i dalje vidi svoj nivo (k3-10 = 50.)');

console.log('prava');
ok(/permission denied/.test((await call(A, 'select * from public.skriveni_nalozi')).error ?? ''), 'klijent ne vidi ko je skriven');
ok(/permission denied/.test((await call(A, `insert into public.skriveni_nalozi values ('${A}')`)).error ?? ''), 'klijent ne može sakriti nalog');
ok(/permission denied/.test((await call(A, 'select * from public._sestoboj_pobjede()')).error ?? ''), 'klijent ne može pozvati _sestoboj_pobjede');
ok(/permission denied/.test((await call(A, `select public._block_escape_nivo('k1-01')`)).error ?? ''), 'klijent ne može pozvati _block_escape_nivo');
for (const fn of ['get_my_duel_wins()', 'get_my_block_escape_furthest()', 'get_duel_wins_leaderboard(50)', `get_leaderboard('slozi', 50)`]) {
  ok(/permission denied/.test((await call(A, `select * from public.${fn}`, 'anon')).error ?? ''), `anon ne smije: ${fn}`);
}

console.log('vraćanje naloga');
await db.query('delete from public.skriveni_nalozi where user_id = $1', [T]);
s = await scoresBoard();
ok(s === '1.Tester=300 2.bobo=200 3.ana=100', `bodovi: tester se vraća (${s})`);
s = await winsBoard();
ok(s === '1.ana=4 2.bobo=2 3.Tester=1', `pobjede: partije s testerom se opet broje (${s})`);
ok((await myWins(A)) === 4, 'moje pobjede: ana 4');

console.log(fails ? `\n${fails} neuspjelo` : '\nsve prošlo');
process.exit(fails ? 1 : 0);
