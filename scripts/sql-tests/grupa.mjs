// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node grupa.mjs <putanja do repoa>`.
// Test 0029 u PGlite (Supabase stub): grupna igra — čekaonica (pridruživanje, spremnost, početak,
// izlazak, puna soba, istek), kodovi soba, Slagalica i Moj broj (bodovanje i izjednačenja kao u
// src/games/sestoboj/logic/grupa.ts), izlazak igrača usred partije, kraj s pobjednikom /
// izjednačenjem / prijevremeni kraj, nastavak partije i prava.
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
for (const f of readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort()) {
  await db.exec(readFileSync(join(migDir, f), 'utf8'));
}
await db.exec(readFileSync(join(migDir, '0029_sestoboj_grupe.sql'), 'utf8')); // ponovno pokretanje

const U = (c) => `00000000-0000-0000-0000-00000000000${c}`;
const [A, B, C, D, E, F, G] = ['a', 'b', 'c', 'd', 'e', 'f', '1'].map(U);
const names = { [A]: 'ana', [B]: 'bobo', [C]: 'cica', [D]: 'dado', [E]: 'eno', [F]: 'fifi', [G]: 'goga' };
for (const [id, n] of Object.entries(names)) {
  await db.query(`insert into auth.users values ($1, $2, $3)`, [id, `${n}@anesove-igrice.local`, { username: n }]);
}
// Računar u Slagalici: fiksna riječ (u pravoj bazi zavisi od rječnika).
let computerLen = 5;
const setComputer = (len) =>
  db.exec(`create or replace function public._slagalica_computer(p_letters text[]) returns jsonb
    language sql volatile set search_path = '' as $$ select jsonb_build_object('word', 'racun', 'len', ${len}) $$;`);
await setComputer(computerLen);
// Rječnik za test: slova a k u ć a r o t i n e lj (indeksi 0..11).
const LETTERS = ['a', 'k', 'u', 'ć', 'a', 'r', 'o', 't', 'i', 'n', 'e', 'lj'];
await db.exec(`insert into public.slagalica_words (word, len) values
  ('kurta', 5), ('rakun', 5), ('kotari', 6), ('kora', 4), ('akuratno', 8) on conflict do nothing`);
const idx = (word) => {
  const used = [];
  for (const ch of word) {
    const i = LETTERS.findIndex((t, j) => t === ch && !used.includes(j));
    if (i < 0) throw new Error(`nema slova ${ch} za ${word}`);
    used.push(i);
  }
  return used;
};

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
const shift = (id, ms) =>
  db.query(
    `update public.grupe set
       play_from = play_from - make_interval(secs => $2 / 1000.0),
       deadline = deadline - make_interval(secs => $2 / 1000.0)
     where id = $1`,
    [id, ms],
  );
/** Istekne rok trenutne faze i jedan igrač pozove sync. */
const expire = async (id) => {
  const g = await row(id);
  await shift(id, new Date(g.deadline) - Date.now() + 2500);
  await call(g.owner, 'select public.grupa_sync($1) o', [id]);
  return row(id);
};
/** generate → play, i postavi poznat zadatak. */
const toPlay = async (id, data) => {
  let g = await row(id);
  if (g.phase === 'generate') g = await expire(id);
  if (data) await db.query(`update public.grupe set stage_data = $2 where id = $1`, [id, { ...g.stage_data, ...data }]);
  return row(id);
};
const submit = (uid, id, stage, answer) => call(uid, 'select public.grupa_submit($1, $2, $3) o', [id, stage, answer]);
const scores = (g) => g.igraci.map((p) => p.score);
const newGroup = async (owner, ...others) => {
  const g = (await call(owner, 'select public.grupa_create() o')).grupa;
  for (const u of others) {
    await call(u, 'select public.grupa_join($1) o', [g.code]);
    await call(u, 'select public.grupa_ready($1) o', [g.id]);
  }
  return g;
};

