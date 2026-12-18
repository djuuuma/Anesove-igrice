// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node skocko.mjs <putanja do repoa>` (Node 22.6+ zbog uvoza .ts fajla).
// Test migracija 0001–00NN u PGlite (Supabase stub): Skocko preko RPC-ova — feedback = TS
// feedback, bodovi = TS pointsFor, 7. pokušaj protivnika, istek vremena, tajnost.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const repo = process.argv[2];
const T = await import(pathToFileURL(join(repo, 'src/games/sestoboj/logic/skocko.ts')).href);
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

const migDir = join(repo, 'supabase/migrations');
const migs = readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort();
for (const f of migs) {
  try {
    await db.exec(readFileSync(join(migDir, f), 'utf8'));
  } catch (e) {
    console.log(`migracija ${f} PALA: ${e.message}`);
    process.exit(1);
  }
}
console.log(`migracije ${migs[0].slice(0, 4)}–${migs.at(-1).slice(0, 4)} OK`);

// --- _skocko_feedback / _skocko_points = TS ---
{
  let seed = 11;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed % 6;
  };
  const pairs = Array.from({ length: 3000 }, () => [
    Array.from({ length: 4 }, rnd),
    Array.from({ length: 4 }, rnd),
  ]);
  const rows = (
    await db.query(
      `select (p ->> 0)::int i, public._skocko_feedback(
          array(select jsonb_array_elements_text(p -> 1)::int),
          array(select jsonb_array_elements_text(p -> 2)::int)) f
       from jsonb_array_elements($1::jsonb) p`,
      [JSON.stringify(pairs.map(([a, b], i) => [i, a, b]))],
    )
  ).rows;
  const bad = rows.filter((r) => {
    const t = T.feedback(pairs[r.i][0], pairs[r.i][1]);
    return r.f[0] !== t.red || r.f[1] !== t.yellow;
  });
  ok(rows.length === 3000 && bad.length === 0, `_skocko_feedback = feedback (3000 parova, razlika: ${bad.length})`);
  const pts = (await db.query('select array(select public._skocko_points(a) from generate_series(0, 8) a) p')).rows[0].p;
  ok(JSON.stringify(pts) === JSON.stringify([0, 1, 2, 3, 4, 5, 6, 7, 8].map(T.pointsFor)), `_skocko_points = pointsFor (${pts.join(',')})`);
}

// --- Partija ---
const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
await db.exec(`
  insert into auth.users values
    ('${A}', 'ana@anesove-igrice.local', '{"username":"ana"}'),
    ('${B}', 'bobo@anesove-igrice.local', '{"username":"bobo"}');
  create or replace function public._duel_stages() returns text[] language sql immutable
    set search_path = '' as $$ select array['sifra','sifra']::text[] $$;
`);

const as = async (uid, sql, params = []) => {
  await db.query(`select set_config('test.uid', $1, false)`, [uid]);
  return (await db.query(sql, params)).rows[0];
};
const err = async (uid, sql, params) => {
  try {
    await as(uid, sql, params);
    return '';
  } catch (e) {
    return e.message;
  }
};
const duel = async (id) => (await db.query('select * from public.duels where id = $1', [id])).rows[0];
const secret = async (id, st) => (await db.query('select public._skocko_secret($1, $2) s', [id, st])).rows[0].s;
const guess = (uid, id, st, combo) => as(uid, 'select public.duel_skocko_guess($1,$2,$3) o', [id, st, combo]);
const guessErr = (uid, id, st, combo) => err(uid, 'select public.duel_skocko_guess($1,$2,$3) o', [id, st, combo]);
const sync = (uid, id) => as(uid, 'select public.duel_sync($1) o', [id]);
/** Pomjeri sve rokove unazad (kao da je prošlo `ms` milisekundi). */
const elapse = (id, ms) =>
  db.query(
    `update public.duels set
       play_from = play_from - make_interval(secs => $2 / 1000.0),
       deadline = deadline - make_interval(secs => $2 / 1000.0)
     where id = $1`,
    [id, ms],
  );
/** Prođi do kraja vrtnje / najave (play_from). */
const toPlayFrom = async (id) => {
  const d = await duel(id);
  await elapse(id, new Date(d.play_from) - Date.now() + 50);
};
/** Rok je prošao (uz 2 s milosti). */
const expire = async (id) => {
  const d = await duel(id);
  await elapse(id, new Date(d.deadline) - Date.now() + 2500);
};
/** Kombinacija koja sigurno nije tajna (i daje razne krugove). */
const wrong = (sec, k) => {
  const g = sec.map((v, i) => (v + k + i) % 6);
  return g.join() === sec.join() ? g.map((v) => (v + 1) % 6) : g;
};
const leaks = (sd) => JSON.stringify(sd).includes('secret');

