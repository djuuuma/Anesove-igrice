// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node grupa-parovi.mjs <putanja do repoa>`.
// Test 0034/0035 u PGlite (Supabase stub): Parovi u grupnoj igri — isti komplet za sve, svako
// svoja tabla, jedan pokušaj po pojmu, 2 boda po paru, tajnost tuđih poteza dok runda traje,
// grupa_moje, zastario potez, rano zatvaranje kad svi završe, rok, izlazak igrača, prelaz, prava.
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
await db.exec(readFileSync(join(migDir, '0034_sestoboj_grupa_parovi.sql'), 'utf8'));
await db.exec(readFileSync(join(migDir, '0035_sestoboj_grupa_parovi_on.sql'), 'utf8'));
console.log(`migracije ${migs[0].slice(0, 4)}–${migs.at(-1).slice(0, 4)} OK (0034/0035 dvaput)`);

// Kompleti parova (seed nije učitan): dva kompleta.
const SETS = {
  'test-a': ['Spoji državu s glavnim gradom', [['Portugal', 'Lisabon'], ['Norveška', 'Oslo'], ['Mađarska', 'Budimpešta'], ['Irska', 'Dablin'], ['Finska', 'Helsinki'], ['Grčka', 'Atina'], ['Češka', 'Prag'], ['Rumunija', 'Bukurešt']]],
  'test-b': ['Spoji pisca s djelom', [['Andrić', 'Na Drini ćuprija'], ['Selimović', 'Derviš i smrt'], ['Kočić', 'Jazavac'], ['Ćopić', 'Orlovi'], ['Šantić', 'Emina'], ['Kulenović', 'Stojanka'], ['Sijarić', 'Bihorci'], ['Dizdar', 'Kameni spavač']]],
};
for (const [sid, [q, pairs]] of Object.entries(SETS)) {
  await db.query(`insert into public.parovi_sets (id, tema, pitanje, parovi) values ($1, 'test', $2, $3)`, [sid, q, JSON.stringify(pairs)]);
}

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
/** Kraj vrtnje: može se pogađati. */
const startPlay = (id) => db.query(`update public.grupe set play_from = now() - interval '1 second' where id = $1`, [id]);
const pick = (uid, id, stage, l, r) => call(uid, 'select public.grupa_parovi_pick($1, $2, $3, $4) o', [id, stage, l, r]);
const pickErr = (uid, id, stage, l, r) => err(uid, 'select public.grupa_parovi_pick($1, $2, $3, $4) o', [id, stage, l, r]);
const moje = (uid, id) => call(uid, 'select public.grupa_moje($1) o', [id]);
/** Pogrešan desni pojam za lijevi l (još nespojen kod igrača s potezima `ps`). */
const wrongR = (key, l, ps = []) => {
  const used = new Set(ps.filter((p) => p.ok).map((p) => p.r));
  return [0, 1, 2, 3, 4, 5, 6, 7].find((r) => r !== key[l] && !used.has(r));
};
/** Odigraj niz: true = tačno, false = promašaj (redom od trenutnog pojma). Vraća zadnji odgovor. */
const playSeq = async (uid, id, stage, key, seq) => {
  let out = null;
  let ps = (await moje(uid, id)).moje?.picks ?? [];
  for (const hit of seq) {
    const l = ps.length;
    out = await pick(uid, id, stage, l, hit ? key[l] : wrongR(key, l, ps));
    ps = out.moje.picks;
  }
  return out;
};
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
/** Stavi partiju na Parove (prema spisku rundi) i izvuci komplet. */
const toParovi = async (id, stages) => {
  await db.query(`update public.grupe set stages = $2, stage = $3 where id = $1`, [id, stages, stages.indexOf('parovi')]);
  return expire(id); // generate → play
};

console.log('spisak rundi');
{
  const id = await newGroup(A, B);
  const g = await row(id);
  ok(g.stages.join() === 'rijec,rijec,broj,broj,sifra,parovi,kviz', `0035: ${g.stages.join(', ')}`);
}

