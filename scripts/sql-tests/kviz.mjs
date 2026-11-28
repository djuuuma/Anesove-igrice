// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node kviz.mjs <putanja do repoa>` (Node 22.6+ zbog uvoza .ts fajla).
// Test migracija 0001–00NN + seed kviza u PGlite (Supabase stub): cijela runda preko RPC-ova,
// bodovanje = TS kvizPoints, rokovi i sustizanje, tajnost, izbor pitanja.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const repo = process.argv[2];
const T = await import(pathToFileURL(join(repo, 'src/games/sestoboj/logic/kviz.ts')).href);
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
await db.exec(readFileSync(join(repo, 'supabase/seed/parovi_sets.sql'), 'utf8'));
await db.exec(readFileSync(join(repo, 'supabase/seed/asocijacije_sets.sql'), 'utf8'));
const seed = readFileSync(join(repo, 'supabase/seed/kviz_questions.sql'), 'utf8');
const json = JSON.parse(readFileSync(join(repo, 'scripts/data/kviz.json'), 'utf8'));
await db.exec(seed);
await db.exec(seed);
ok(
  (await db.query('select count(*)::int n from public.kviz_questions where active')).rows[0].n === json.length,
  `seed (dvaput): ${json.length} pitanja`,
);

// --- _kviz_points = kvizPoints za sve kombinacije ---
{
  const picks = [null, ...[-1, 0, 1, 2, 3].flatMap((c) => [100, 200].map((ms) => ({ c, ms })))];
  let diff = [];
  let n = 0;
  for (const correct of [0, 1, 2, 3])
    for (const host of ['p1', 'p2']) {
      const rows = (
        await db.query(
          `select a.i, b.j, public._kviz_points($1, a.v, b.v, $2) r
           from jsonb_array_elements($3::jsonb) with ordinality a(v, i),
                jsonb_array_elements($3::jsonb) with ordinality b(v, j)`,
          [correct, host, JSON.stringify(picks)],
        )
      ).rows;
      for (const r of rows) {
        n++;
        const ts = T.kvizPoints(correct, picks[r.i - 1], picks[r.j - 1], host);
        if (ts.p1 !== r.r.p1 || ts.p2 !== r.r.p2) diff.push(`${correct}/${host}/${r.i}/${r.j}`);
      }
    }
  ok(diff.length === 0, `_kviz_points = kvizPoints (${n} slučajeva)${diff.length ? ': ' + diff.slice(0, 5).join('; ') : ''}`);
}