const newDuel = async () => {
  const c = await as(A, 'select public.duel_create() o');
  const id = c.o.duel.id;
  await as(B, 'select public.duel_join($1) o', [c.o.duel.code]);
  await as(A, 'select public.duel_ready($1) o', [id]);
  await as(B, 'select public.duel_ready($1) o', [id]);
  return id;
};
/** generate (auto) → play → kraj vrtnje. */
const startRound = async (id) => {
  let d = await duel(id);
  ok(d.phase === 'generate', 'runda čeka u generate');
  ok(Math.abs(new Date(d.deadline) - new Date(d.updated_at) - 5000) < 50, 'auto start za 5 s (kao Parovi/Kviz)');
  await expire(id);
  d = (await sync(A, id)).o.duel;
  ok(d.phase === 'play' && d.stage_data.type === 'sifra' && d.stage_data.turn === 'host', 'play: Skocko, na potezu domaćin');
  ok(JSON.stringify(d.stage_data.guesses) === '[]' && !leaks(d.stage_data), 'prazna tabla, bez tajne u stage_data');
  ok(Math.abs(new Date(d.deadline) - new Date(d.play_from) - T.HOST_PLAY_MS) < 50, `domaćin ima ${T.HOST_PLAY_MS / 1000} s`);
  return d;
};

console.log('partija 1, runda 1 (domaćin p1 = A): 6 promašaja, B pogodi 7.');
const id = await newDuel();
let d = await startRound(id);
let sec = await secret(id, 0);
ok(sec.length === 4 && sec.every((v) => v >= 0 && v <= 5), `tajna: 4 znaka 0..5 (${sec.join('')})`);
ok((await guessErr(A, id, 0, [0, 1, 2, 3])).includes('too_early'), 'pokušaj tokom vrtnje → too_early');
await toPlayFrom(id);
ok((await guessErr(B, id, 0, [0, 1, 2, 3])).includes('not_your_turn'), 'protivnik ne smije pogađati dok je domaćin na potezu');
ok((await guessErr(A, id, 0, [0, 1, 2])).includes('invalid_answer'), '3 znaka → invalid_answer');
ok((await guessErr(A, id, 0, [0, 1, 2, 6])).includes('invalid_answer'), 'znak 6 → invalid_answer');
ok((await guessErr(A, id, 1, [0, 1, 2, 3])).includes('round_closed'), 'pogrešna runda → round_closed');
ok((await err(A, 'select public.duel_submit($1, 0, $2) o', [id, { combo: [0, 1, 2, 3] }])).includes('invalid_answer'), 'duel_submit odbija Skocko');
for (let k = 0; k < 6; k++) {
  const g = wrong(sec, k);
  d = (await guess(A, id, 0, g)).o.duel;
  const last = d.stage_data.guesses.at(-1);
  const t = T.feedback(sec, g);
  ok(last.by === 'p1' && last.red === t.red && last.yellow === t.yellow && last.combo.join() === g.join(), `pokušaj ${k + 1}: ${g.join('')} → ${last.red} crvena, ${last.yellow} žuta (= TS)`);
}
ok(d.phase === 'play' && d.stage_data.turn === 'opponent' && d.stage_data.guesses.length === 6, '6 promašaja → 7. pokušaj ima protivnik');
ok(Math.abs(new Date(d.play_from) - new Date(d.updated_at) - 3000) < 50, 'najava 3 s');
ok(Math.abs(new Date(d.deadline) - new Date(d.play_from) - T.OPPONENT_PLAY_MS) < 50, `protivnik ima ${T.OPPONENT_PLAY_MS / 1000} s`);
ok(!leaks(d.stage_data), 'tajna i dalje skrivena');
await toPlayFrom(id);
ok((await guessErr(A, id, 0, sec)).includes('not_your_turn'), 'domaćin više ne smije pogađati');
d = (await guess(B, id, 0, sec)).o.duel;
ok(d.phase === 'reveal' && d.stage_result.type === 'sifra', 'pogodak 7. → reveal');
ok(d.stage_result.solved_by === 'p2' && d.stage_result.attempt === 7, 'riješio p2 u 7. pokušaju');
ok(d.stage_result.secret.join() === sec.join(), 'tajna javna tek u stage_result');
ok(d.p1_score === 0 && d.p2_score === 10 && d.stage_result.p2.points === 10, 'protivnik +10');
ok(d.stage_data.guesses.length === 7 && d.stage_data.guesses[6].red === 4, 'zadnji pokušaj upisan u istoj izmjeni');

