// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node bodovi-po-rundama.mjs <putanja do repoa>`.
// Test 0020 u PGlite (Supabase stub): stage_points preko pravih RPC-ova (Skocko, Parovi, kviz s
// negativnim bodovima i skokom na sljedeću rundu, Moj broj), predaja i partija od prije migracije.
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
  create publication supabase_realtime;
`);

const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
const as = async (uid, sql, params = []) => {
  await db.query(`select set_config('test.uid', $1, false)`, [uid]);
  return (await db.query(sql, params)).rows[0];
};
const duel = async (id) => (await db.query('select * from public.duels where id = $1', [id])).rows[0];
const sync = (id) => as(A, 'select public.duel_sync($1) o', [id]);
/** Pomjeri sve rokove unazad (kao da je prošlo `ms` milisekundi). */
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
  await sync(id);
};
const toPlayFrom = async (id) => elapse(id, new Date((await duel(id)).play_from) - Date.now() + 50);
const secretData = async (id, st) =>
  (await db.query('select data from public.duel_secrets where duel_id = $1 and stage = $2', [id, st])).rows[0].data;

const MIG = '0020_stage_points.sql';
const migDir = join(repo, 'supabase/migrations');
const migs = readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort();
const run = (f) => db.exec(readFileSync(join(migDir, f), 'utf8'));
for (const f of migs.filter((f) => f < MIG)) await run(f);
await db.exec(readFileSync(join(repo, 'supabase/seed/parovi_sets.sql'), 'utf8'));
await db.exec(readFileSync(join(repo, 'supabase/seed/kviz_questions.sql'), 'utf8'));
await db.exec(`
  insert into auth.users values
    ('${A}', 'ana@anesove-igrice.local', '{"username":"ana"}'),
    ('${B}', 'bobo@anesove-igrice.local', '{"username":"bobo"}');
`);
const setStages = (list) =>
  db.exec(`create or replace function public._duel_stages() returns text[] language sql immutable
    set search_path = '' as $$ select array[${list.map((s) => `'${s}'`).join(',')}]::text[] $$;`);

const newDuel = async () => {
  const d = (await as(A, 'select public.duel_create() o')).o.duel;
  await as(B, 'select public.duel_join($1) o', [d.code]);
  await as(A, 'select public.duel_ready($1) o', [d.id]);
  await as(B, 'select public.duel_ready($1) o', [d.id]);
  return d.id;
};
/** generate → play, kraj vrtnje. */
const startRound = async (id) => {
  await expire(id);
  await toPlayFrom(id);
  return duel(id);
};
const guess = async (id, st) => {
  const { secret } = await secretData(id, st);
  return as(A, 'select public.duel_skocko_guess($1,$2,$3) o', [id, st, secret]);
};

// --- Partija koja je počela prije migracije ---
await setStages(['sifra', 'sifra']);
const oldId = await newDuel();
await startRound(oldId);
await run(MIG);
for (const f of migs.filter((f) => f > MIG)) await run(f);
console.log('partija od prije migracije');
await guess(oldId, 0);
let d = await duel(oldId);
ok(d.p1_score === 20 && d.stage_points === null, 'bodovi se i dalje računaju, stage_points ostaje NULL');
await as(B, 'select public.duel_leave($1) o', [oldId]);

// --- Nova partija kroz četiri igre ---
console.log('nova partija: Skocko, Parovi, kviz, Moj broj');
await setStages(['sifra', 'parovi', 'kviz', 'broj']);
const id = await newDuel();
ok(JSON.stringify((await duel(id)).stage_points) === '{}', 'na početku {}');
await startRound(id);
const out = (await guess(id, 0)).o.duel;
ok(JSON.stringify(out.stage_points) === '{"0":[20,0]}', `RPC vraća stage_points (${JSON.stringify(out.stage_points)})`);
await expire(id); // pregled → generate runde 1
ok((await duel(id)).stage === 1 && JSON.stringify((await duel(id)).stage_points['0']) === '[20,0]', 'prelaz na novu rundu ne mijenja upisane bodove');

await startRound(id);
const { key } = await secretData(id, 1);
for (let i = 0; i < 8; i++) {
  d = await duel(id);
  const uid = d.stage_data.turn === 'p1' ? A : B;
  await as(uid, 'select public.duel_parovi_pick($1,$2,$3,$4) o', [id, 1, d.stage_data.move, key[d.stage_data.cur]]);
}
d = await duel(id);
ok(d.stage_points['1'].join() === '0,16', `više poteza u rundi se sabira (Parovi ${d.stage_points['1']})`);
await expire(id);

// Kviz: A pogriješi svako pitanje (−30), B preskače; zadnji korak odmah prelazi na rundu 3.
await expire(id); // generate → play (intro)
for (let guard = 0; guard < 60; guard++) {
  d = await duel(id);
  if (d.stage !== 2) break;
  if (d.stage_data?.step === 'ask') {
    const q = d.stage_data.q;
    const c = (await secretData(id, 2)).qs[q].c;
    await as(A, 'select public.duel_kviz_answer($1,$2,$3,$4) o', [id, 2, q, (c + 1) % 4]);
    await as(B, 'select public.duel_kviz_answer($1,$2,$3,$4) o', [id, 2, q, -1]);
    d = await duel(id);
  }
  if (d.stage === 2) await expire(id);
}
d = await duel(id);
ok(d.stage === 3 && d.phase === 'generate', 'kviz je prešao pravo na sljedeću rundu');
ok(d.stage_points['2'].join() === '-30,0', `negativni bodovi pod rundom kviza (${d.stage_points['2']})`);
ok(!('3' in d.stage_points), 'nova runda nema tuđih bodova');

await startRound(id);
await expire(id); // niko nije predao → 0 : 0
await expire(id); // pregled → kraj
d = await duel(id);
ok(d.status === 'finished' && !('3' in d.stage_points), 'runda 0 : 0 nema ključ; partija završena');
const sum = (i) => Object.values(d.stage_points).reduce((s, p) => s + p[i], 0);
ok(sum(0) === d.p1_score && sum(1) === d.p2_score, `zbir po rundama = ukupno (${d.p1_score} : ${d.p2_score})`);

// --- Jedan UPDATE nosi i bodove i prelaz na novu rundu ---
console.log('bodovi i prelaz u istom UPDATE-u, predaja');
const id2 = await newDuel();
await db.query('update public.duels set stage = stage + 1, p1_score = p1_score + 6, p2_score = p2_score - 3 where id = $1', [id2]);
d = await duel(id2);
ok(JSON.stringify(d.stage_points) === '{"0":[6,-3]}', `bodovi idu staroj rundi (${JSON.stringify(d.stage_points)})`);
await as(B, 'select public.duel_leave($1) o', [id2]);
d = await duel(id2);
ok(d.status === 'finished' && d.forfeit_by === B && JSON.stringify(d.stage_points) === '{"0":[6,-3]}', 'predaja čuva bodove po rundama');

// --- Prava ---
const priv = (
  await db.query(`select
    has_function_privilege('authenticated', 'public._duel_track_points()', 'execute') f,
    has_column_privilege('authenticated', 'public.duels', 'stage_points', 'select') s,
    has_column_privilege('authenticated', 'public.duels', 'stage_points', 'update') u,
    has_column_privilege('anon', 'public.duels', 'stage_points', 'select') n`)
).rows[0];
ok(!priv.f && priv.s && !priv.u && !priv.n, 'igrač smije samo čitati stage_points; anon ništa');

console.log(fails ? `\n${fails} PALO` : '\nSVE PROŠLO');
process.exit(fails ? 1 : 0);