// --- Partija ---
const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
await db.exec(`
  insert into auth.users values
    ('${A}', 'ana@anesove-igrice.local', '{"username":"ana"}'),
    ('${B}', 'bobo@anesove-igrice.local', '{"username":"bobo"}');
  create or replace function public._duel_stages() returns text[] language sql immutable
    set search_path = '' as $$ select array['kviz','kviz']::text[] $$;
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
const secret = async (id, st) => (await db.query('select public._kviz_secret($1, $2) s', [id, st])).rows[0].s;
const answer = (uid, id, st, q, c) => as(uid, 'select public.duel_kviz_answer($1,$2,$3,$4) o', [id, st, q, c]);
const sync = (uid, id) => as(uid, 'select public.duel_sync($1) o', [id]);
/** Pomjeri vrijeme pitanja unazad (kao da je prošlo `ms` milisekundi). */
const elapse = (id, ms) =>
  db.query(
    `update public.duels set
       stage_data = case when stage_data ? 'q_from' and stage_data ->> 'q_from' is not null
         then jsonb_set(stage_data, '{q_from}', to_jsonb((stage_data ->> 'q_from')::timestamptz - make_interval(secs => $2 / 1000.0)))
         else stage_data end,
       deadline = deadline - make_interval(secs => $2 / 1000.0)
     where id = $1`,
    [id, ms],
  );
/** Rok trenutnog koraka je prošao prije `ms` milisekundi. */
const expire = async (id, ms = 1000) => {
  const d = await duel(id);
  const left = new Date(d.deadline) - Date.now();
  await elapse(id, left + ms);
};
const score = async (id) => {
  const d = await duel(id);
  return { p1: d.p1_score, p2: d.p2_score };
};

const created = await as(A, 'select public.duel_create() o');
const id = created.o.duel.id;
await as(B, 'select public.duel_join($1) o', [created.o.duel.code]);
await as(A, 'select public.duel_ready($1) o', [id]);
await as(B, 'select public.duel_ready($1) o', [id]);
await as(A, 'select public.duel_generate($1) o', [id]);

let d = await duel(id);
let sec = await secret(id, 0);
console.log('runda 1 (domaćin p1)');
ok(d.phase === 'play' && d.stage_data.type === 'kviz' && d.stage_data.step === 'intro', 'generate → play, korak intro');
ok(d.stage_data.pitanje === null && d.stage_data.odgovori === null, 'intro ne šalje pitanje');
ok(+new Date(d.deadline) === +new Date(d.play_from), 'deadline intro = kraj vrtnje');
ok(T.parseKvizData(d.stage_data, (v) => (v ? Date.parse(v) : null)) !== null, 'TS parsira intro');
{
  const tez = sec.ids.map((i) => json.find((q) => q.id === i).tezina);
  const order = sec.qs.map((q) => json.find((x) => x.id === q.id).tezina);
  ok(sec.qs.length === 10 && new Set(sec.ids).size === 10, 'tajna: 10 različitih pitanja');
  ok(tez.filter((t) => t === 1).length === 4 && tez.filter((t) => t === 2).length === 4 && tez.filter((t) => t === 3).length === 2, 'težine 4/4/2');
  ok(order.every((t, i) => i === 0 || order[i - 1] <= t), 'poredano od lakših ka težim');
  ok(
    sec.qs.every((q) => {
      const src = json.find((x) => x.id === q.id);
      return q.o.length === 4 && q.o[q.c] === src.tacan && [src.tacan, ...src.netacni].every((o) => q.o.includes(o));
    }),
    'odgovori izmiješani, indeks tačnog pokazuje na tačan',
  );
}
ok((await answer(A, id, 0, 0, 0)).o.duel.stage_data.step === 'intro', 'odgovor u intro se ignoriše');
ok((await sync(A, id)).o.duel.stage_data.step === 'intro', 'sync prije kraja vrtnje: ništa');

await expire(id, 100);
d = (await sync(B, id)).o.duel;
ok(d.stage_data.step === 'ask' && d.stage_data.q === 0, 'kraj vrtnje → pitanje 1');
ok(Math.abs(new Date(d.deadline) - new Date(d.stage_data.q_from) - 10000) < 5, 'rok pitanja 10 s od q_from');
ok(Math.abs(new Date(d.stage_data.q_from) - new Date(d.updated_at)) < 5, 'q_from = trenutak prelaza (živo vrijeme)');
ok(d.stage_data.pitanje === sec.qs[0].p && JSON.stringify(d.stage_data.odgovori) === JSON.stringify(sec.qs[0].o), 'pitanje i odgovori javni');
const leaks = (sd) => JSON.stringify(sd).includes('"c"') || JSON.stringify(sd).includes('picks') || 'correct' in sd || (sd.last && sd.step === 'ask');
ok(!leaks(d.stage_data), 'u ask nema tačnog odgovora ni izbora');

const expected = { p1: 0, p2: 0 };
const played = [];
/** Odigraj pitanje: a/b = [izbor, ms] ili null; vrati stage_data nakon zatvaranja. */
async function playQ(q, a, b) {
  sec = await secret(id, (await duel(id)).stage);
  const corr = sec.qs[q].c;
  const ch = (x) => (x === 'T' ? corr : x === 'F' ? (corr + 1) % 4 : x);
  const steps = [];
  if (a) steps.push(['p1', A, ch(a[0]), a[1]]);
  if (b) steps.push(['p2', B, ch(b[0]), b[1]]);
  steps.sort((x, y) => x[3] - y[3]);
  let t = 0;
  for (const [, uid, c, ms] of steps) {
    await elapse(id, ms - t);
    t = ms;
    await answer(uid, id, (await duel(id)).stage, q, c);
  }
  let cur = await duel(id);
  if (cur.stage_data.step === 'ask') {
    await expire(id, 600);
    cur = (await sync(A, id)).o.duel;
  }
  const pa = a ? { c: ch(a[0]), ms: a[1] } : null;
  const pb = b ? { c: ch(b[0]), ms: b[1] } : null;
  const host = cur.stage === 0 ? 'p1' : 'p2';
  const pts = T.kvizPoints(corr, pa, pb, host);
  expected.p1 += pts.p1;
  expected.p2 += pts.p2;
  played.push(pts);
  return { sd: cur.stage_data, pts, corr };
}

// P1: oba tačno, p1 brži
{
  await elapse(id, 1500);
  await answer(A, id, 0, 0, sec.qs[0].c);
  const mid = await duel(id);
  ok(mid.stage_data.answered.p1 === true && mid.stage_data.answered.p2 === false, 'nakon odgovora p1: answered.p1');
  ok(!leaks(mid.stage_data), 'izbor p1 nije u javnom stanju');
  const s1 = await secret(id, 0);
  ok(s1.picks.p1.c === sec.qs[0].c && Math.abs(s1.picks.p1.ms - 1500) < 60, `izbor i vrijeme u tajni (${s1.picks.p1.ms} ms)`);
  await answer(A, id, 0, 0, (sec.qs[0].c + 1) % 4);
  ok((await secret(id, 0)).picks.p1.c === sec.qs[0].c, 'drugi odgovor istog igrača se ignoriše');
  await elapse(id, 700);
  const out = (await answer(B, id, 0, 0, sec.qs[0].c)).o.duel;
  ok(out.stage_data.step === 'show', 'oba odgovorila → odmah show');
  ok(out.stage_data.last.correct === sec.qs[0].c, 'show otkriva tačan odgovor');
  ok(out.stage_data.last.p1.pts === 6 && out.stage_data.last.p2.pts === 0, 'brži tačan +6, sporiji tačan 0');
  ok(out.p1_score === 6 && out.p2_score === 0, 'bodovi odmah na tabli');
  ok(Math.abs(new Date(out.deadline) - new Date(out.updated_at) - 3000) < 5, 'show traje 3 s');
  ok(T.parseKvizData(out.stage_data, (v) => (v ? Date.parse(v) : null))?.last?.p1.pts === 6, 'TS parsira show');
  expected.p1 += 6;
  played.push({ p1: 6, p2: 0 });
  ok((await answer(B, id, 0, 0, 1)).o.duel.stage_data.step === 'show', 'odgovor u show se ignoriše');
  ok((await sync(B, id)).o.duel.stage_data.step === 'show', 'sync prije kraja show: ništa');
  await expire(id, 100);
  d = (await sync(B, id)).o.duel;
  ok(d.stage_data.step === 'ask' && d.stage_data.q === 1 && d.stage_data.last === null, 'kraj show → pitanje 2');
  ok(d.stage_data.answered.p1 === false && d.stage_data.hist.length === 1, 'novo pitanje: answered resetovan, hist 1');
  ok((await secret(id, 0)).picks.p1 === null, 'izbori resetovani u tajni');
}

// P2: p1 brz netačan, p2 spor tačan
{
  const r = await playQ(1, ['F', 400], ['T', 8000]);
  ok(r.sd.last.p1.pts === -3 && r.sd.last.p2.pts === 6, 'brz netačan −3, spor tačan +6 (brzina samo među tačnima)');
}
const toNext = async (q) => {
  await expire(id, 100);
  d = (await sync(A, id)).o.duel;
  return d.stage_data.step === 'ask' && d.stage_data.q === q;
};
ok(await toNext(2), 'pitanje 3');
// P3: Ne znam + netačno
{
  const r = await playQ(2, [-1, 1000], ['F', 2000]);
  ok(r.sd.last.p1.pts === 0 && r.sd.last.p1.c === -1 && r.sd.last.p2.pts === -3, '„Ne znam“ 0, netačno −3');
}
ok(await toNext(3), 'pitanje 4');
// P4: niko ne odgovori
{
  const r = await playQ(3, null, null);
  ok(r.sd.step === 'show' && r.sd.last.p1.c === null && r.sd.last.p2.ms === null, 'istek bez odgovora → show, c/ms null');
  ok(r.sd.last.p1.pts === 0 && r.sd.last.p2.pts === 0, 'bez odgovora 0 : 0');
}
ok(await toNext(4), 'pitanje 5');
// P5: odgovor u grace periodu (rok prošao prije 200 ms) se prima
{
  sec = await secret(id, 0);
  await expire(id, 200); // rok je prošao prije 200 ms
  const out = (await answer(A, id, 0, 4, sec.qs[4].c)).o.duel;
  ok(out.stage_data.step === 'ask' && out.stage_data.answered.p1, 'odgovor 200 ms nakon roka (grace 500 ms) primljen');
  await expire(id, 600);
  const cl = (await sync(B, id)).o.duel;
  ok(cl.stage_data.last.p1.pts === 6 && cl.stage_data.last.p1.ms >= 10000, `zatvoreno na isteku, p1 +6 (${cl.stage_data.last.p1.ms} ms)`);
  expected.p1 += 6;
  played.push({ p1: 6, p2: 0 });
}
ok(await toNext(5), 'pitanje 6');
// P6: odgovor nakon grace → zakasnio
{
  sec = await secret(id, 0);
  await expire(id, 700);
  const out = (await answer(B, id, 0, 5, sec.qs[5].c)).o.duel;
  ok(out.stage_data.step === 'show' && out.stage_data.last.p2.c === null && out.stage_data.q === 5, 'odgovor 700 ms nakon roka: pitanje se zatvori bez njega');
  played.push({ p1: 0, p2: 0 });
}
// Greške
ok((await err(A, 'select public.duel_kviz_answer($1,$2,$3,$4)', [id, 0, 5, 4])) === 'invalid_answer', 'izbor 4 → invalid_answer');
ok((await err(A, 'select public.duel_kviz_answer($1,$2,$3,$4)', [id, 0, 5, -2])) === 'invalid_answer', 'izbor −2 → invalid_answer');
ok((await err(A, 'select public.duel_kviz_answer($1,$2,$3,$4)', [id, 0, 5, null])) === 'invalid_answer', 'izbor null → invalid_answer');
ok((await err(A, 'select public.duel_kviz_answer($1,$2,$3,$4)', [id, 1, 5, 0])) === 'round_closed', 'pogrešna runda → round_closed');
ok((await err(A, 'select public.duel_submit($1,$2,$3)', [id, 0, '{"x":1}'])) === 'invalid_answer', 'duel_submit odbija kviz');
ok(
  (await err('00000000-0000-0000-0000-00000000000c', 'select public.duel_kviz_answer($1,$2,$3,$4)', [id, 0, 5, 0])) === 'duel_not_found',
  'treći korisnik → duel_not_found',
);
ok(await toNext(6), 'pitanje 7');
// Zastarjeli q
{
  sec = await secret(id, 0);
  await answer(A, id, 0, 5, 0);
  ok((await secret(id, 0)).picks.p1 === null, 'odgovor za staro pitanje (q=5) se ignoriše');
}
// Sustizanje: niko 30 s
{
  await expire(id, 30000); // rok pitanja 7 je prošao prije 30 s
  d = (await sync(A, id)).o.duel;
  ok(d.stage_data.step === 'show' && d.stage_data.q === 8, `30 s bez ikoga → sustignuto do show pitanja 9 (q=${d.stage_data.q}, ${d.stage_data.step})`);
  ok(d.stage_data.hist.length === 9, 'hist: 9 zatvorenih pitanja');
  ok(Math.abs(new Date(d.deadline) - new Date(d.updated_at) - 3000) < 5, 'zadnji korak dobija puno vrijeme (3 s od sada)');
  played.push({ p1: 0, p2: 0 }, { p1: 0, p2: 0 }, { p1: 0, p2: 0 });
}
ok(await toNext(9), 'pitanje 10');
{
  const r = await playQ(9, ['T', 3000], ['T', 2000]);
  ok(r.sd.last.p2.pts === 6 && r.sd.last.p1.pts === 0, 'zadnje pitanje: p2 brži');
}
const s = await score(id);
ok(s.p1 === expected.p1 && s.p2 === expected.p2, `zbir na tabli = TS (${s.p1} : ${s.p2})`);
await expire(id, 100);
d = (await sync(B, id)).o.duel;
ok(d.phase === 'reveal' && d.stage_result?.type === 'kviz', 'kraj show zadnjeg pitanja → reveal');
{
  const r = T.parseKvizResult(d.stage_result);
  ok(r && r.pitanja.length === 10, 'stage_result: 10 pitanja (TS parsira)');
  ok(r.p1.points === expected.p1 && r.p2.points === expected.p2, 'stage_result bodovi = zbir');
  ok(r.pitanja.every((q, i) => q.correct === sec.qs[i].c && q.pitanje === sec.qs[i].p), 'stage_result: tačni odgovori');
  ok(r.host === 'p1', 'host runde 1 = p1');
  ok(JSON.stringify(played) === JSON.stringify(d.stage_data.hist), 'hist = odigrani bodovi');
}

// Runda 2: svi offline cijelu rundu → jedan sync završi
await expire(id, 100);
d = (await sync(A, id)).o.duel;
ok(d.stage === 1 && d.phase === 'generate', 'reveal → runda 2 (generate)');
await as(B, 'select public.duel_generate($1) o', [id]);
d = await duel(id);
const sec2 = await secret(id, 1);
ok(sec2.ids.every((i) => !sec.ids.includes(i)), 'runda 2: bez pitanja iz runde 1');
// p1 odgovara netačno na 1. pitanje, zatim nestanu oba
await expire(id, 100);
await sync(A, id);
await answer(A, id, 1, 0, (sec2.qs[0].c + 1) % 4);
await expire(id, 1000 * 200);
d = (await sync(B, id)).o.duel;
ok(d.phase === 'reveal' && d.stage_result.pitanja.length === 10, 'oba offline 200 s → jedan sync završi rundu (reveal)');
ok(d.stage_result.p1.points === -3 && d.stage_result.p2.points === 0, 'runda 2: p1 −3 (netačan), ostalo 0');
ok(d.p1_score === expected.p1 - 3 && d.p2_score === expected.p2, 'ukupni bodovi');
await expire(id, 100);
d = (await sync(A, id)).o.duel;
ok(d.status === 'finished', 'partija gotova');
ok(d.winner === (d.p1_score > d.p2_score ? A : d.p2_score > d.p1_score ? B : null), `pobjednik po bodovima (${d.p1_score} : ${d.p2_score})`);

// Negativan rezultat: partija od jednog kviza gdje p1 samo griješi
{
  await db.exec(`create or replace function public._duel_stages() returns text[] language sql immutable
    set search_path = '' as $$ select array['kviz']::text[] $$;`);
  const c2 = await as(A, 'select public.duel_create() o');
  const id2 = c2.o.duel.id;
  await as(B, 'select public.duel_join($1) o', [c2.o.duel.code]);
  await as(A, 'select public.duel_ready($1) o', [id2]);
  await as(B, 'select public.duel_ready($1) o', [id2]);
  await as(A, 'select public.duel_generate($1) o', [id2]);
  const s2 = await secret(id2, 0);
  for (let q = 0; q < 10; q++) {
    await expire(id2, 100);
    await sync(A, id2);
    await answer(A, id2, 0, q, (s2.qs[q].c + 1) % 4);
    await answer(B, id2, 0, q, -1);
  }
  await expire(id2, 100);
  await sync(A, id2);
  await expire(id2, 100);
  const f = (await sync(A, id2)).o.duel;
  ok(f.status === 'finished' && f.p1_score === -30 && f.p2_score === 0 && f.winner === B, 'sve netačno → −30, pobjednik p2');
}

// Tajnost (RLS / prava)
{
  await db.query(`select set_config('test.uid', $1, false)`, [A]);
  const tryAs = async (sql) => {
    try {
      await db.exec(`set role authenticated; ${sql}; reset role;`);
      return 'ok';
    } catch (e) {
      await db.exec('reset role');
      return e.message;
    }
  };
  ok((await tryAs('select * from public.kviz_questions')).includes('permission denied'), 'klijent ne čita kviz_questions');
  ok((await tryAs('select * from public.duel_secrets')).includes('permission denied'), 'klijent ne čita duel_secrets');
  ok((await tryAs(`select public._kviz_secret('${id}', 0)`)).includes('permission denied'), 'klijent ne zove _kviz_secret');
  ok((await tryAs(`select public._kviz_advance('${id}')`)).includes('permission denied'), 'klijent ne zove _kviz_advance');
  const priv = (await db.query(`select
      has_function_privilege('authenticated', 'public.duel_kviz_answer(uuid,integer,integer,integer)', 'execute') a,
      has_function_privilege('anon', 'public.duel_kviz_answer(uuid,integer,integer,integer)', 'execute') n`)).rows[0];
  ok(priv.a && !priv.n, 'duel_kviz_answer: prijavljeni da, anon ne');
}

// Izbor pitanja: bez ponavljanja dok ima neiskorištenih, tačan na svakoj poziciji ~25 %
{
  await db.exec('update public.kviz_questions set last_used_at = null');
  const seen = new Set();
  let repeats = 0;
  const pos = [0, 0, 0, 0];
  let badMix = 0;
  for (let i = 0; i < 400; i++) {
    await db.query('select public._kviz_new($1, 99)', [id]);
    const sx = await secret(id, 99);
    if (i < 15) for (const x of sx.ids) (seen.has(x) ? repeats++ : seen.add(x));
    for (const q of sx.qs) pos[q.c]++;
    const t = sx.ids.map((x) => json.find((q) => q.id === x).tezina);
    if (t.filter((v) => v === 1).length !== 4 || t.filter((v) => v === 3).length !== 2) badMix++;
  }
  ok(repeats === 0, 'prvih 15 partija bez ijednog ponovljenog pitanja');
  ok(badMix === 0, 'svaka od 400 partija ima 4/4/2');
  const tot = pos.reduce((a, b) => a + b, 0);
  ok(pos.every((p) => Math.abs(p / tot - 0.25) < 0.03), `tačan odgovor po pozicijama: ${pos.map((p) => ((100 * p) / tot).toFixed(1) + '%').join(' ')}`);
}

console.log(fails ? `\n${fails} PALO` : '\nSVE PROŠLO');
process.exit(fails ? 1 : 0);