console.log('nova runda (3 igrača)');
const id = await newGroup(A, B, C);
let g = await toParovi(id, ['parovi', 'rijec']);
const stage = g.stage;
const sec = await secretOf(id, stage);
const key = sec.key;
const pairs = SETS[sec.set_id]?.[1];
ok(g.phase === 'play' && g.stage_data.type === 'parovi', 'runda Parova počinje');
ok(Array.isArray(key) && [...key].sort().join() === '0,1,2,3,4,5,6,7', `ključ u grupa_secrets je permutacija (${key})`);
ok(!!pairs && g.stage_data.pitanje === SETS[sec.set_id][0], `komplet ${sec.set_id}, pitanje javno`);
ok(pairs && g.stage_data.left.join() === pairs.map((p) => p[0]).join(), 'lijevi pojmovi redom');
ok(pairs && pairs.every((p, l) => g.stage_data.right[key[l]] === p[1]), 'desna kolona promiješana po ključu');
ok(g.stage_data.done.join() === '0,0,0' && g.stage_data.hits.join() === '0,0,0', 'javno: prazan napredak za 3 mjesta');
ok(Object.keys(g.stage_data).sort().join() === 'done,hits,left,pitanje,right,type', 'ključ nije u javnom dijelu');
const playMs = new Date(g.deadline) - new Date(g.play_from);
ok(playMs === 60_000, `60 s za spajanje (${playMs} ms)`);
const used = (await db.query(`select last_used_at from public.parovi_sets where id = $1`, [sec.set_id])).rows[0];
ok(used.last_used_at !== null, 'komplet označen kao korišten');

console.log('provjere poteza');
ok(/too_early/.test(await pickErr(A, id, stage, 0, key[0])), 'prije kraja vrtnje → too_early');
await startPlay(id);
ok(/invalid_answer/.test(await pickErr(A, id, stage, 0, 8)), 'desni 8 → invalid_answer');
ok(/invalid_answer/.test(await pickErr(A, id, stage, 0, -1)), 'desni −1 → invalid_answer');
ok(/invalid_answer/.test(await pickErr(A, id, stage, 0, null)), 'bez izbora → invalid_answer');
ok(/round_closed/.test(await pickErr(A, id, stage + 1, 0, key[0])), 'pogrešna runda → round_closed');
ok(/grupa_not_found/.test(await pickErr(D, id, stage, 0, key[0])), 'igrač izvan partije → grupa_not_found');
ok(/invalid_answer|round_closed/.test(await err(A, `select public.grupa_submit($1, $2, '{"idx":[1]}') o`, [id, stage])), 'grupa_submit ne prima Parove');
ok(/round_closed/.test(await err(A, `select public.grupa_skocko_guess($1, $2, '{1,2,3,4}') o`, [id, stage])), 'grupa_skocko_guess ne prima Parove');

console.log('potezi (ana: tačno, promašaj; bobo ništa)');
const m0 = await moje(B, id);
ok(m0.moje === null && m0.grupa.id === id, 'grupa_moje bez poteza → moje null');
let r = await pick(A, id, stage, 0, key[0]);
ok(r.moje.picks.length === 1 && r.moje.picks[0].ok === true && r.moje.picks[0].r === key[0], 'tačan par → ok');
ok(r.grupa.stage_data.done.join() === '1,0,0' && r.grupa.stage_data.hits.join() === '1,0,0', 'javno: ana 1/1');
r = await pick(A, id, stage, 0, key[1]);
ok(r.moje.picks.length === 1 && r.grupa.stage_data.done[0] === 1, 'zastario potez (isti pojam dvaput) se ignoriše');
ok(/invalid_answer/.test(await pickErr(A, id, stage, 1, key[0])), 'već spojen desni pojam → invalid_answer');
const miss = wrongR(key, 1, r.moje.picks);
r = await pick(A, id, stage, 1, miss);
ok(r.moje.picks[1].ok === false && r.moje.picks[1].l === 1 && r.moje.picks[1].r === miss, 'promašaj → par ostaje nespojen');
ok(r.grupa.stage_data.done.join() === '2,0,0' && r.grupa.stage_data.hits.join() === '1,0,0', 'javno: ana prošla 2, pogodila 1');
const pub = JSON.stringify((await row(id)).stage_data);
ok(!pub.includes('picks') && !pub.includes('"ok"') && !pub.includes('key'), 'potezi i ključ nisu u javnom redu');
const back = await moje(A, id);
ok(back.moje.picks.length === 2 && back.moje.picks[1].ok === false, 'grupa_moje vraća moju tablu');
ok((await moje(B, id)).moje === null, 'tuđa tabla se ne vidi');
// promašeni desni pojam se smije izabrati kasnije
r = await pick(A, id, stage, 2, miss);
ok(r.moje.picks.length === 3, 'promašeni desni pojam se može ponovo izabrati');

