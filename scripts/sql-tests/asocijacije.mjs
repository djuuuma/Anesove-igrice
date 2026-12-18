// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node asocijacije.mjs <putanja do repoa>` (Node 22.6+ zbog uvoza .ts fajla).
// Test migracija 0001–0013 + seed Asocijacija u PGlite (Supabase stub).
// node test.mjs <repo>
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const repo = process.argv[2];
const T = await import(pathToFileURL(join(repo, 'src/games/sestoboj/logic/asocijacije.ts')).href);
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
for (const f of readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort()) {
  try {
    await db.exec(readFileSync(join(migDir, f), 'utf8'));
  } catch (e) {
    console.log(`migracija ${f} PALA: ${e.message}`);
    process.exit(1);
  }
}
console.log('migracije 0001–0013 OK');
await db.exec(readFileSync(join(repo, 'supabase/seed/parovi_sets.sql'), 'utf8'));
const seed = readFileSync(join(repo, 'supabase/seed/asocijacije_sets.sql'), 'utf8');
await db.exec(seed);
await db.exec(seed);
const sets = JSON.parse(readFileSync(join(repo, 'scripts/data/asocijacije.json'), 'utf8'));
ok((await db.query('select count(*)::int n from public.asocijacije_sets')).rows[0].n === sets.length, `seed (dvaput): ${sets.length} asocijacija`);

// --- _asoc_match = matchesAnswer na svim oblicima, poljima i rješenjima drugih kolona ---
let cases = 0;
let diff = [];
const extra = ['', '  ', 'Č', 'đak', 'DŽEZVA', 'dzezva', 'Djed Mraz', 'djedmraz', 'kuće', 'kućica', 'sarajevskog'];
for (const s of sets) {
  const targets = [[s.konacno, ...s.prihvata], ...s.kolone.map((k) => [k.rjesenje, ...k.prihvata])];
  const guesses = new Set([...extra, ...targets.flat(), ...s.kolone.flatMap((k) => k.polja)]);
  for (const g of [...guesses]) {
    guesses.add(g.toUpperCase());
    guesses.add(g + 'a');
    guesses.add(g + 'ima');
    guesses.add(g + 'ovima');
    guesses.add(g.slice(0, -1));
  }
  const gs = [...guesses];
  for (const acc of targets) {
    const rows = (await db.query(
      `select g, public._asoc_match(g, $1::jsonb) m from unnest($2::text[]) g`, [JSON.stringify(acc), gs])).rows;
    for (const r of rows) {
      cases++;
      const ts = T.matchesAnswer(r.g, acc);
      if (ts !== r.m) diff.push(`${r.g} / ${acc[0]}: TS ${ts}, SQL ${r.m}`);
    }
  }
}
ok(diff.length === 0, `_asoc_match = matchesAnswer (${cases} slučajeva)${diff.length ? ': ' + diff.slice(0, 5).join('; ') : ''}`);

