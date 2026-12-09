// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node grupa-kviz.mjs <putanja do repoa>` (Node 22.6+ zbog uvoza .ts fajla).
// Test 0030/0031 u PGlite (Supabase stub): Ko ne zna, ne zna u grupnoj igri — bodovanje =
// TS scoreKvizGrupa, izbor 15 pitanja (6/6/3), tajnost odgovora, rano zatvaranje kad svi
// odgovore, izlazak igrača, rokovi i sustizanje, prelaz na sljedeću rundu / kraj, prava.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const repo = process.argv[2];
const T = await import(pathToFileURL(join(repo, 'src/games/sestoboj/logic/grupaKviz.ts')).href);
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
await db.exec(readFileSync(join(migDir, '0030_sestoboj_grupa_kviz.sql'), 'utf8'));
await db.exec(readFileSync(join(migDir, '0031_sestoboj_grupa_kviz_on.sql'), 'utf8'));
console.log(`migracije ${migs[0].slice(0, 4)}–${migs.at(-1).slice(0, 4)} OK (0030/0031 dvaput)`);
await db.exec(readFileSync(join(repo, 'supabase/seed/kviz_questions.sql'), 'utf8'));

// --- _grupa_kviz_points = scoreKvizGrupa ---
{
  let seed = 7;
  const rnd = (n) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed % n;
  };
  const diff = [];
  const cases = [];
  for (let k = 0; k < 400; k++) {
    const n = 2 + rnd(5);
    const picks = Array.from({ length: n }, () => {
      const r = rnd(7);
      return r === 0 ? null : { c: r - 2, ms: [100, 200, 300][rnd(3)] }; // c −1..4 (4 = nikad tačno)
    }).map((p) => (p && p.c > 3 ? { c: 3, ms: p.ms } : p));
    cases.push({ correct: rnd(4), picks });
  }
  for (const c of cases) {
    const r = (await db.query('select public._grupa_kviz_points($1, $2) p', [c.correct, JSON.stringify(c.picks)])).rows[0].p;
    const ts = T.scoreKvizGrupa(c.correct, c.picks);
    if (r.join() !== ts.join()) diff.push(`${c.correct} ${JSON.stringify(c.picks)} sql=${r} ts=${ts}`);
  }
  ok(diff.length === 0, `_grupa_kviz_points = scoreKvizGrupa (${cases.length} slučajeva)${diff.length ? ': ' + diff[0] : ''}`);
  const tie = (await db.query(`select public._grupa_kviz_points(1, '[{"c":1,"ms":150},{"c":1,"ms":150},{"c":1,"ms":151},{"c":0,"ms":5},null,{"c":-1,"ms":9}]') p`)).rows[0].p;
  ok(tie.join() === '6,6,0,-3,0,0', `isti ms → oba najbrža +6, sporiji 0, netačan −3, bez odgovora / ne znam 0 (${tie})`);
}

// --- Partija ---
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
const secret = async (id, stage) =>
  (await db.query('select data from public.grupa_secrets where grupa_id = $1 and stage = $2', [id, stage])).rows[0]?.data;
/** Pomjeri rokove (i početak pitanja) unazad za ms. */
const shift = (id, ms) =>
  db.query(
    `update public.grupe set
       play_from = play_from - make_interval(secs => $2 / 1000.0),
       deadline = deadline - make_interval(secs => $2 / 1000.0),
       stage_data = case when stage_data ? 'q_from' and stage_data ->> 'q_from' is not null
         then jsonb_set(stage_data, '{q_from}', to_jsonb((stage_data ->> 'q_from')::timestamptz - make_interval(secs => $2 / 1000.0)))
         else stage_data end
     where id = $1`,
    [id, ms],
  );
/** Samo početak pitanja unazad (sljedeći odgovor je „sporiji“). */
const later = (id, ms) =>
  db.query(
    `update public.grupe set stage_data = jsonb_set(stage_data, '{q_from}',
       to_jsonb((stage_data ->> 'q_from')::timestamptz - make_interval(secs => $2 / 1000.0))) where id = $1`,
    [id, ms],
  );
