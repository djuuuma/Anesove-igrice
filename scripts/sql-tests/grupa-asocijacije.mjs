// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node grupa-asocijacije.mjs <putanja do repoa>`.
// Test 0036/0037 u PGlite (Supabase stub): Asocijacije u grupnoj igri — spisak rundi za N igrača,
// domaćin po mjestu, red poteza po mjestima, bodovanje, „još jedan potez“ kad je sve otvoreno,
// zastario potez, rok (i dugo odsustvo), izlazak igrača (na potezu, domaćin), kraj partije, prava.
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
await db.exec(readFileSync(join(migDir, '0036_sestoboj_grupa_asocijacije.sql'), 'utf8'));
await db.exec(readFileSync(join(migDir, '0037_sestoboj_grupa_asocijacije_on.sql'), 'utf8'));
console.log(`migracije ${migs[0].slice(0, 4)}–${migs.at(-1).slice(0, 4)} OK (0036/0037 dvaput)`);

// Asocijacije (seed nije učitan): četiri, rješenja kolona su riječi s prefiksom kompleta.
const SETS = ['a', 'b', 'c', 'd'];
for (const s of SETS) {
  const kolone = ['alfa', 'beta', 'gama', 'delta'].map((w, c) => ({
    polja: [1, 2, 3, 4].map((r) => `${s}${'ABCD'[c]}${r}`),
    rjesenje: [`${s}${w}`],
  }));
  await db.query(`insert into public.asocijacije_sets (id, tema, konacno, kolone) values ($1, 'test', $2, $3)`, [
    `test-${s}`,
    JSON.stringify([`${s}konacno`]),
    JSON.stringify(kolone),
  ]);
}

// --- Igrači ---
const U = (c) => `00000000-0000-0000-0000-00000000000${c}`;
const [A, B, C, D] = ['a', 'b', 'c', 'd'].map(U);
const names = { [A]: 'ana', [B]: 'bobo', [C]: 'cica', [D]: 'dado' };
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
  (await db.query('select data from public.grupa_secrets where grupa_id = $1 and stage = $2', [id, stage])).rows[0]?.data;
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
/** Kraj vrtnje: može se igrati. */
const startPlay = (id) => db.query(`update public.grupe set play_from = now() - interval '1 second' where id = $1`, [id]);
const OPEN = 'select public.grupa_asoc_open($1, $2, $3, $4) o';
const GUESS = 'select public.grupa_asoc_guess($1, $2, $3, $4, $5) o';
const PASS = 'select public.grupa_asoc_pass($1, $2, $3) o';
/** Potez s trenutnim brojem poteza (move) iz baze. */
const mv = async (id) => (await row(id)).stage_data.move;
const open = async (uid, id, f) => {
  const g = await row(id);
  return call(uid, OPEN, [id, g.stage, g.stage_data.move, f]);
};
const guess = async (uid, id, t, text) => {
  const g = await row(id);
  return call(uid, GUESS, [id, g.stage, g.stage_data.move, t, text]);
};
const pass = async (uid, id) => {
  const g = await row(id);
  return call(uid, PASS, [id, g.stage, g.stage_data.move]);
};
const openErr = async (uid, id, f) => {
  const g = await row(id);
  return err(uid, OPEN, [id, g.stage, g.stage_data.move, f]);
};
const guessErr = async (uid, id, t, text) => {
  const g = await row(id);
  return err(uid, GUESS, [id, g.stage, g.stage_data.move, t, text]);
};
const passErr = async (uid, id) => {
  const g = await row(id);
  return err(uid, PASS, [id, g.stage, g.stage_data.move]);
};
const scores = (g) => g.igraci.map((p) => p.score);
const secsLeft = (g) => (new Date(g.deadline) - Date.now()) / 1000;
const newGroup = async (owner, ...others) => {
  const g = (await call(owner, 'select public.grupa_create() o')).grupa;
  for (const u of others) {
    await call(u, 'select public.grupa_join($1) o', [g.code]);
    await call(u, 'select public.grupa_ready($1) o', [g.id]);
  }
  await call(owner, 'select public.grupa_start($1) o', [g.id]);
  return g.id;
};
/** Stavi partiju na prvu rundu Asocijacija i izvuci asocijaciju. */
const toAsoc = async (id) => {
  const g = await row(id);
  await db.query(`update public.grupe set stage = $2 where id = $1`, [id, g.stages.indexOf('asocijacije')]);
  return expire(id); // generate → play
};
/** Otvori sva polja direktno (bez poteza) — za pravilo „još jedan potez“. */
const openAll = async (id, turn) => {
  const g = await row(id);
  const sec = await secretOf(id, g.stage);
  const sd = { ...g.stage_data, fields: sec.fields, opened: false, turn };
  await db.query(`update public.grupe set stage_data = $2 where id = $1`, [id, sd]);
};

