// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node grupa-skocko.mjs <putanja do repoa>` (Node 22.6+ zbog uvoza .ts fajla).
// Test 0032/0033 u PGlite (Supabase stub): Skocko u grupnoj igri — ista tajna za sve, svako
// svoja tabla, krugovi = TS feedback, bodovi = TS pointsFor, tajnost tuđih pokušaja dok runda
// traje, grupa_moje, rano zatvaranje kad svi završe, rok, izlazak igrača, prelaz, prava.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const repo = process.argv[2];
const S = await import(pathToFileURL(join(repo, 'src/games/sestoboj/logic/skocko.ts')).href);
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
const migs = readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort();
for (const f of migs) {
  try {
    await db.exec(readFileSync(join(migDir, f), 'utf8'));
  } catch (e) {
    console.log(`migracija ${f} PALA: ${e.message}`);
    process.exit(1);
  }
}
// ponovno pokretanje
await db.exec(readFileSync(join(migDir, '0032_sestoboj_grupa_skocko.sql'), 'utf8'));
await db.exec(readFileSync(join(migDir, '0033_sestoboj_grupa_skocko_on.sql'), 'utf8'));
console.log(`migracije ${migs[0].slice(0, 4)}–${migs.at(-1).slice(0, 4)} OK (0032/0033 dvaput)`);

// --- Partija ---
const U = (c) => `00000000-0000-0000-0000-00000000000${c}`;
const [A, B, C, D, E] = ['a', 'b', 'c', 'd', 'e'].map(U);
const names = { [A]: 'ana', [B]: 'bobo', [C]: 'cica', [D]: 'dado', [E]: 'eso' };
for (const [id, n] of Object.entries(names)) {
  await db.query(`insert into auth.users values ($1, $2, $3)`, [id, `${n}@anesove-igrice.local`, { username: n }]);
}
const call = async (uid, sql, params = []) => {
  await db.query(`select set_config('test.uid', $1, false)`, [uid]);
  return (await db.query(sql, params)).rows[0]?.o;
};
const err = async (uid, sql, params = []) => {
  try {
    await call(uid, sql, params);
    return '';
  } catch (e) {
    return e.message;
  }
};
const row = async (id) => (await db.query('select * from public.grupe where id = $1', [id])).rows[0];
const secretOf = async (id, stage) =>
  (await db.query('select data from public.grupa_secrets where grupa_id = $1 and stage = $2', [id, stage])).rows[0]?.data
    ?.secret;
const shift = (id, ms) =>
  db.query(
    `update public.grupe set
       play_from = play_from - make_interval(secs => $2 / 1000.0),
       deadline = deadline - make_interval(secs => $2 / 1000.0)
     where id = $1`,
    [id, ms],
  );
/** Istekne rok trenutne faze (+ ms) i osnivač pozove sync. */
const expire = async (id, extra = 600) => {
  const g = await row(id);
  await shift(id, new Date(g.deadline) - Date.now() + extra);
  await call(g.owner, 'select public.grupa_sync($1) o', [id]);
  return row(id);
};
/** Kraj vrtnje: može se pogađati. */
const startPlay = (id) => db.query(`update public.grupe set play_from = now() - interval '1 second' where id = $1`, [id]);
const guess = (uid, id, stage, combo) => call(uid, 'select public.grupa_skocko_guess($1, $2, $3) o', [id, stage, combo]);
const guessErr = (uid, id, stage, combo) => err(uid, 'select public.grupa_skocko_guess($1, $2, $3) o', [id, stage, combo]);
const moje = (uid, id) => call(uid, 'select public.grupa_moje($1) o', [id]);
/** Pogrešna kombinacija (k-to mjesto promijenjeno). */
const wrong = (sec, k = 0) => sec.map((x, i) => (i === k % 4 ? (x + 1) % 6 : x));
const scores = (g) => g.igraci.map((p) => p.score);
const newGroup = async (owner, ...others) => {
  const g = (await call(owner, 'select public.grupa_create() o')).grupa;
  for (const u of others) {
    await call(u, 'select public.grupa_join($1) o', [g.code]);
    await call(u, 'select public.grupa_ready($1) o', [g.id]);
  }
  await call(owner, 'select public.grupa_start($1) o', [g.id]);
  return g.id;
};
/** Stavi partiju na Skocko (prema spisku rundi) i izvuci tajnu. */
const toSkocko = async (id, stages) => {
  await db.query(`update public.grupe set stages = $2, stage = $3 where id = $1`, [id, stages, stages.indexOf('sifra')]);
  return expire(id); // generate → play
};