/** Istekne rok trenutnog koraka (+ ms) i osnivač pozove sync. */
const expire = async (id, extra = 600) => {
  const g = await row(id);
  await shift(id, new Date(g.deadline) - Date.now() + extra);
  await call(g.owner, 'select public.grupa_sync($1) o', [id]);
  return row(id);
};
const answer = (uid, id, stage, q, c) => call(uid, 'select public.grupa_kviz_answer($1, $2, $3, $4) o', [id, stage, q, c]);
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
/** Stavi partiju na kviz (runda p_stage u spisku p_stages) i otvori prvo pitanje. */
const toKviz = async (id, stages) => {
  const kv = stages.indexOf('kviz');
  await db.query(`update public.grupe set stages = $2, stage = $3 where id = $1`, [id, stages, kv]);
  let g = await expire(id); // generate → play (intro)
  ok(g.phase === 'play' && g.stage_data.type === 'kviz' && g.stage_data.step === 'intro', 'kviz počinje uvodom');
  ok(g.stage_data.pitanje === null && g.stage_data.odgovori === null, 'u uvodu se pitanje još ne šalje');
  ok(new Date(g.deadline).getTime() === new Date(g.play_from).getTime(), 'rok uvoda = kraj vrtnje');
  g = await expire(id, 100); // intro → ask
  return g;
};

console.log('spisak rundi');
{
  const id = await newGroup(A, B);
  const g = await row(id);
  ok(g.stages.join() === 'rijec,rijec,broj,broj,kviz', `0031: ${g.stages.join(', ')}`);
}

console.log('runda s 3 igrača');
const id = await newGroup(A, B, C);
let g = await toKviz(id, ['kviz', 'rijec']);
const stage = g.stage;
const sec = await secret(id, stage);
ok(sec.qs.length === 15 && sec.picks.length === 3 && sec.picks.every((p) => p === null), '15 pitanja, izbori za 3 mjesta');
const tezOf = new Map(
  (await db.query('select id, tezina from public.kviz_questions where id = any($1)', [sec.ids])).rows.map((r) => [r.id, r.tezina]),
);
const tez = sec.ids.map((x) => tezOf.get(x));
const mix = [1, 2, 3].map((t) => tez.filter((x) => x === t).length).join('/');
ok(mix === '6/6/3', `težine 6/6/3 (${mix})`);
const order = sec.qs.map((q) => tezOf.get(q.id));
ok(order.every((t, i) => i === 0 || order[i - 1] <= t), 'od lakših ka težim');
ok(g.stage_data.step === 'ask' && g.stage_data.q === 0 && g.stage_data.n === 15, 'prvo pitanje');
ok(g.stage_data.pitanje === sec.qs[0].p && g.stage_data.odgovori.length === 4, 'pitanje i 4 odgovora su javni');
ok(!JSON.stringify(g.stage_data).includes('"c"') && g.stage_data.last === null, 'tačan odgovor nije u javnom dijelu');
ok(g.igraci.every((p) => p.submitted === false), 'niko još nije odgovorio');

const c0 = sec.qs[0].c;
const wrong = (c) => (c + 1) % 4;
await answer(B, id, stage, 0, c0);
await later(id, 150);
await answer(A, id, stage, 0, wrong(c0));
await answer(A, id, stage, 0, c0); // drugi odgovor se ignoriše
g = await row(id);
ok(g.stage_data.step === 'ask' && g.igraci.map((p) => p.submitted).join() === 'true,true,false', 'odgovorili: ana i bobo (semafor)');
ok(!JSON.stringify(g.stage_data).includes(String(c0) + ',"ms"') && g.stage_data.last === null, 'izbori su tajni dok pitanje traje');
const s1 = await secret(id, stage);
ok(s1.picks[0].c === wrong(c0) && s1.picks[1].c === c0 && s1.picks[0].ms > s1.picks[1].ms, 'izbori i vrijeme u tajni; dupli odgovor ignorisan');
ok((await answer(C, id, stage, 1, c0)).grupa.stage_data.step === 'ask', 'odgovor na drugo pitanje se ignoriše');
await later(id, 150);
await answer(C, id, stage, 0, c0);
g = await row(id);
ok(g.stage_data.step === 'show', 'svi odgovorili → pitanje se zatvara odmah');
const last = g.stage_data.last;
ok(last.correct === c0 && last.igraci.map((r) => r.pts).join() === '-3,6,0', `bodovi −3 / +6 / 0 (${last.igraci.map((r) => r.pts)})`);
ok(last.igraci.every((r) => typeof r.ms === 'number') && last.igraci[1].ms < last.igraci[2].ms, 'vremena svih igrača su javna');
ok(scores(g).join() === '-3,6,0' && g.stage_points[String(stage)].join() === '-3,6,0', 'bodovi odmah u igraci i stage_points');
ok(g.stage_data.hist.length === 1 && g.stage_data.hist[0].join() === '-3,6,0', 'historija');
const showLeft = new Date(g.deadline) - Date.now();
ok(showLeft > 3000 && showLeft <= 4100, `prikaz traje 4 s (${showLeft} ms)`);
ok((await secret(id, stage)).picks.every((p) => p === null), 'izbori obrisani za sljedeće pitanje');