console.log('ana i bobo završe, cica završi → kraj runde');
// ana: ostatak tačno, osim ako je tačan desni već iskorišten (pa promašaj)
r = await playSeq(A, id, stage, key, [true, true, true, true, true]);
g = r.grupa;
ok(r.moje.picks.length === 8 && g.igraci[0].submitted, 'ana prošla svih 8 → završila');
ok(/round_closed/.test(await pickErr(A, id, stage, 7, 0)), 'potez poslije kraja table → round_closed');
ok(/invalid_answer/.test(await pickErr(A, id, stage, 8, 0)), 'deveti pojam ne postoji → invalid_answer');
const aPts = 2 * r.moje.picks.filter((p) => p.ok).length;
await playSeq(B, id, stage, key, [true, true, true, true, true, true, true, true]);
ok((await row(id)).phase === 'play', 'cica još igra');
r = await playSeq(C, id, stage, key, [false, false, true, false, true, false, false, true]);
g = r.grupa;
ok(g.phase === 'reveal', 'svi završili → runda odmah završava');
const res = g.stage_result;
ok(res.type === 'parovi' && res.key.join() === key.join(), 'ključ je javan u rezultatu');
ok(res.igraci.map((x) => x.picks.length).join() === '8,8,8', 'sve table u rezultatu');
ok(res.igraci.map((x) => x.points).join() === `${aPts},16,6`, `bodovi ${aPts} / 16 / 6 (${res.igraci.map((x) => x.points)})`);
ok(res.igraci.every((x) => x.points === 2 * x.picks.filter((p) => p.ok).length), 'bodovi = 2 × tačni parovi');
ok(scores(g).join() === `${aPts},16,6` && g.stage_points[String(stage)].join() === `${aPts},16,6`, 'bodovi u igraci i stage_points');
const revealMs = new Date(g.deadline) - Date.now();
ok(revealMs > 9000 && revealMs <= 10_100, `pregled traje 10 s (${revealMs} ms)`);
ok((await moje(C, id)).moje.picks.length === 8, 'grupa_moje i u pregledu');
ok(/round_closed/.test(await pickErr(C, id, stage, 8, 0)), 'poslije kraja → round_closed');
g = await expire(id);
ok(g.phase === 'generate' && g.stage === stage + 1 && g.stage_result === null, 'pregled → sljedeća runda');

console.log('istek roka');
{
  const id2 = await newGroup(A, B, C, D);
  let h = await toParovi(id2, ['parovi']);
  const st = h.stage;
  const k2 = (await secretOf(id2, st)).key;
  await startPlay(id2);
  await playSeq(A, id2, st, k2, [true, true, false]); // 4
  await playSeq(B, id2, st, k2, [true, true, true, true, true, true, true, true]); // 16, gotov
  await playSeq(C, id2, st, k2, [false]); // 0
  h = await row(id2);
  ok(h.phase === 'play' && h.stage_data.done.join() === '3,8,1,0', `napredak 3 / 8 / 1 / 0 (${h.stage_data.done})`);
  ok(h.igraci.map((p) => p.submitted).join() === 'false,true,false,false', 'završio samo bobo');
  await shift(id2, new Date(h.deadline) - Date.now() + 1000); // rok prošao, u okviru grace
  r = await pick(A, id2, st, 3, k2[3]);
  ok(r.moje.picks.length === 4 && r.grupa.phase === 'play', 'potez u okviru grace se prima');
  h = await expire(id2, 2600);
  ok(h.phase === 'reveal', 'rok → kraj runde (sync)');
  ok(h.stage_result.igraci.map((x) => x.points).join() === '6,16,0,0', `6 / 16 / 0 / 0 (${h.stage_result.igraci.map((x) => x.points)})`);
  ok(h.stage_result.igraci[3].picks.length === 0, 'prazna tabla u rezultatu');
  h = await expire(id2);
  ok(h.status === 'finished' && h.winner === B, 'zadnja runda → kraj partije, pobjednik bobo');
}

console.log('izjednačeni → isti bodovi, bez pobjednika');
{
  const id3 = await newGroup(A, B);
  await toParovi(id3, ['parovi']);
  const st = (await row(id3)).stage;
  const k3 = (await secretOf(id3, st)).key;
  await startPlay(id3);
  await playSeq(A, id3, st, k3, [true, false, true, false, true, false, true, false]);
  r = await playSeq(B, id3, st, k3, [false, true, false, true, false, true, false, true]);
  ok(r.grupa.phase === 'reveal' && r.grupa.stage_result.igraci.map((x) => x.points).join() === '8,8', 'oba 4 para → 8 i 8');
  const h = await expire(id3);
  ok(h.status === 'finished' && h.winner === null, 'izjednačeni → bez pobjednika');
}