console.log('spisak rundi');
{
  const id = await newGroup(A, B);
  const g = await row(id);
  ok(g.stages.join() === 'rijec,rijec,broj,broj,sifra,kviz', `0033: ${g.stages.join(', ')}`);
}

console.log('nova runda (3 igrača)');
const id = await newGroup(A, B, C);
let g = await toSkocko(id, ['sifra', 'rijec']);
const stage = g.stage;
const sec = await secretOf(id, stage);
ok(g.phase === 'play' && g.stage_data.type === 'sifra', 'runda Skocka počinje');
ok(Array.isArray(sec) && sec.length === 4 && sec.every((x) => Number.isInteger(x) && x >= 0 && x <= 5), `tajna u grupa_secrets (${sec})`);
ok(g.stage_data.tries.join() === '0,0,0' && g.stage_data.solved.join() === 'false,false,false', 'javno: prazan napredak za 3 mjesta');
ok(!JSON.stringify(g.stage_data).includes('secret') && Object.keys(g.stage_data).sort().join() === 'solved,tries,type', 'tajna nije u javnom dijelu');
const playMs = new Date(g.deadline) - new Date(g.play_from);
ok(playMs === 90_000, `90 s za pogađanje (${playMs} ms)`);
ok(g.igraci.every((p) => !p.submitted), 'niko još nije završio');

console.log('provjere poteza');
ok(/too_early/.test(await guessErr(A, id, stage, wrong(sec))), 'prije kraja vrtnje → too_early');
await startPlay(id);
ok(/invalid_answer/.test(await guessErr(A, id, stage, [1, 2, 3])), 'tri znaka → invalid_answer');
ok(/invalid_answer/.test(await guessErr(A, id, stage, [1, 2, 3, 6])), 'znak 6 → invalid_answer');
ok(/invalid_answer/.test(await guessErr(A, id, stage, [1, null, 3, 4])), 'prazno mjesto → invalid_answer');
ok(/round_closed/.test(await guessErr(A, id, stage + 1, wrong(sec))), 'pogrešna runda → round_closed');
ok(/grupa_not_found/.test(await guessErr(D, id, stage, wrong(sec))), 'igrač izvan partije → grupa_not_found');
ok(/invalid_answer|round_closed/.test(await err(A, `select public.grupa_submit($1, $2, '{"idx":[1]}') o`, [id, stage])), 'grupa_submit ne prima Skocko');

console.log('pokušaji (ana promašuje, bobo pogodi odmah)');
const m0 = await moje(C, id);
ok(m0.moje === null && m0.grupa.id === id, 'grupa_moje bez pokušaja → moje null');
let r = await guess(A, id, stage, wrong(sec, 0));
const fb = S.feedback(sec, wrong(sec, 0));
ok(r.moje.guesses.length === 1 && r.moje.guesses[0].red === fb.red && r.moje.guesses[0].yellow === fb.yellow, `krugovi = TS feedback (${fb.red}/${fb.yellow})`);
ok(r.grupa.stage_data.tries.join() === '1,0,0' && r.grupa.stage_data.solved[0] === false, 'javno: ana 1. pokušaj');
ok(!JSON.stringify(r.grupa).includes('combo') && !JSON.stringify(await row(id)).includes('combo'), 'pokušaji nisu u javnom redu');
r = await guess(B, id, stage, sec);
ok(r.moje.guesses[0].red === 4 && r.grupa.stage_data.solved[1] === true && r.grupa.igraci[1].submitted === true, 'bobo pogodio → završio');
ok(r.grupa.phase === 'play' && r.grupa.igraci[0].submitted === false, 'ostali igraju dalje');
ok(scores(r.grupa).join() === '0,0,0', 'bodovi se dodaju tek na kraju runde');
ok(/round_closed/.test(await guessErr(B, id, stage, sec)), 'poslije pogotka nema više pokušaja');
for (let k = 1; k < 6; k++) r = await guess(A, id, stage, wrong(sec, k));
ok(r.moje.guesses.length === 6 && r.grupa.stage_data.tries[0] === 6 && r.grupa.igraci[0].submitted, 'ana: 6 promašaja → završila');
ok(/round_closed/.test(await guessErr(A, id, stage, sec)), 'nema 7. pokušaja');
const mA = await moje(A, id);
ok(mA.moje.guesses.length === 6 && mA.moje.guesses.every((x, k) => x.combo.join() === wrong(sec, k).join()), 'grupa_moje vraća moju tablu');