console.log('sljedeće pitanje, „Ne znam“, istek roka');
g = await expire(id, 100);
ok(g.stage_data.step === 'ask' && g.stage_data.q === 1 && g.igraci.every((p) => !p.submitted), 'drugo pitanje, semafor poništen');
const c1 = sec.qs[1].c;
await answer(A, id, stage, 1, -1);
await answer(B, id, stage, 1, c1);
// rok prođe, cica ne odgovori → zatvara sync
g = await row(id);
await shift(id, new Date(g.deadline) - Date.now() + 200); // unutar 0,5 s grace
await call(A, 'select public.grupa_sync($1) o', [id]);
ok((await row(id)).stage_data.step === 'ask', 'u 0,5 s nakon roka pitanje je još otvoreno');
g = await expire(id, 600);
ok(g.stage_data.step === 'show' && g.stage_data.last.igraci.map((r) => `${r.c}:${r.pts}`).join() === `-1:0,${c1}:6,null:0`, 'ne znam 0, tačan +6, bez odgovora 0');
ok(scores(g).join() === '-3,12,0', `zbir ${scores(g)}`);

console.log('izlazak usred pitanja');
g = await expire(id, 100);
const c2 = sec.qs[2].c;
await answer(C, id, stage, 2, c2);
await answer(A, id, stage, 2, c2);
await call(B, 'select public.grupa_leave($1) o', [id]);
g = await row(id);
ok(g.igraci[1].left && g.stage_data.step === 'show', 'bobo izašao, ostali su odgovorili → pitanje zatvoreno');
ok(g.stage_data.last.igraci[1].c === null && g.stage_data.last.igraci[1].pts === 0, 'izašli igrač nema odgovor ni bodove');
ok(scores(g)[1] === 12, 'bodovi izašlog igrača zamrznuti');
ok((await err(B, 'select public.grupa_kviz_answer($1, $2, 3, 0) o', [id, stage])).includes('round_closed'), 'izašli igrač ne može odgovarati');

console.log('sustizanje (niko nije zvao sync)');
g = await row(id);
await shift(id, new Date(g.deadline) - Date.now() + 40_000);
await call(A, 'select public.grupa_sync($1) o', [id]);
g = await row(id);
ok(g.stage_data.hist.length >= 5 && g.stage_data.hist.length <= 6, `propuštena pitanja zatvorena jednim pozivom (${g.stage_data.hist.length} zatvorenih)`);
const live = new Date(g.deadline) - Date.now();
ok((g.stage_data.step === 'ask' && live > 9000 && live <= 10100) || (g.stage_data.step === 'show' && live > 3000 && live <= 4100),
  `zadnji korak dobija puno vrijeme (${g.stage_data.step}, ${live} ms)`);