// --- Partija ---
const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
await db.exec(`
  insert into auth.users values
    ('${A}', 'ana@anesove-igrice.local', '{"username":"ana"}'),
    ('${B}', 'bobo@anesove-igrice.local', '{"username":"bobo"}');
  create or replace function public._duel_stages() returns text[] language sql immutable
    set search_path = '' as $$ select array['asocijacije','asocijacije']::text[] $$;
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
const secret = async (id, st) => (await db.query('select public._asoc_secret($1, $2) s', [id, st])).rows[0].s;
const openF = (uid, id, st, mv, f) => as(uid, 'select public.duel_asoc_open($1,$2,$3,$4) o', [id, st, mv, f]);
const guessT = (uid, id, st, mv, t, x) => as(uid, 'select public.duel_asoc_guess($1,$2,$3,$4,$5) o', [id, st, mv, t, x]);
const passT = (uid, id, st, mv) => as(uid, 'select public.duel_asoc_pass($1,$2,$3) o', [id, st, mv]);
const startPlay = (id) =>
  db.query(`update public.duels set play_from = now() - interval '1 second' where id = $1`, [id]);
const dlLeft = (d) => new Date(d.deadline) - Date.now();
/** Ponovi isti potez u TS logici i uporedi stanje sa SQL-om. */
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v));
const sameAsTs = (sqlData, tsState, msg) => {
  const a = { ...sqlData };
  delete a.type;
  ok(canon(a) === canon(tsState), msg);
  if (canon(a) !== canon(tsState)) {
    console.log('    SQL', JSON.stringify(a));
    console.log('    TS ', JSON.stringify(tsState));
  }
};

const created = await as(A, 'select public.duel_create() o');
const id = created.o.duel.id;
await as(B, 'select public.duel_join($1) o', [created.o.duel.code]);
await as(A, 'select public.duel_ready($1) o', [id]);
await as(B, 'select public.duel_ready($1) o', [id]);
await as(A, 'select public.duel_generate($1) o', [id]);
let d = await duel(id);
let sd = d.stage_data;
ok(d.phase === 'play' && sd.type === 'asocijacije', 'generisano: faza play, tip asocijacije');
ok(sd.fields.length === 16 && sd.fields.every((f) => f === null) && sd.turn === 'p1' && sd.move === 0, '16 zatvorenih polja, počinje domaćin p1');
const sec = await secret(id, 0);
const raw = sets.find((s) => s.id === sec.set_id);
ok(raw && JSON.stringify(sec.fields) === JSON.stringify(raw.kolone.flatMap((k) => k.polja)), `tajna: polja redom A1..D4 (${sec.set_id})`);
ok(JSON.stringify(sec.final) === JSON.stringify([raw.konacno, ...raw.prihvata]), 'tajna: konačno s oblicima');
ok(!JSON.stringify(sd).includes(raw.kolone[0].polja[0]) && !JSON.stringify(sd).includes(raw.konacno), 'stage_data ne odaje tablu');
ok(new Date(d.deadline) - new Date(d.play_from) === 30000, 'rok prvog poteza = play_from + 30 s');

const SECRET = { fields: sec.fields, cols: sec.cols, final: sec.final };
let ts = T.initialState('p1');
const tsStep = (r) => {
  if (!r) throw new Error('TS potez nije dozvoljen');
  ts = r.state;
  return r;
};

// Prije play_from: ignoriše se.
await openF(A, id, 0, 0, 0);
ok((await duel(id)).stage_data.move === 0, 'potez prije play_from se ignoriše');
await startPlay(id);

ok((await err(B, 'select public.duel_asoc_open($1,$2,$3,$4)', [id, 0, 0, 0])).includes('not_your_turn'), 'protivnik ne smije kad nije na redu');
ok((await err(A, 'select public.duel_asoc_guess($1,$2,$3,$4,$5)', [id, 0, 0, 4, 'x'])).includes('must_open'), 'pogađanje prije otvaranja: must_open');
ok((await err(A, 'select public.duel_asoc_pass($1,$2,$3)', [id, 0, 0])).includes('must_open'), '„Dalje“ prije otvaranja: must_open');
ok((await err(A, 'select public.duel_asoc_open($1,$2,$3,$4)', [id, 0, 0, 16])).includes('invalid_answer'), 'polje van opsega odbijeno');
ok((await err(A, 'select public.duel_submit($1,$2,$3)', [id, 0, { x: 1 }])).includes('invalid_answer'), 'duel_submit ne radi za Asocijacije');

// p1 otvori A1.
const dl0 = (await duel(id)).deadline;
await openF(A, id, 0, 0, 0);
tsStep(T.applyOpen(ts, SECRET, 0));
d = await duel(id);
ok(d.stage_data.fields[0] === sec.fields[0] && d.stage_data.opened, `A1 otvoreno: ${d.stage_data.fields[0]}`);
ok(+new Date(d.deadline) === +new Date(dl0), 'otvaranje ne mijenja rok poteza');
sameAsTs(d.stage_data, ts, 'stanje nakon otvaranja = TS');
await openF(A, id, 0, 0, 1);
ok((await duel(id)).stage_data.move === 1, 'dupli tap (stari move) ignorisan');
ok((await err(A, 'select public.duel_asoc_open($1,$2,$3,$4)', [id, 0, 1, 1])).includes('invalid_answer'), 'drugo otvaranje u potezu odbijeno');
ok((await err(A, 'select public.duel_asoc_guess($1,$2,$3,$4,$5)', [id, 0, 1, 1, 'x'])).includes('invalid_answer'), 'kolona bez otvorenog polja odbijena');
ok((await err(A, 'select public.duel_asoc_guess($1,$2,$3,$4,$5)', [id, 0, 1, 0, 'x'.repeat(31)])).includes('invalid_answer'), 'predug odgovor odbijen');
ok((await err(A, 'select public.duel_asoc_guess($1,$2,$3,$4,$5)', [id, 0, 1, 0, ' !? '])).includes('invalid_answer'), 'prazan odgovor odbijen');

// p1 tačno kolonu A (bez kukica, velikim slovima) → 2+3, nastavlja, rok 20 s.
const colA = T.normalizeAnswer(sec.cols[0][0]).toUpperCase();
await guessT(A, id, 0, 1, 0, colA);
tsStep(T.applyGuess(ts, SECRET, 0, colA));
d = await duel(id);
ok(d.p1_score === 5 && d.stage_data.cols[0]?.pts === 5 && d.stage_data.turn === 'p1', `kolona A tačno (${colA}): +5, p1 nastavlja`);
ok(d.stage_data.fields.slice(0, 4).every((f, i) => f === sec.fields[i]), 'kolona A otvorena cijela');
ok(dlLeft(d) > 18000 && dlLeft(d) <= 20500, `rok nakon tačnog ~20 s (${dlLeft(d)} ms)`);
sameAsTs(d.stage_data, ts, 'stanje nakon tačne kolone = TS');

// p1 pogrešno konačno → p2, rok 30 s, tekst vidljiv.
await guessT(A, id, 0, 2, 4, 'Pogrešno');
tsStep(T.applyGuess(ts, SECRET, 4, 'Pogrešno'));
d = await duel(id);
ok(d.stage_data.turn === 'p2' && d.stage_data.last.text === 'Pogrešno' && d.stage_data.last.ok === false, 'pogrešno konačno: potez prelazi na p2, tekst vidljiv');
ok(dlLeft(d) > 28000 && dlLeft(d) <= 30500, `novi potez ~30 s (${dlLeft(d)} ms)`);
sameAsTs(d.stage_data, ts, 'stanje nakon promašaja = TS');

// p2 otvori B1, Dalje.
await openF(B, id, 0, 3, 4);
tsStep(T.applyOpen(ts, SECRET, 4));
await passT(B, id, 0, 4);
tsStep(T.applyPass(ts));
d = await duel(id);
ok(d.stage_data.turn === 'p1' && d.stage_data.fields[4] === sec.fields[4], 'p2 otvorio B1 i rekao Dalje');
sameAsTs(d.stage_data, ts, 'stanje nakon Dalje = TS');

// Istek p1 bez otvaranja → server otvori nasumično polje, potez p2.
await db.query(`update public.duels set deadline = now() - interval '3 seconds' where id = $1`, [id]);
await as(B, 'select public.duel_sync($1)', [id]);
d = await duel(id);
const opened = d.stage_data.fields.filter(Boolean).length;
ok(d.stage_data.turn === 'p2' && d.stage_data.last.kind === 'timeout' && opened === 6, `istek: otvoreno nasumično polje ${d.stage_data.last.target}, potez p2`);
tsStep(T.applyTimeout(ts, SECRET, d.stage_data.last.target));
sameAsTs(d.stage_data, ts, 'stanje nakon isteka = TS');

// Zakasnio potez → računa se istek.
await db.query(`update public.duels set deadline = now() - interval '3 seconds' where id = $1`, [id]);
const mv = d.stage_data.move;
const free = d.stage_data.fields.findIndex((f) => f === null);
await openF(B, id, 0, mv, free);
d = await duel(id);
ok(d.stage_data.last.kind === 'timeout' && d.stage_data.turn === 'p1', 'zakasnio potez: odrađen istek, ne otvaranje');
tsStep(T.applyTimeout(ts, SECRET, d.stage_data.last.target));
sameAsTs(d.stage_data, ts, 'stanje nakon zakašnjelog poteza = TS');

// Niko 70 s: sustizanje (rokovi -70 → -38 → -6 → +26: tri isteka).
const mv2 = d.stage_data.move;
await db.query(`update public.duels set deadline = now() - interval '70 seconds' where id = $1`, [id]);
await as(A, 'select public.duel_sync($1)', [id]);
d = await duel(id);
ok(d.stage_data.move === mv2 + 3 && new Date(d.deadline) > Date.now(), `sustizanje: 3 isteka odjednom (move ${mv2} → ${d.stage_data.move})`);
ts = { ...d.stage_data };
delete ts.type;

// Otvaraj i govori Dalje dok sva polja nisu otvorena; zatim pokušaji.
while (!T.allOpen(ts)) {
  const who = ts.turn === 'p1' ? A : B;
  const f = ts.fields.findIndex((x) => x === null);
  await openF(who, id, 0, ts.move, f);
  tsStep(T.applyOpen(ts, SECRET, f));
  if (!T.allOpen(ts) || T.mayGuess(ts)) {
    await passT(who, id, 0, ts.move);
    tsStep(T.applyPass(ts));
  }
}
d = await duel(id);
sameAsTs(d.stage_data, ts, 'sva polja otvorena: stanje = TS');
ok(d.stage_data.left.p1 === 2 && d.stage_data.left.p2 === 2, 'svako ima još 2 pokušaja');
ok((await err(d.stage_data.turn === 'p1' ? A : B, 'select public.duel_asoc_open($1,$2,$3,$4)', [id, 0, d.stage_data.move, 0])).includes('invalid_answer'), 'nema više otvaranja');

// Na potezu igrač pogodi kolonu B (2 boda, bez troška), pa promaši.
const who1 = d.stage_data.turn === 'p1' ? A : B;
const before = d.stage_data.turn === 'p1' ? d.p1_score : d.p2_score;
await guessT(who1, id, 0, ts.move, 1, sec.cols[1][0]);
tsStep(T.applyGuess(ts, SECRET, 1, sec.cols[1][0]));
await guessT(who1, id, 0, ts.move, 2, 'nije to');
tsStep(T.applyGuess(ts, SECRET, 2, 'nije to'));
d = await duel(id);
const after = ts.turn === 'p1' ? d.p2_score : d.p1_score;
ok(after === before + 2, 'kolona kad je sve otvoreno: 2 boda');
sameAsTs(d.stage_data, ts, 'pokušaji: stanje = TS');

// Konačno pogađa sljedeći → kraj runde.
const who2 = ts.turn === 'p1' ? A : B;
const finalGuess = sec.final[0];
const expectPts = T.finalPoints(ts);
await guessT(who2, id, 0, ts.move, 4, finalGuess);
tsStep(T.applyGuess(ts, SECRET, 4, finalGuess));
d = await duel(id);
ok(d.phase === 'reveal' && d.stage_result.type === 'asocijacije', 'konačno pogođeno → reveal');
ok(d.stage_data.final.pts === expectPts && expectPts === 5 + 2 + 2, `konačno: 5 + neriješene kolone (${expectPts})`);
ok(JSON.stringify(d.stage_result.fields) === JSON.stringify(sec.fields) && d.stage_result.final === sec.final[0], 'stage_result otkriva tablu');
ok(JSON.stringify(d.stage_result.cols) === JSON.stringify(sec.cols.map((c) => c[0])), 'stage_result: rješenja kolona');
ok(d.stage_result.p1.points === T.roundPoints(ts, 'p1') && d.stage_result.p2.points === T.roundPoints(ts, 'p2'), 'bodovi runde = TS roundPoints');
ok(d.p1_score === T.roundPoints(ts, 'p1') && d.p2_score === T.roundPoints(ts, 'p2'), `ukupni bodovi (${d.p1_score}:${d.p2_score})`);
ok((await err(A, 'select public.duel_asoc_pass($1,$2,$3)', [id, 0, d.stage_data.move])).includes('round_closed'), 'potez nakon kraja odbijen');

// Runda 2: domaćin p2, druga asocijacija; runda bez konačnog (svi isteci) se završi.
await db.query(`update public.duels set deadline = now() - interval '1 second' where id = $1`, [id]);
await as(A, 'select public.duel_sync($1)', [id]);
await as(B, 'select public.duel_generate($1) o', [id]);
d = await duel(id);
ok(d.stage === 1 && d.stage_data.turn === 'p2', 'runda 2: domaćin p2 počinje');
const ids = (await db.query(`select data->>'set_id' s from public.duel_secrets where duel_id = $1 order by stage`, [id])).rows;
ok(ids[0].s !== ids[1].s, `druga asocijacija (${ids[0].s} → ${ids[1].s})`);
const p1Before = d.p1_score;
await db.query(`update public.duels set play_from = now() - interval '1 hour', deadline = now() - interval '1 hour' where id = $1`, [id]);
await as(A, 'select public.duel_sync($1)', [id]);
d = await duel(id);
ok(d.phase === 'reveal' && d.stage_data.move === 20 && d.stage_data.final === null, `svi isteci: runda gotova poslije 20 poteza (${d.stage_data.move})`);
ok(d.stage_result.p1.points === 0 && d.p1_score === p1Before, 'bez pogađanja: 0 bodova');

// Ostale igre i dalje rade.
ok((await db.query(`select public._duel_play_seconds('rijec') r`)).rows[0].r === 60, 'Slagalica i dalje 60 s');
ok((await db.query(`select public._duel_play_seconds('parovi') r`)).rows[0].r === 12, 'Parovi i dalje 12 s');

// RLS i prava.
await db.exec(`set role authenticated`);
for (const t of ['duel_secrets', 'asocijacije_sets']) {
  let denied = false;
  try { await db.query(`select * from public.${t}`); } catch { denied = true; }
  ok(denied, `authenticated ne može čitati ${t}`);
}
for (const fn of [`public._asoc_secret('${id}', 0)`, `public._asoc_match('a', '["a"]')`, `public._asoc_timeout('${id}')`]) {
  let denied = false;
  try { await db.query(`select ${fn}`); } catch { denied = true; }
  ok(denied, `authenticated ne može zvati ${fn.split('(')[0]}`);
}
await db.exec(`reset role`);

console.log(fails ? `\n${fails} PALO` : '\nSVE PROŠLO');
process.exit(fails ? 1 : 0);