console.log('spisak rundi');
{
  const id2 = await newGroup(A, B);
  const g2 = await row(id2);
  ok(
    g2.stages.join() === 'rijec,rijec,broj,broj,sifra,parovi,kviz,asocijacije,asocijacije',
    `2 igrača: ${g2.stages.length} rundi (+ asocijacije × 2)`,
  );
  const id4 = await newGroup(A, B, C, D);
  const g4 = await row(id4);
  ok(g4.stages.length === 11 && g4.stages.slice(7).every((t) => t === 'asocijacije'), '4 igrača: 11 rundi (+ asocijacije × 4)');
}

console.log('nova runda (3 igrača)');
const id = await newGroup(A, B, C);
let g = await toAsoc(id);
const stage0 = g.stage;
let sec = await secretOf(id, stage0);
ok(stage0 === 7 && g.phase === 'play' && g.stage_data.type === 'asocijacije', 'prva runda Asocijacija (runda 8) počinje');
ok(g.stage_data.host === 0 && g.stage_data.turn === 0, 'domaćin i na potezu: mjesto 0');
ok(JSON.stringify(g.stage_data.left) === '[1,1,1]', `po 1 potez kad je sve otvoreno: ${JSON.stringify(g.stage_data.left)}`);
ok(g.stage_data.fields.length === 16 && g.stage_data.fields.every((f) => f === null), '16 zatvorenih polja');
ok(sec?.fields?.length === 16 && sec.cols.length === 4 && sec.final.length >= 1, 'tajna u grupa_secrets');
ok(!JSON.stringify(g.stage_data).includes(sec.fields[0]), 'stage_data ne odaje polja');
const P = sec.set_id.slice(-1); // prefiks kompleta
ok(Math.abs(secsLeft(g) - (5 + 30)) < 3, `rok prvog poteza = vrtnja + 30 s (${secsLeft(g).toFixed(1)})`);

console.log('prije početka i tuđi potez');
{
  const before = await mv(id);
  await open(A, id, 0); // vrtnja traje → zastario potez, ništa se ne mijenja
  ok((await mv(id)) === before && (await row(id)).stage_data.fields[0] === null, 'potez za vrijeme vrtnje se ignoriše');
  await startPlay(id);
  ok((await openErr(B, id, 0)).includes('not_your_turn'), 'nije tvoj red → not_your_turn');
  ok((await guessErr(A, id, 0, 'x')).includes('must_open'), 'pogađanje prije otvaranja → must_open');
  ok((await passErr(A, id)).includes('must_open'), '„Dalje“ prije otvaranja → must_open');
  ok((await openErr(A, id, 16)).includes('invalid_answer'), 'polje 16 → invalid_answer');
}

console.log('potezi');
{
  let o = await open(A, id, 0);
  g = o.grupa;
  ok(g.stage_data.fields[0] === sec.fields[0] && g.stage_data.opened === true, 'A otvori A1');
  ok(g.stage_data.last.by === 0 && g.stage_data.last.kind === 'open', 'last.by = mjesto (broj)');
  ok((await openErr(A, id, 1)).includes('invalid_answer'), 'drugo polje u istom potezu → invalid_answer');
  ok((await guessErr(A, id, 1, `${P}beta`)).includes('invalid_answer'), 'kolona bez otvorenog polja → invalid_answer');
  // zastario potez (stari move): ignoriše se
  const stale = await call(A, GUESS, [id, stage0, 0, 0, `${P}alfa`]);
  ok(stale.grupa.stage_data.move === 1 && stale.grupa.stage_data.cols[0] === null, 'zastario broj poteza → samo stanje');
  o = await guess(A, id, 0, 'pogresno');
  g = o.grupa;
  ok(g.stage_data.turn === 1 && g.stage_data.opened === false, 'promašaj → na potezu mjesto 1');
  ok(g.stage_data.last.ok === false && g.stage_data.last.text === 'pogresno', 'last pamti promašaj');
  ok(Math.abs(secsLeft(g) - 30) < 3, `rok sljedećeg poteza 30 s (${secsLeft(g).toFixed(1)})`);
  ok(JSON.stringify(g.stage_data.left) === '[1,1,1]', 'potez s otvaranjem ne troši pokušaj');

  await open(B, id, 1);
  o = await guess(B, id, 0, `${P.toUpperCase()}Alfa `);
  g = o.grupa;
  ok(g.stage_data.cols[0]?.by === 1 && g.stage_data.cols[0]?.pts === 4, `B pogodi kolonu A: 2 + 2 zatvorena = ${g.stage_data.cols[0]?.pts}`);
  ok(g.stage_data.fields.slice(0, 4).every((f, i) => f === sec.fields[i]), 'kolona A se otvori');
  ok(scores(g).join() === '0,4,0', `bodovi odmah: ${scores(g)}`);
  ok(JSON.stringify(g.stage_points[String(stage0)]) === '[0,4,0]', `stage_points runde: ${JSON.stringify(g.stage_points[String(stage0)])}`);
  ok(g.stage_data.turn === 1 && Math.abs(secsLeft(g) - 20) < 3, 'pogodak → isti igrač nastavlja, rok 20 s');
  ok((await guessErr(B, id, 0, `${P}alfa`)).includes('invalid_answer'), 'riješena kolona → invalid_answer');
  o = await pass(B, id);
  g = o.grupa;
  ok(g.stage_data.turn === 2 && g.stage_data.last.kind === 'pass', '„Dalje“ → mjesto 2');
}