console.log('kraj kviza → sljedeća runda');
if (g.stage_data.step === 'show') g = await expire(id, 100);
const before = scores(g);
await db.query(`update public.grupe set stage_data = jsonb_set(stage_data, '{q}', '14') where id = $1`, [id]);
const c14 = sec.qs[14].c;
await answer(A, id, stage, 14, c14);
await later(id, 100);
await answer(C, id, stage, 14, c14);
g = await row(id);
ok(g.stage === stage && g.stage_data.step === 'show' && g.stage_data.q === 14, 'zadnje pitanje zatvoreno');
g = await expire(id, 100);
ok(g.stage === stage + 1 && g.phase === 'generate' && g.stage_data === null, 'poslije zadnjeg pitanja odmah sljedeća runda (bez reveal)');
ok(g.igraci.every((p) => !p.submitted), 'nova runda: submitted poništen');
ok(scores(g)[0] === before[0] + 6 && scores(g)[2] === before[2], `bodovi zadnjeg pitanja upisani (${scores(g)})`);
const sp = g.stage_points[String(stage)];
ok(sp.reduce((a, b) => a + b, 0) === scores(g).reduce((a, b) => a + b, 0), `stage_points kviza = zbir bodova (${sp})`);

console.log('kraj kviza → kraj partije');
{
  const id2 = await newGroup(B, C, D);
  let h = await toKviz(id2, ['kviz']);
  const s2 = await secret(id2, h.stage);
  await db.query(`update public.grupe set stage_data = jsonb_set(stage_data, '{q}', '14') where id = $1`, [id2]);
  await answer(D, id2, h.stage, 14, s2.qs[14].c);
  await later(id2, 50);
  await answer(B, id2, h.stage, 14, s2.qs[14].c);
  await answer(C, id2, h.stage, 14, (s2.qs[14].c + 1) % 4);
  h = await row(id2);
  ok(h.stage_data.step === 'show' && scores(h).join() === '0,-3,6', `zadnje pitanje: ${scores(h)}`);
  h = await expire(id2, 100);
  ok(h.status === 'finished' && h.winner === D && !h.ended_early && h.deadline === null, 'kraj partije: dado pobjeđuje (istim UPDATE-om)');

  const id3 = await newGroup(C, D);
  h = await toKviz(id3, ['kviz']);
  const s3 = await secret(id3, h.stage);
  await db.query(`update public.grupe set stage_data = jsonb_set(stage_data, '{q}', '14') where id = $1`, [id3]);
  await answer(C, id3, h.stage, 14, -1);
  await answer(D, id3, h.stage, 14, -1);
  h = await expire(id3, 100);
  ok(h.status === 'finished' && h.winner === null, 'izjednačenje → bez pobjednika');
  void s3;
}

console.log('provjere i prava');
{
  const id4 = await newGroup(A, D);
  let h = await toKviz(id4, ['kviz']);
  ok((await err(A, 'select public.grupa_kviz_answer($1, $2, 0, 4) o', [id4, h.stage])).includes('invalid_answer'), 'izbor 4 odbijen');
  ok((await err(A, 'select public.grupa_kviz_answer($1, $2, 0, 0) o', [id4, h.stage + 1])).includes('round_closed'), 'pogrešna runda odbijena');
  ok((await err(A, `select public.grupa_submit($1, $2, '{"idx":[0]}') o`, [id4, h.stage])).includes('invalid_answer'), 'grupa_submit odbija kviz');
  ok((await err(C, 'select public.grupa_kviz_answer($1, $2, 0, 0) o', [id4, h.stage])).includes('grupa_not_found'), 'tuđa partija');
  await db.exec(`reset role; set role authenticated`);
  let helper = '';
  try {
    await db.query(`select public._grupa_kviz_advance($1)`, [id4]);
  } catch (x) {
    helper = x.message;
  }
  let sel = '';
  try {
    await db.query(`select * from public.grupa_secrets`);
  } catch (x) {
    sel = x.message;
  }
  await db.exec(`reset role; set role anon`);
  let anon = '';
  try {
    await db.query(`select public.grupa_kviz_answer($1, 0, 0, 0)`, [id4]);
  } catch (x) {
    anon = x.message;
  }
  await db.exec(`reset role`);
  ok(/permission denied/.test(helper), 'pomoćne funkcije nisu dostupne');
  ok(/permission denied/.test(sel), 'tajna nije dostupna klijentu');
  ok(/permission denied/.test(anon), 'anon ne smije pozvati grupa_kviz_answer');
}

console.log(fails ? `\n${fails} neuspjelo` : '\nsve prošlo');
process.exit(fails ? 1 : 0);
