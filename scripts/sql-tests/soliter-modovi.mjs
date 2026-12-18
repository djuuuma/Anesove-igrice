// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node soliter-modovi.mjs <putanja do repoa>`.
// Test 0046 u PGlite (Supabase stub): redovi u `games` za modove „Tri karte“ i „Spider 2 boje“,
// ponovno pokretanje, rezultat prijavljenog igrača za svaki novi mod (strani ključ), lični rekord
// i rang-lista po modu (bez skrivenih naloga), a postojeći modovi se ne mijenjaju.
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
const MIG = '0046_soliter_novi_modovi.sql';
const NEW = { 'soliter-tri': 'Soliter – Tri karte', 'soliter-spider-2': 'Soliter – Spider 2 boje' };
const OLD = { soliter: 'Soliter', 'soliter-spider': 'Soliter – Spider' };
const sorted = (o) => JSON.stringify(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
const names = async () =>
  sorted(Object.fromEntries((await db.query(`select id, name from public.games where id like 'soliter%'`)).rows.map((r) => [r.id, r.name])));

// Sve prije 0046, pa stanje kao u živoj bazi: rezultat u Klasičnom već postoji.
const files = readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort();
ok(files.includes(MIG), `${MIG} postoji`);
for (const f of files.filter((f) => f < MIG)) await db.exec(readFileSync(join(migDir, f), 'utf8'));

const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
const T = '00000000-0000-0000-0000-00000000000f';
await db.exec(`insert into auth.users values
  ('${A}', 'ana@anesove-igrice.local', '{"username":"ana"}'),
  ('${B}', 'bobo@anesove-igrice.local', '{"username":"bobo"}'),
  ('${T}', 'tester@anesove-igrice.local', '{"username":"tester"}');
  insert into public.skriveni_nalozi (user_id) values ('${T}') on conflict do nothing;
  insert into public.scores (user_id, game_id, score, duration_ms) values ('${A}', 'soliter', 2425, 360000);`);

const call = async (uid, sql, params = [], role = 'authenticated') => {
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
const save = (uid, game, score) =>
  call(uid, 'insert into public.scores (game_id, score, duration_ms) values ($1, $2, 1000)', [game, score]);

console.log('prije migracije');
ok(/foreign key|violates/.test((await save(A, 'soliter-tri', 1500)).error ?? ''), 'rezultat novog moda je odbijen');

console.log('migracija');
for (const f of files.filter((f) => f >= MIG)) await db.exec(readFileSync(join(migDir, f), 'utf8'));
let n = await names();
ok(n === sorted({ ...OLD, ...NEW }), `redovi i nazivi (${n})`);
await db.exec(`update public.games set name = 'staro' where id = 'soliter-tri'`);
await db.exec(readFileSync(join(migDir, MIG), 'utf8'));
await db.exec(readFileSync(join(migDir, MIG), 'utf8'));
n = await names();
ok(n === sorted({ ...OLD, ...NEW }), 'ponovno pokretanje: bez duplikata, naziv se vraća');
ok((await db.query(`select count(*)::int c from public.scores where game_id = 'soliter'`)).rows[0].c === 1, 'rezultat Klasičnog je ostao');

console.log('rezultati po modu');
for (const [uid, game, score] of [
  [A, 'soliter-tri', 1500],
  [A, 'soliter-tri', 2100],
  [B, 'soliter-tri', 1800],
  [T, 'soliter-tri', 2800],
  [A, 'soliter-spider-2', 12_000],
  [B, 'soliter-spider-2', 900],
]) {
  const r = await save(uid, game, score);
  ok(!r.error, `upis ${game} ${score} ${r.error ?? ''}`);
}
const board = async (game) =>
  ((await call(A, 'select * from public.get_leaderboard($1, 50)', [game])).rows ?? [])
    .map((r) => `${r.rank}.${r.username}=${r.best_score}`)
    .join(' ');
let s = await board('soliter-tri');
ok(s === '1.ana=2100 2.bobo=1800', `rang-lista Tri karte, bez skrivenog naloga (${s})`);
s = await board('soliter-spider-2');
ok(s === '1.ana=12000 2.bobo=900', `rang-lista Spider 2 boje (${s})`);
s = await board('soliter');
ok(s === '1.ana=2425', `Klasični se nije promijenio (${s})`);
ok((await board('soliter-spider')) === '', 'Spider je i dalje prazan');
const pb = (await call(A, `select game_id, best_score::int b, games_played::int g from public.personal_bests order by game_id`)).rows ?? [];
s = pb.map((r) => `${r.game_id}=${r.b}/${r.g}`).join(' ');
ok(s === 'soliter=2425/1 soliter-spider-2=12000/1 soliter-tri=2100/2', `lični rekordi po modu (${s})`);
ok(/permission denied/.test((await call(A, `insert into public.games (id, name) values ('x', 'x')`)).error ?? ''), 'klijent ne dodaje igre');

console.log(fails ? `\n${fails} neuspjelo` : '\nsve prošlo');
process.exit(fails ? 1 : 0);