console.log('izlazak igrača na potezu');
{
  const o = await call(C, 'select public.grupa_leave($1) o', [id]);
  g = o.grupa;
  ok(g.igraci[2].left === true && g.stage_data.turn === 0, 'C izađe na potezu → potez odmah ide mjestu 0');
  ok(g.stage_data.last.kind === 'leave' && g.stage_data.last.by === 2, 'last.kind = leave');
  ok(Math.abs(secsLeft(g) - 30) < 3, 'novi rok 30 s');
  ok((await openErr(C, id, 5)).includes('round_closed'), 'igrač koji je izašao ne igra');
}

console.log('rok');
{
  const before = (await row(id)).stage_data.fields.filter((f) => f !== null).length;
  g = await expire(id, 2600);
  const after = g.stage_data.fields.filter((f) => f !== null).length;
  ok(after === before + 1, `istek bez otvaranja → otvori se nasumično polje (${before} → ${after})`);
  ok(g.stage_data.turn === 1 && g.stage_data.last.kind === 'timeout' && g.stage_data.last.by === 0, 'potez ide dalje (preskače mjesto 2)');
}

console.log('konačno rješenje');
{
  // Polje koje je još zatvoreno: istek roka iznad otvara nasumično polje (moglo je biti i 15).
  await open(B, id, (await row(id)).stage_data.fields.findLastIndex((f) => f === null));
  const cur = (await row(id)).stage_data;
  // Očekivani bodovi: 5 + (za svaku neriješenu kolonu 2 + njena zatvorena polja)
  let exp = 5;
  for (let c = 1; c < 4; c++) exp += 2 + [0, 1, 2, 3].filter((r) => cur.fields[c * 4 + r] === null).length;
  const o = await guess(B, id, 4, `${P}konacno`);
  g = o.grupa;
  ok(g.phase === 'reveal', 'konačno → kraj runde');
  ok(g.stage_data.final?.by === 1 && g.stage_data.final?.pts === exp, `konačno: ${g.stage_data.final?.pts} (očekivano ${exp})`);
  ok(scores(g).join() === `0,${4 + exp},0`, `bodovi: ${scores(g)}`);
  ok(g.stage_result?.type === 'asocijacije' && g.stage_result.host === 0, 'stage_result: tip i domaćin');
  ok(g.stage_result.fields.length === 16 && g.stage_result.cols.join() === sec.cols.map((c) => c[0]).join(), 'stage_result: sva polja i rješenja');
  ok(g.stage_result.final === `${P}konacno`, 'stage_result: konačno');
  ok(g.stage_result.igraci.map((x) => x.points).join() === `0,${4 + exp},0`, 'stage_result: bodovi po mjestu');
  ok(JSON.stringify(g.stage_points[String(stage0)]) === JSON.stringify([0, 4 + exp, 0]), 'stage_points runde');
}

console.log('sljedeća runda i preskakanje domaćina koji je izašao');
{
  g = await expire(id); // reveal → generate
  ok(g.stage === stage0 + 1 && g.phase === 'generate', 'reveal → sljedeća runda (zavjesa)');
  g = await expire(id); // generate → play
  const sec2 = await secretOf(id, g.stage);
  ok(g.phase === 'play' && g.stage_data.host === 1 && g.stage_data.turn === 1, 'runda 2: domaćin i prvi na potezu mjesto 1');
  ok(sec2.set_id !== sec.set_id, `nova asocijacija (${sec.set_id} → ${sec2.set_id})`);
  // brzo do kraja: sve otvoreno, A i B svako po jedan potez
  await openAll(id, 1);
  await startPlay(id);
  await pass(B, id);
  g = await row(id);
  ok(g.stage_data.turn === 0 && JSON.stringify(g.stage_data.left.slice(0, 2)) === '[1,0]', 'B potroši potez → A');
  await pass(A, id);
  g = await row(id);
  ok(g.phase === 'reveal', 'svi potrošili → kraj runde');
  g = await expire(id); // reveal → generate (runda 3, domaćin C je izašao)
  g = await expire(id); // generate → preskoči → kraj partije
  ok(g.status === 'finished' && g.ended_early === false, 'runda domaćina koji je izašao se preskače → kraj partije');
  ok(g.winner === B, 'pobjednik B');
}