console.log('cica pogodi u 5. → kraj runde');
for (let k = 0; k < 4; k++) await guess(C, id, stage, wrong(sec, k + 2));
ok((await row(id)).phase === 'play', 'cica još igra');
r = await guess(C, id, stage, sec);
g = r.grupa;
ok(g.phase === 'reveal', 'svi završili → runda odmah završava');
const res = g.stage_result;
ok(res.type === 'sifra' && res.secret.join() === sec.join(), 'tajna je javna u rezultatu');
ok(res.igraci.map((x) => x.guesses.length).join() === '6,1,5', 'sve table u rezultatu (6 / 1 / 5 pokušaja)');
ok(res.igraci.map((x) => x.attempt).join() === ',1,5', `pokušaj pogotka: — / 1 / 5 (${res.igraci.map((x) => x.attempt)})`);
ok(res.igraci.map((x) => x.points).join() === '0,20,15', `bodovi 0 / 20 / 15 (${res.igraci.map((x) => x.points)})`);
ok([0, 20, 15].join() === [null, 1, 5].map((a) => (a ? S.pointsFor(a) : 0)).join(), 'bodovi = TS pointsFor');
ok(scores(g).join() === '0,20,15' && g.stage_points[String(stage)].join() === '0,20,15', 'bodovi u igraci i stage_points');
const revealMs = new Date(g.deadline) - Date.now();
ok(revealMs > 9000 && revealMs <= 10_100, `pregled traje 10 s (${revealMs} ms)`);
ok((await moje(C, id)).moje.guesses.length === 5, 'grupa_moje i u pregledu');
g = await expire(id);
ok(g.phase === 'generate' && g.stage === stage + 1 && g.stage_result === null, 'pregled → sljedeća runda');

console.log('bodovi po pokušaju, istek roka');
{
  const id2 = await newGroup(A, B, C, D);
  let h = await toSkocko(id2, ['sifra']);
  const st = h.stage;
  const s2 = await secretOf(id2, st);
  await startPlay(id2);
  // ana 4. → 20, bobo 6. → 10, cica 2 promašaja (nije završila), dado ništa
  for (let k = 0; k < 3; k++) await guess(A, id2, st, wrong(s2, k));
  await guess(A, id2, st, s2);
  for (let k = 0; k < 5; k++) await guess(B, id2, st, wrong(s2, k));
  await guess(B, id2, st, s2);
  await guess(C, id2, st, wrong(s2, 0));
  await guess(C, id2, st, wrong(s2, 1));
  h = await row(id2);
  ok(h.phase === 'play' && h.stage_data.tries.join() === '4,6,2,0', `napredak 4 / 6 / 2 / 0 (${h.stage_data.tries})`);
  ok(h.stage_data.solved.join() === 'true,true,false,false', 'pogodili: ana, bobo');
  await shift(id2, new Date(h.deadline) - Date.now() + 1000); // rok prošao, ali u okviru grace
  ok((await call(A, 'select public.grupa_sync($1) o', [id2])).grupa.phase === 'play', 'u okviru 2 s za mrežu runda još traje');
  r = await guess(C, id2, st, s2); // stiže u grace → važi (3. pokušaj)
  ok(r.moje.guesses.length === 3 && r.grupa.stage_data.solved[2] === true, 'pokušaj u okviru grace se prima');
  h = await expire(id2, 2600); // + 2 s za mrežu
  ok(h.phase === 'reveal', 'rok → kraj runde (sync)');
  ok(h.stage_result.igraci.map((x) => x.points).join() === '20,10,20,0', `4. → 20, 6. → 10, 3. → 20, bez pokušaja 0 (${h.stage_result.igraci.map((x) => x.points)})`);
  ok(h.stage_result.igraci[3].guesses.length === 0 && h.stage_result.igraci[3].attempt === null, 'prazna tabla u rezultatu');
  ok(/round_closed/.test(await guessErr(D, id2, st, s2)), 'poslije kraja → round_closed');
  h = await expire(id2);
  ok(h.status === 'finished' && h.winner === null, 'zadnja runda → kraj partije (ana i cica izjednačene → bez pobjednika)');
}