// ---------------------------------------------------------------------------
console.log('čekaonica');
let g = (await call(A, 'select public.grupa_create() o')).grupa;
ok(g.status === 'waiting' && g.phase === 'lobby' && /^[A-Z2-9]{4}$/.test(g.code), `nova soba ${g.code}`);
ok(g.igraci.length === 1 && g.igraci[0].ready === true && g.owner === A, 'osnivač je u sobi i spreman');
await call(B, 'select public.grupa_join($1) o', [g.code.toLowerCase() + ' ']);
await call(C, 'select public.grupa_join($1) o', [g.code]);
await call(C, 'select public.grupa_join($1) o', [g.code]); // ponovni ulazak
g = await row(g.id);
ok(g.igraci.map((p) => `${p.seat}:${p.name}`).join(' ') === '0:ana 1:bobo 2:cica', 'mjesta po redu ulaska, ponovni ulazak ne duplira');
ok(g.clanovi.length === 3, 'clanovi = svi igrači');
ok((await err(B, 'select public.grupa_start($1) o', [g.id])).includes('not_owner'), 'samo osnivač pokreće');
ok((await err(A, 'select public.grupa_start($1) o', [g.id])).includes('not_all_ready'), 'ne može dok nisu svi spremni');
await call(B, 'select public.grupa_ready($1) o', [g.id]);
await call(C, 'select public.grupa_ready($1) o', [g.id]);
await call(C, 'select public.grupa_ready($1, false) o', [g.id]);
ok((await row(g.id)).igraci[2].ready === false, 'spremnost se može poništiti');
await call(B, 'select public.grupa_leave($1) o', [g.id]);
g = await row(g.id);
ok(g.igraci.map((p) => `${p.seat}:${p.name}`).join(' ') === '0:ana 1:cica' && !g.clanovi.includes(B), 'izlazak iz čekaonice: mjesta se ponovo numerišu');
ok((await err(B, 'select public.grupa_sync($1) o', [g.id])).includes('grupa_not_found'), 'ko je izašao iz čekaonice više ne vidi sobu');
await call(C, 'select public.grupa_leave($1) o', [g.id]);
ok((await err(A, 'select public.grupa_start($1) o', [g.id])).includes('not_enough_players'), 'treba bar 2 igrača');
await call(A, 'select public.grupa_leave($1) o', [g.id]);
ok((await row(g.id)).status === 'cancelled', 'osnivač izađe → soba otkazana');

const full = await newGroup(A, B, C, D, E, F);
ok((await row(full.id)).igraci.length === 6, '6 igrača u sobi');
ok((await err(G, 'select public.grupa_join($1) o', [full.code])).includes('grupa_full'), 'sedmi ne može ući');
// Ulazak u drugu sobu: iz prethodne sobe koja čeka se izlazi, svoja se otkazuje.
const other = (await call(G, 'select public.grupa_create() o')).grupa;
await call(F, 'select public.grupa_join($1) o', [other.code]);
ok((await row(full.id)).igraci.length === 5 && !(await row(full.id)).clanovi.includes(F), 'ulazak u drugu sobu izbaci iz prethodne');
await call(G, 'select public.grupa_join($1) o', [full.code]);
ok((await row(other.id)).status === 'cancelled', 'osnivač uđe u tuđu sobu → njegova se otkazuje');
for (const u of [A]) await call(u, 'select public.grupa_leave($1) o', [full.id]);

console.log('kodovi');
const duel = (await call(B, 'select public.duel_create() o')).duel;
const grp = (await call(C, 'select public.grupa_create() o')).grupa;
ok(duel.code !== grp.code, 'dvoboj i grupa dobiju različite kodove');
ok((await err(D, 'select public.grupa_join($1) o', [duel.code])).includes('grupa_not_found'), 'kod dvoboja nije kod grupe');
ok((await err(D, 'select public.duel_join($1) o', [grp.code])).includes('duel_not_found'), 'kod grupe nije kod dvoboja');
await call(B, 'select public.grupa_join($1) o', [grp.code]);
ok((await db.query('select status from public.duels where id = $1', [duel.id])).rows[0].status === 'cancelled', 'ulazak u grupu otkaže moj dvoboj koji čeka');
await db.query(`update public.grupe set created_at = now() - interval '16 minutes' where id = $1`, [grp.id]);
ok((await err(D, 'select public.grupa_join($1) o', [grp.code])).includes('grupa_not_found'), 'soba starija od 15 min se ne može naći');
await call(C, 'select public.grupa_sync($1) o', [grp.id]);
ok((await row(grp.id)).status === 'cancelled', 'sync otkaže sobu koja predugo čeka');
const taken = await db.query(`select count(*)::int n from public.grupe where status = 'waiting' group by code having count(*) > 1`);
ok(taken.rows.length === 0, 'kod jedinstven među sobama koje čekaju');

// ---------------------------------------------------------------------------
console.log('partija: Slagalica i Moj broj');
g = await newGroup(A, B, C);
const id = g.id;
await call(A, 'select public.grupa_start($1) o', [id]);
g = await row(id);
ok(g.status === 'playing' && g.phase === 'generate' && g.stages.join(',') === 'rijec,rijec,broj,broj', `počelo: ${g.stages}`);
ok((await err(D, 'select public.grupa_join($1) o', [g.code])).includes('grupa_not_found'), 'nakon početka niko ne ulazi');
ok((await err(D, 'select public.grupa_sync($1) o', [id])).includes('grupa_not_found'), 'tuđi igrač ne vidi partiju');
await call(A, 'select public.grupa_sync($1) o', [id]);
ok((await row(id)).phase === 'generate', 'zadatak se ne izvlači prije roka');
g = await toPlay(id, { letters: LETTERS });
ok(g.phase === 'play' && g.stage_data.type === 'rijec' && new Date(g.play_from) > new Date(), 'runda 1: slova izvučena, vrtnja traje');