console.log('još jedan potez kad je sve otvoreno (3 igrača)');
{
  const id3 = await newGroup(A, B, C);
  g = await toAsoc(id3);
  await openAll(id3, 0);
  await startPlay(id3);
  ok((await openErr(A, id3, 3)).includes('invalid_answer'), 'sve otvoreno → nema otvaranja');
  await pass(A, id3);
  g = await row(id3);
  ok(g.stage_data.turn === 1 && JSON.stringify(g.stage_data.left) === '[0,1,1]', `A potroši potez → B (${JSON.stringify(g.stage_data.left)})`);
  await guess(B, id3, 2, 'pogresno');
  g = await row(id3);
  ok(g.stage_data.turn === 2 && JSON.stringify(g.stage_data.left) === '[0,0,1]', 'B promaši → C');
  const s3 = await secretOf(id3, g.stage);
  await guess(C, id3, 1, s3.cols[1][0]);
  g = await row(id3);
  ok(g.stage_data.turn === 2 && g.stage_data.left[2] === 1, 'tačan odgovor ne troši potez (C nastavlja)');
  ok(g.stage_data.cols[1]?.pts === 2, `kolona kad je sve otvoreno: 2 boda (${g.stage_data.cols[1]?.pts})`);
  await pass(C, id3);
  g = await row(id3);
  ok(g.phase === 'reveal' && g.stage_data.turn === 2, 'svi potrošili → kraj runde');
  ok(g.stage_result.igraci.map((x) => x.points).join() === '0,0,2', 'bodovi runde 0,0,2');
}

console.log('domaćin izađe tokom zavjese, dugo odsustvo');
{
  const id4 = await newGroup(A, B, C);
  const g0 = await row(id4);
  await db.query(`update public.grupe set stage = $2 where id = $1`, [id4, g0.stages.indexOf('asocijacije')]);
  await call(A, 'select public.grupa_leave($1) o', [id4]); // domaćin prve runde (mjesto 0) izađe
  g = await expire(id4);
  ok(g.phase === 'play' && g.stage === 8 && g.stage_data.host === 1, 'runda domaćina 0 preskočena → runda 9, domaćin mjesto 1');
  // niko ne igra 2 sata: svi propušteni potezi odjednom
  await shift(id4, 2 * 3600 * 1000);
  await call(B, 'select public.grupa_sync($1) o', [id4]);
  g = await row(id4);
  ok(g.phase === 'reveal' && g.stage_data.fields.every((f) => f !== null), 'dugo odsustvo → sva polja otvorena, runda gotova');
  ok(g.stage_data.left[1] === 0 && g.stage_data.left[2] === 0, 'svi aktivni potrošili potez');
  ok(g.stage_data.last.kind === 'timeout', 'zadnji potez: istek');
}

console.log('izlazak → manje od 2 igrača');
{
  const id5 = await newGroup(A, B);
  g = await toAsoc(id5);
  await startPlay(id5);
  const o = await call(A, 'select public.grupa_leave($1) o', [id5]);
  ok(o.grupa.status === 'finished' && o.grupa.ended_early === true, 'partija završava bez pobjednika');
}

console.log('prava');
{
  const priv = async (role, fn) =>
    (await db.query(`select has_function_privilege($1, $2, 'execute') p`, [role, fn])).rows[0].p;
  ok(await priv('authenticated', 'public.grupa_asoc_open(uuid, integer, integer, integer)'), 'authenticated: grupa_asoc_open');
  ok(await priv('authenticated', 'public.grupa_asoc_guess(uuid, integer, integer, integer, text)'), 'authenticated: grupa_asoc_guess');
  ok(await priv('authenticated', 'public.grupa_asoc_pass(uuid, integer, integer)'), 'authenticated: grupa_asoc_pass');
  ok(!(await priv('anon', 'public.grupa_asoc_open(uuid, integer, integer, integer)')), 'anon: ne');
  ok(!(await priv('authenticated', 'public._grupa_asoc_secret(uuid, integer)')), 'tajna nije dostupna');
  ok(!(await priv('authenticated', 'public._grupa_asoc_commit(uuid, jsonb, jsonb, integer, integer, timestamptz)')), 'commit nije dostupan');
  ok(!(await priv('authenticated', 'public._grupa_generate(uuid)')), '_grupa_generate nije dostupan');
  ok(!(await priv('authenticated', 'public._grupa_stages(integer)')), '_grupa_stages nije dostupan');
}

console.log(fails ? `\n${fails} GREŠAKA` : '\nSve prošlo.');
process.exit(fails ? 1 : 0);