console.log('partija 1, runda 2 (domaćin p2 = B): pogodak u 3. pokušaju');
await expire(id);
d = (await sync(A, id)).o.duel;
ok(d.stage === 1 && d.phase === 'generate', 'sljedeća runda');
d = await startRound(id);
sec = await secret(id, 1);
await toPlayFrom(id);
ok((await guessErr(A, id, 1, sec)).includes('not_your_turn'), 'p1 nije na potezu u rundi 2');
await guess(B, id, 1, wrong(sec, 1));
await guess(B, id, 1, wrong(sec, 2));
d = (await guess(B, id, 1, sec)).o.duel;
ok(d.phase === 'reveal' && d.stage_result.solved_by === 'p2' && d.stage_result.attempt === 3, 'pogodak u 3. pokušaju');
ok(d.p2_score === 30 && d.stage_result.p2.points === 20 && d.stage_result.p1.points === 0, 'domaćin +20');
await expire(id);
d = (await sync(B, id)).o.duel;
ok(d.status === 'finished' && d.winner === B, 'kraj partije, pobjednik B');

console.log('partija 2: bodovi za 5. i 6. pokušaj');
{
  const id2 = await newDuel();
  await startRound(id2);
  let s = await secret(id2, 0);
  await toPlayFrom(id2);
  for (let k = 0; k < 4; k++) await guess(A, id2, 0, wrong(s, k));
  d = (await guess(A, id2, 0, s)).o.duel;
  ok(d.stage_result.attempt === 5 && d.p1_score === 15, 'pogodak u 5. → 15');
  await expire(id2);
  await sync(A, id2);
  await startRound(id2);
  s = await secret(id2, 1);
  await toPlayFrom(id2);
  for (let k = 0; k < 5; k++) await guess(B, id2, 1, wrong(s, k));
  d = (await guess(B, id2, 1, s)).o.duel;
  ok(d.stage_result.attempt === 6 && d.p2_score === 10 && d.stage_data.turn === 'host', 'pogodak u 6. → 10 (bez 7. pokušaja)');
}

console.log('partija 3: istek vremena');
{
  const id3 = await newDuel();
  await startRound(id3);
  const s = await secret(id3, 0);
  await toPlayFrom(id3);
  await guess(A, id3, 0, wrong(s, 0));
  await guess(A, id3, 0, wrong(s, 1));
  await expire(id3);
  d = (await sync(B, id3)).o.duel;
  ok(d.phase === 'play' && d.stage_data.turn === 'opponent' && d.stage_data.guesses.length === 2, 'domaćinu isteklo vrijeme nakon 2 pokušaja → 7. pokušaj protivnika');
  ok((await guessErr(B, id3, 0, s)).includes('too_early'), 'protivnik čeka najavu');
  await toPlayFrom(id3);
  d = (await guess(B, id3, 0, wrong(s, 3))).o.duel;
  ok(d.phase === 'reveal' && d.stage_result.solved_by === null && d.p1_score === 0 && d.p2_score === 0, 'promašen 7. pokušaj → niko, 0 bodova');
  ok(d.stage_result.secret.join() === s.join(), 'rješenje se pokaže');
  await expire(id3);
  await sync(A, id3);
  await startRound(id3);
  const s2 = await secret(id3, 1);
  await toPlayFrom(id3);
  await expire(id3);
  d = (await sync(A, id3)).o.duel;
  ok(d.stage_data.turn === 'opponent' && d.stage_data.guesses.length === 0, 'domaćin bez ijednog pokušaja → protivnik');
  await toPlayFrom(id3);
  d = (await guess(A, id3, 1, s2)).o.duel;
  ok(d.stage_result.solved_by === 'p1' && d.stage_result.attempt === 7 && d.p1_score === 10, 'protivnik pogodi nakon isteka domaćinu → 7. pokušaj, +10');
  const id4 = await newDuel();
  await startRound(id4);
  await toPlayFrom(id4);
  await expire(id4);
  await sync(A, id4);
  await toPlayFrom(id4);
  await expire(id4);
  d = (await sync(B, id4)).o.duel;
  ok(d.phase === 'reveal' && d.stage_result.solved_by === null, 'i protivniku istekne → reveal bez bodova');
  ok((await guessErr(B, id4, 0, [0, 0, 0, 0])).includes('round_closed'), 'nakon kraja runde → round_closed');
}

console.log('tajnost');
{
  await db.exec(`grant usage on schema public to authenticated; set role authenticated;`);
  let blocked = false;
  try {
    await db.query('select * from public.duel_secrets');
  } catch {
    blocked = true;
  }
  await db.exec('reset role');
  ok(blocked, 'authenticated ne može čitati duel_secrets');
}

console.log(fails ? `\n${fails} PALO` : '\nSVE PROŠLO');
process.exit(fails ? 1 : 0);