// Runda 1: ana i bobo po 5 slova (kao računar) → +6 +3 obojici; cica neispravna riječ.
await submit(A, id, 0, { idx: idx('kurta') });
ok((await err(A, 'select public.grupa_submit($1, 0, $2) o', [id, { idx: idx('rakun') }])) === '', 'drugi odgovor se ignoriše bez greške');
await submit(B, id, 0, { idx: idx('rakun') });
ok((await row(id)).phase === 'play', 'čeka se i treći igrač');
ok((await row(id)).igraci.map((p) => p.submitted).join() === 'true,true,false', 'vidi se ko je predao');
await submit(C, id, 0, { idx: [0, 1, 2] });
g = await row(id);
ok(g.phase === 'reveal', 'svi predali → runda odmah završava');
ok(scores(g).join() === '14,14,0', `bodovi runde 1: ${scores(g)} (5+6+3, 5+6+3, 0)`);
ok(g.stage_result.igraci[0].word === 'kurta' && g.stage_result.igraci[2].valid === false && g.stage_result.computer.len === 5, 'rezultat: riječi i računar');
ok(JSON.stringify(g.stage_points) === '{"0":[14,14,0]}', 'bodovi po rundi');

// Runda 2: ana 6, bobo 4, cica ne preda; računar 8 → bez bonusa.
await setComputer(8);
g = await expire(id);
ok(g.stage === 1 && g.phase === 'generate' && g.igraci.every((p) => !p.submitted), 'runda 2: predaje poništene');
g = await toPlay(id, { letters: LETTERS });
await submit(A, id, 1, { idx: idx('kotari') });
await submit(B, id, 1, { idx: idx('kora') });
g = await expire(id);
ok(g.phase === 'reveal' && scores(g).join() === '26,18,0', `rok istekao → bodovi ${scores(g)} (6+6, 4, 0)`);

// Runda 3: Moj broj, ana i bobo tačno (oba 10), cica dalje.
g = await expire(id);
g = await toPlay(id, { numbers: [3, 7, 2, 9, 15, 75], target: 21 });
ok(g.stage_data.type === 'broj', 'runda 3: Moj broj');
await submit(A, id, 2, { rpn: [0, 1, '*'] }); // 21
await submit(B, id, 2, { rpn: [4, 1, '-'] }); // 15-7 = 8
await submit(C, id, 2, { rpn: [5] }); // 75
g = await row(id);
ok(scores(g).join() === '36,18,0', `samo najbliži dobija 10: ${scores(g)}`);
ok(g.stage_result.igraci.map((r) => r.value).join() === '21,8,75', 'rezultat: vrijednosti izraza');

// Runda 4: bobo izađe; ana i cica jednako blizu (razlika 2) → oboje 10.
g = await expire(id);
g = await toPlay(id, { numbers: [3, 7, 2, 9, 15, 75], target: 19 });
await submit(A, id, 3, { rpn: [0, 1, '*'] }); // 21
await submit(C, id, 3, { rpn: [4, 2, '+'] }); // 17
ok((await row(id)).phase === 'play', 'bobo još nije predao');
await call(B, 'select public.grupa_leave($1) o', [id]);
g = await row(id);
ok(g.igraci[1].left === true && g.phase === 'reveal', 'bobo izašao → ostali su predali, runda završava');
ok(scores(g).join() === '46,18,10', `jednako blizu → svi po 10, bobo zamrznut: ${scores(g)}`);
ok((await err(B, 'select public.grupa_submit($1, 3, $2) o', [id, { rpn: [0] }])).includes('round_closed'), 'izašli ne može predati');
ok((await call(B, 'select public.grupa_my_active() o')) === null, 'izašlom igraču partija više nije aktivna');
ok((await call(C, 'select public.grupa_my_active() o')).grupa.id === id, 'ostalima jeste (nastavak nakon osvježavanja)');
g = await expire(id);
ok(g.status === 'finished' && g.winner === A && !g.ended_early, 'kraj: ana pobjednik');
ok(JSON.stringify(g.stage_points) === '{"0":[14,14,0],"1":[12,4,0],"2":[10,0,0],"3":[10,0,10]}', 'bodovi po rundama za cijelu partiju');
const before = g.updated_at.getTime();
await call(A, 'select public.grupa_sync($1) o', [id]);
ok((await row(id)).updated_at.getTime() === before, 'sync nakon kraja ništa ne mijenja');
ok((await call(A, 'select public.grupa_my_active() o')) === null, 'završena partija nije aktivna');
ok((await err(A, 'select public.grupa_submit($1, 0, $2) o', [id, { idx: [0, 1, 2] }])).includes('round_closed'), 'stara runda je zatvorena');