console.log('izlazak igrača');
{
  const id4 = await newGroup(A, B, C);
  await toParovi(id4, ['parovi', 'rijec']);
  const st = (await row(id4)).stage;
  const k4 = (await secretOf(id4, st)).key;
  await startPlay(id4);
  await playSeq(A, id4, st, k4, [true, true, true, true, true, true, true, true]);
  await playSeq(C, id4, st, k4, [true, true]); // cica spoji 2, pa izađe → tabla se ne broji
  await playSeq(B, id4, st, k4, [true]);
  await call(C, 'select public.grupa_leave($1) o', [id4]);
  let h = await row(id4);
  ok(h.phase === 'play' && h.igraci[2].left, 'cica izašla, bobo još igra');
  ok(/round_closed/.test(await pickErr(C, id4, st, 2, k4[2])), 'izašli igrač ne može spajati');
  await playSeq(B, id4, st, k4, [false, false, false, false, false, false, false]);
  h = await row(id4);
  ok(h.phase === 'reveal', 'svi preostali završili → kraj runde');
  ok(h.stage_result.igraci.map((x) => x.points).join() === '16,2,0', `izašla cica dobija 0 (${h.stage_result.igraci.map((x) => x.points)})`);
  ok(h.stage_result.igraci[2].picks.length === 0, 'tabla izašlog igrača se ne prikazuje');

  const id5 = await newGroup(A, B, C);
  await toParovi(id5, ['parovi', 'rijec']);
  const st5 = (await row(id5)).stage;
  const k5 = (await secretOf(id5, st5)).key;
  await startPlay(id5);
  await playSeq(A, id5, st5, k5, [true, true, true, true, true, true, true, true]);
  await playSeq(B, id5, st5, k5, [true, true, true, true, true, true, false, false]);
  h = (await call(C, 'select public.grupa_leave($1) o', [id5])).grupa;
  ok(h.phase === 'reveal' && h.stage_result.igraci.map((x) => x.points).join() === '16,12,0', 'izlazak zadnjeg koji igra → runda odmah završava');

  const id6 = await newGroup(A, B);
  await toParovi(id6, ['parovi']);
  await call(B, 'select public.grupa_leave($1) o', [id6]);
  h = await row(id6);
  ok(h.status === 'finished' && h.ended_early, 'ostao jedan igrač → partija prekinuta');
}

console.log('drugi komplet u istoj partiji');
{
  const id8 = await newGroup(A, B);
  await db.query(`update public.grupe set stages = '{parovi,parovi}', stage = 0 where id = $1`, [id8]);
  await expire(id8);
  const first = (await secretOf(id8, 0)).set_id;
  await db.query(`update public.grupe set stage = 1, phase = 'generate', deadline = now() where id = $1`, [id8]);
  await call(A, 'select public.grupa_sync($1) o', [id8]);
  const second = (await secretOf(id8, 1)).set_id;
  ok(!!first && !!second && first !== second, `isti komplet se ne ponavlja u partiji (${first} → ${second})`);
}

console.log('prava');
{
  const priv = (await db.query(`select
      has_table_privilege('authenticated', 'public.grupa_answers', 'select') a,
      has_table_privilege('authenticated', 'public.grupa_secrets', 'select') s,
      has_table_privilege('authenticated', 'public.parovi_sets', 'select') ps,
      has_function_privilege('authenticated', 'public._grupa_parovi_resolve(uuid)', 'execute') r,
      has_function_privilege('authenticated', 'public._grupa_parovi_new(uuid, integer, integer)', 'execute') n,
      has_function_privilege('authenticated', 'public._grupa_parovi_key(uuid, integer)', 'execute') x,
      has_function_privilege('authenticated', 'public._grupa_parovi_seconds()', 'execute') sec,
      has_function_privilege('authenticated', 'public._grupa_generate(uuid)', 'execute') gen,
      has_function_privilege('authenticated', 'public.grupa_parovi_pick(uuid, integer, integer, integer)', 'execute') pk,
      has_function_privilege('authenticated', 'public.grupa_leave(uuid)', 'execute') lv,
      has_function_privilege('anon', 'public.grupa_parovi_pick(uuid, integer, integer, integer)', 'execute') ap,
      has_function_privilege('anon', 'public.grupa_leave(uuid)', 'execute') al`)).rows[0];
  ok(!priv.a && !priv.s && !priv.ps, 'klijent ne čita grupa_answers, grupa_secrets ni parovi_sets');
  ok(!priv.r && !priv.n && !priv.x && !priv.sec && !priv.gen, 'pomoćne funkcije nisu dostupne');
  ok(priv.pk && priv.lv, 'prijavljeni smiju grupa_parovi_pick i grupa_leave');
  ok(!priv.ap && !priv.al, 'anon ne smije ništa od toga');
}

console.log(fails ? `\n${fails} PALO` : '\nsve prošlo');
process.exit(fails ? 1 : 0);