console.log('pogađa 5. pokušajem → 15; svi isto → isti bodovi');
{
  const id3 = await newGroup(A, B);
  await toSkocko(id3, ['sifra']);
  const st = (await row(id3)).stage;
  const s3 = await secretOf(id3, st);
  await startPlay(id3);
  for (const u of [A, B]) {
    for (let k = 0; k < 4; k++) await guess(u, id3, st, wrong(s3, k));
    r = await guess(u, id3, st, s3);
  }
  ok(r.grupa.phase === 'reveal' && r.grupa.stage_result.igraci.map((x) => x.points).join() === '15,15', 'oba u 5. → 15 i 15');
  ok(r.grupa.status === 'playing', 'kraj partije tek poslije pregleda');
  const h = await expire(id3);
  ok(h.status === 'finished' && h.winner === null, 'izjednačeni → bez pobjednika');
}

console.log('izlazak igrača');
{
  const id4 = await newGroup(A, B, C);
  await toSkocko(id4, ['sifra', 'rijec']);
  const st = (await row(id4)).stage;
  const s4 = await secretOf(id4, st);
  await startPlay(id4);
  await guess(A, id4, st, s4);
  await guess(C, id4, st, s4); // cica pogodi, pa izađe → tabla se ne broji
  await guess(B, id4, st, wrong(s4, 0));
  await call(C, 'select public.grupa_leave($1) o', [id4]);
  let h = await row(id4);
  ok(h.phase === 'play' && h.igraci[2].left, 'cica izašla, bobo još igra');
  ok(/round_closed/.test(await guessErr(C, id4, st, s4)), 'izašli igrač ne može pogađati');
  for (let k = 1; k < 6; k++) await guess(B, id4, st, wrong(s4, k));
  h = await row(id4);
  ok(h.phase === 'reveal', 'svi preostali završili → kraj runde');
  ok(h.stage_result.igraci.map((x) => x.points).join() === '20,0,0', `izašla cica dobija 0 (${h.stage_result.igraci.map((x) => x.points)})`);
  ok(h.stage_result.igraci[2].guesses.length === 0, 'tabla izašlog igrača se ne prikazuje');
  ok(scores(h).join() === '20,0,0', 'bodovi izašlog igrača zamrznuti');

  const id5 = await newGroup(A, B, C);
  await toSkocko(id5, ['sifra', 'rijec']);
  const st5 = (await row(id5)).stage;
  const s5 = await secretOf(id5, st5);
  await startPlay(id5);
  await guess(A, id5, st5, s5);
  await guess(B, id5, st5, s5);
  h = (await call(C, 'select public.grupa_leave($1) o', [id5])).grupa;
  ok(h.phase === 'reveal' && h.stage_result.igraci.map((x) => x.points).join() === '20,20,0', 'izlazak zadnjeg koji igra → runda odmah završava');

  const id6 = await newGroup(A, B);
  await toSkocko(id6, ['sifra']);
  await call(B, 'select public.grupa_leave($1) o', [id6]);
  h = await row(id6);
  ok(h.status === 'finished' && h.ended_early, 'ostao jedan igrač → partija prekinuta');
}

console.log('prava');
{
  const priv = (await db.query(`select
      has_table_privilege('authenticated', 'public.grupa_answers', 'select') a,
      has_table_privilege('authenticated', 'public.grupa_secrets', 'select') s,
      has_function_privilege('authenticated', 'public._grupa_skocko_resolve(uuid)', 'execute') r,
      has_function_privilege('authenticated', 'public._grupa_skocko_new(uuid, integer, integer)', 'execute') n,
      has_function_privilege('authenticated', 'public._grupa_skocko_secret(uuid, integer)', 'execute') x,
      has_function_privilege('authenticated', 'public.grupa_skocko_guess(uuid, integer, integer[])', 'execute') gu,
      has_function_privilege('authenticated', 'public.grupa_moje(uuid)', 'execute') mo,
      has_function_privilege('anon', 'public.grupa_skocko_guess(uuid, integer, integer[])', 'execute') ag,
      has_function_privilege('anon', 'public.grupa_moje(uuid)', 'execute') am,
      has_function_privilege('anon', 'public.grupa_leave(uuid)', 'execute') al`)).rows[0];
  ok(!priv.a && !priv.s, 'klijent ne čita grupa_answers ni grupa_secrets');
  ok(!priv.r && !priv.n && !priv.x, 'pomoćne funkcije nisu dostupne');
  ok(priv.gu && priv.mo, 'prijavljeni smiju grupa_skocko_guess i grupa_moje');
  ok(!priv.ag && !priv.am && !priv.al, 'anon ne smije ništa od toga');
  ok(/grupa_not_found/.test(await err(E, 'select public.grupa_moje($1) o', [id])), 'grupa_moje samo za članove');
}

console.log(fails ? `\n${fails} PALO` : '\nsve prošlo');
process.exit(fails ? 1 : 0);
