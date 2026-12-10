// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node pobjede.mjs <putanja do repoa>`.
// Test 0025 u PGlite (Supabase stub): get_duel_wins_leaderboard broji samo pobjede na bodove
// (ne predaju, neriješeno, otkazane ni nedovršene partije), dijeli mjesto pri istom broju pobjeda,
// ne otkriva tuđe partije i radi samo za prijavljene.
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

const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
const C = '00000000-0000-0000-0000-00000000000c';
const as = async (uid, sql, params = []) => {
  await db.query(`select set_config('test.uid', $1, false)`, [uid]);
  return (await db.query(sql, params)).rows[0];
};
const duel = async (id) => (await db.query('select * from public.duels where id = $1', [id])).rows[0];
const elapse = (id, ms) =>
  db.query(
    `update public.duels set
       play_from = play_from - make_interval(secs => $2 / 1000.0),
       deadline = deadline - make_interval(secs => $2 / 1000.0)
     where id = $1`,
    [id, ms],
  );
const expire = async (id) => {
  await elapse(id, new Date((await duel(id)).deadline) - Date.now() + 2500);
  await as((await duel(id)).p1, 'select public.duel_sync($1) o', [id]);
};
const toPlayFrom = async (id) => elapse(id, new Date((await duel(id)).play_from) - Date.now() + 50);
const secret = async (id) =>
  (await db.query('select data from public.duel_secrets where duel_id = $1 and stage = 0', [id])).rows[0].data.secret;

const migDir = join(repo, 'supabase/migrations');
const migs = readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort();
for (const f of migs) await db.exec(readFileSync(join(migDir, f), 'utf8'));
// ponovno pokretanje (0029 dodaje i pobjede iz grupa — test grupa.mjs; zadnja verzija liste je u
// 0038, koja preskače skrivene naloge — test skriveni.mjs)
await db.exec(readFileSync(join(migDir, '0025_sestoboj_pobjede.sql'), 'utf8'));
await db.exec(readFileSync(join(migDir, '0029_sestoboj_grupe.sql'), 'utf8'));
await db.exec(readFileSync(join(migDir, '0038_skriveni_nalozi.sql'), 'utf8'));
await db.exec(`
  insert into auth.users values
    ('${A}', 'ana@anesove-igrice.local', '{"username":"ana"}'),
    ('${B}', 'bobo@anesove-igrice.local', '{"username":"bobo"}'),
    ('${C}', 'cica@anesove-igrice.local', '{"username":"cica"}');
  create or replace function public._duel_stages() returns text[] language sql immutable
    set search_path = '' as $$ select array['sifra']::text[] $$;
`);

/** Partija od jedne runde Skocka; domaćin runde je onaj ko je napravi (p1). */
const newDuel = async (host, guest) => {
  const d = (await as(host, 'select public.duel_create() o')).o.duel;
  await as(guest, 'select public.duel_join($1) o', [d.code]);
  await as(host, 'select public.duel_ready($1) o', [d.id]);
  await as(guest, 'select public.duel_ready($1) o', [d.id]);
  await expire(d.id); // generate → play
  await toPlayFrom(d.id);
  return d.id;
};
const finish = async (id) => {
  for (let i = 0; i < 10 && (await duel(id)).status !== 'finished'; i++) await expire(id);
  return duel(id);
};
/** Domaćin pogodi kombinaciju → pobjeda na bodove. */
const winOnPoints = async (host, guest) => {
  const id = await newDuel(host, guest);
  await as(host, 'select public.duel_skocko_guess($1, 0, $2) o', [id, await secret(id)]);
  const d = await finish(id);
  ok(d.winner === host && d.forfeit_by === null, `pobjeda na bodove (${d.p1_score}:${d.p2_score})`);
  return id;
};
const board = (uid, limit = 50) =>
  db
    .query(`select set_config('test.uid', $1, false)`, [uid])
    .then(() => db.query('select * from public.get_duel_wins_leaderboard($1)', [limit]))
    .then((r) => r.rows);
const fmt = (rows) => rows.map((r) => `${r.rank}.${r.username}=${r.wins}`).join(' ');

console.log('partije');
await winOnPoints(A, B);
await winOnPoints(B, A);
await winOnPoints(A, C);
await db.query(`select pg_sleep(0.05)`);
const lastB = await winOnPoints(B, C);

const forfeit = await newDuel(A, C);
await as(A, 'select public.duel_leave($1) o', [forfeit]);
let d = await duel(forfeit);
ok(d.status === 'finished' && d.winner === C && d.forfeit_by === A, 'predaja: C je pobjednik u partiji');

const draw = await finish(await newDuel(C, A));
ok(draw.status === 'finished' && draw.winner === null && draw.p1_score === draw.p2_score, 'neriješeno: nema pobjednika');

const cancelled = (await as(C, 'select public.duel_create() o')).o.duel.id;
await as(C, 'select public.duel_leave($1) o', [cancelled]);
ok((await duel(cancelled)).status === 'cancelled', 'otkazana partija');
const open = await newDuel(C, B);
ok((await duel(open)).status === 'playing', 'nedovršena partija');

console.log('rang-lista');
let rows = await board(C);
ok(fmt(rows) === '1.ana=2 1.bobo=2', `samo pobjede na bodove, isto mjesto pri istom broju (${fmt(rows)})`);
ok(!rows.some((r) => r.user_id === C), 'predaja ne daje pobjedu (cica nema nijednu)');
ok(new Date(rows[0].achieved_at) <= new Date(rows[1].achieved_at), 'ko je prvi stigao do zbira je prvi u listi');
const before = (await duel(lastB)).updated_at.getTime();
for (let i = 0; i < 3; i++) await as(B, 'select public.duel_sync($1) o', [lastB]);
ok((await duel(lastB)).updated_at.getTime() === before && fmt(await board(C)) === fmt(rows), 'ponovni sync ne mijenja ništa');
ok((await board(C, 1)).length === 1 && (await board(C, 0)).length === 1 && (await board(C, 999)).length === 2, 'limit 1..100');
ok((await board('')).length === 0, 'bez prijave nema redova');

console.log('prava');
await db.exec(`set role authenticated`);
await db.query(`select set_config('test.uid', $1, false)`, [C]);
const seen = (await db.query('select p1, p2 from public.duels')).rows;
ok(seen.length > 0 && seen.every((r) => r.p1 === C || r.p2 === C), `igrač i dalje vidi samo svoje partije (${seen.length})`);
ok(fmt((await db.query('select * from public.get_duel_wins_leaderboard(50)')).rows) === fmt(rows), 'prijavljeni smije pozvati funkciju');
await db.exec(`reset role; set role anon`);
let anonErr = '';
try {
  await db.query('select * from public.get_duel_wins_leaderboard(50)');
} catch (e) {
  anonErr = e.message;
}
await db.exec(`reset role`);
ok(/permission denied/.test(anonErr), 'anon ne smije pozvati funkciju');

console.log(fails ? `\n${fails} neuspjelo` : '\nsve prošlo');
process.exit(fails ? 1 : 0);