console.log('izjednačenje i prijevremeni kraj');
const tie = await newGroup(D, E);
await call(D, 'select public.grupa_start($1) o', [tie.id]);
await db.query(`update public.grupe set stages = '{broj}' where id = $1`, [tie.id]);
await toPlay(tie.id, { numbers: [3, 7, 2, 9, 15, 75], target: 21 });
await submit(D, tie.id, 0, { rpn: [0, 1, '*'] });
await submit(E, tie.id, 0, { rpn: [1, 0, '*'] });
g = await expire(tie.id);
ok(g.status === 'finished' && g.winner === null && scores(g).join() === '10,10', 'izjednačenje za prvo mjesto → bez pobjednika');

const early = await newGroup(E, F, G);
await call(E, 'select public.grupa_start($1) o', [early.id]);
await call(F, 'select public.grupa_leave($1) o', [early.id]);
ok((await row(early.id)).status === 'playing', 'jedan izašao, dvoje igra dalje');
await call(G, 'select public.grupa_leave($1) o', [early.id]);
g = await row(early.id);
ok(g.status === 'finished' && g.ended_early && g.winner === null, 'ostao jedan → kraj bez pobjednika');

console.log('rang-lista pobjeda');
await db.exec(`create or replace function public._duel_stages() returns text[] language sql immutable
  set search_path = '' as $$ select array['broj']::text[] $$;`);
// Dvoboj: bobo pobijedi cicu (bliže cilju).
const d = (await call(B, 'select public.duel_create() o')).duel;
await call(C, 'select public.duel_join($1) o', [d.code]);
await call(B, 'select public.duel_ready($1) o', [d.id]);
await call(C, 'select public.duel_ready($1) o', [d.id]);
await call(B, 'select public.duel_generate($1) o', [d.id]);
await db.query(`update public.duels set stage_data = '{"type":"broj","numbers":[3,7,2,9,15,75],"target":21}' where id = $1`, [d.id]);
await call(B, 'select public.duel_submit($1, 0, $2) o', [d.id, { rpn: [0, 1, '*'] }]);
await call(C, 'select public.duel_submit($1, 0, $2) o', [d.id, { rpn: [5] }]);
await db.query(`update public.duels set deadline = now() - interval '1 second' where id = $1`, [d.id]);
await call(B, 'select public.duel_sync($1) o', [d.id]);
ok((await db.query('select winner from public.duels where id = $1', [d.id])).rows[0].winner === B, 'dvoboj: bobo pobijedio');
await db.query(`select set_config('test.uid', $1, false)`, [C]);
const board = (await db.query('select * from public.get_duel_wins_leaderboard(50)')).rows;
const fmt = board.map((r) => `${r.rank}.${r.username}=${r.wins}`).join(' ');
ok(fmt === '1.ana=1 1.bobo=1', `grupe i dvoboji zajedno, bez izjednačenja i prijevremenog kraja (${fmt})`);

console.log('prava');
await db.exec(`set role authenticated`);
await db.query(`select set_config('test.uid', $1, false)`, [C]);
const seen = (await db.query('select clanovi from public.grupe')).rows;
ok(seen.length > 0 && seen.every((r) => r.clanovi.includes(C)), `igrač vidi samo svoje grupe (${seen.length})`);
for (const t of ['grupa_answers', 'grupa_secrets']) {
  let e = '';
  try {
    await db.query(`select * from public.${t}`);
  } catch (x) {
    e = x.message;
  }
  ok(/permission denied/.test(e), `${t}: klijent ne može čitati`);
}
let upd = '';
try {
  await db.query(`update public.grupe set igraci = '[]'`);
} catch (x) {
  upd = x.message;
}
ok(/permission denied/.test(upd), 'klijent ne može mijenjati grupe direktno');
let helper = '';
try {
  await db.query(`select public._grupa_finish($1, false)`, [id]);
} catch (x) {
  helper = x.message;
}
ok(/permission denied/.test(helper), 'pomoćne funkcije nisu dostupne');
await db.exec(`reset role; set role anon`);
let anon = '';
try {
  await db.query('select public.grupa_create()');
} catch (x) {
  anon = x.message;
}
await db.exec(`reset role`);
ok(/permission denied/.test(anon), 'anon ne smije pozvati grupa_create');

console.log(fails ? `\n${fails} neuspjelo` : '\nsve prošlo');
process.exit(fails ? 1 : 0);
