// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node revans.mjs <putanja do repoa>`.
// Test 0044 u PGlite (Supabase stub): „Revanš“ na kraju dvoboja i grupne partije — prvi igrač
// napravi sobu i upiše je u stari red (revans_id / revans_by), ostali istim RPC-om uđu jednim
// dodirom (spremni), kroz revanš ulaze samo igrači stare partije, nova soba kad stara više ne
// čeka, vrijeme pobjede (updated_at) se ne mijenja, ponovno pokretanje migracije i prava.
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
const MIG = '0044_sestoboj_revans.sql';
for (const f of readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort()) await db.exec(readFileSync(join(migDir, f), 'utf8'));
await db.exec(readFileSync(join(migDir, MIG), 'utf8')); // ponovno pokretanje

const U = (c) => `00000000-0000-0000-0000-00000000000${c}`;
const [A, B, C, D, E, F, G, H] = ['a', 'b', 'c', 'd', 'e', 'f', '1', '2'].map(U);
const names = { [A]: 'ana', [B]: 'bobo', [C]: 'cica', [D]: 'dado', [E]: 'eno', [F]: 'fifi', [G]: 'goga', [H]: 'hana' };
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
/** Kao klijent (uloga authenticated ili anon), za provjeru prava. */
const asRole = async (uid, sql, role = 'authenticated') => {
  await db.exec('reset role');
  await db.query(`select set_config('test.uid', $1, false)`, [uid]);
  await db.exec(`set role ${role}`);
  try {
    return { rows: (await db.query(sql)).rows };
  } catch (e) {
    return { error: e.message };
  } finally {
    await db.exec('reset role');
  }
};
const duel = async (id) => (await db.query('select * from public.duels where id = $1', [id])).rows[0];
const grupa = async (id) => (await db.query('select * from public.grupe where id = $1', [id])).rows[0];
const count = async (sql) => Number((await db.query(sql)).rows[0].n);
const duelRevans = (uid, id) => call(uid, 'select public.duel_revans($1) o', [id]);
const grupaRevans = (uid, id) => call(uid, 'select public.grupa_revans($1) o', [id]);

/** Dvoboj A protiv B, završen predajom (najkraći put do `finished`). */
const finishedDuel = async (p1, p2) => {
  const d = (await call(p1, 'select public.duel_create() o')).duel;
  await call(p2, 'select public.duel_join($1) o', [d.code]);
  await call(p1, 'select public.duel_ready($1) o', [d.id]);
  await call(p2, 'select public.duel_ready($1) o', [d.id]);
  await call(p2, 'select public.duel_leave($1) o', [d.id]);
  return duel(d.id);
};

// ---------------------------------------------------------------------------
console.log('migracija');
const cols = (await db.query(`select table_name, column_name from information_schema.columns
  where table_schema = 'public' and column_name in ('revans_id', 'revans_by') order by 1, 2`)).rows;
ok(cols.map((c) => `${c.table_name}.${c.column_name}`).join(' ') === 'duels.revans_by duels.revans_id grupe.revans_by grupe.revans_id',
  'kolone revans_id / revans_by u duels i grupe');

// ---------------------------------------------------------------------------
console.log('dvoboj');
const old = await finishedDuel(A, B);
ok(old.status === 'finished' && old.winner === A && old.revans_id === null, 'stara partija završena, bez revanša');
const out = (await call(A, 'select public._duel_out($1) o', [old.id])).duel;
ok('revans_id' in out && out.revans_id === null, 'red za klijenta ima kolonu revans_id (novi klijent tako zna da baza ima revanš)');

ok((await err(C, 'select public.duel_revans($1) o', [old.id])).includes('duel_not_found'), 'treći igrač ne može kroz revanš');
const live = (await call(C, 'select public.duel_create() o')).duel;
await call(D, 'select public.duel_join($1) o', [live.code]);
ok((await err(C, 'select public.duel_revans($1) o', [live.id])).includes('revans_closed'), 'partija u toku nema revanš');

const wonAt = old.updated_at;
let r = (await duelRevans(B, old.id)).duel;
let o = await duel(old.id);
ok(r.status === 'waiting' && r.p1 === B && r.p2 === null && /^[A-Z2-9]{4}$/.test(r.code), `B traži revanš → nova soba ${r.code} čeka (B je osnivač)`);
ok(o.revans_id === r.id && o.revans_by === B, 'stari red: revans_id = nova soba, revans_by = B');
ok(o.updated_at.getTime() === wonAt.getTime() && o.winner === A, 'stari red: updated_at (vrijeme pobjede) i pobjednik isti');
ok(JSON.stringify(r.stages) === JSON.stringify((await db.query('select public._duel_stages() s')).rows[0].s), 'revanš igra punu partiju (_duel_stages)');
const again = (await duelRevans(B, old.id)).duel;
ok(again.id === r.id && (await count(`select count(*) n from public.duels where p1 = '${B}' and status = 'waiting'`)) === 1,
  'drugi dodir osnivača vrati istu sobu (ne pravi novu)');

// A je u međuvremenu napravio svoju sobu i ušao u grupnu čekaonicu — revanš ih zatvara.
const mine = (await call(A, 'select public.duel_create() o')).duel;
const lob = (await call(E, 'select public.grupa_create() o')).grupa;
await call(A, 'select public.grupa_join($1) o', [lob.code]);
ok((await duel(mine.id)).status === 'cancelled', '(ulazak u grupu otkaže moju sobu — postojeće pravilo)');
const mine2 = (await call(A, 'select public.duel_create() o')).duel; // opet soba koja čeka
r = (await duelRevans(A, old.id)).duel;
ok(r.status === 'playing' && r.phase === 'ready' && r.p1 === B && r.p2 === A, 'A prihvati jednim dodirom → partija, faza ready');
ok(r.p2_ready === true && r.p1_ready === false, 'A je odmah spreman, osnivač B još pritisne „Spreman sam“');
ok((await duel(mine2.id)).status === 'cancelled', 'moja soba koja je čekala je otkazana');
ok(!(await grupa(lob.id)).clanovi.includes(A), 'iz grupne čekaonice sam izašao');
ok((await duelRevans(A, old.id)).duel.id === r.id && (await duelRevans(B, old.id)).duel.id === r.id, 'ponovni dodir obojice vrati istu partiju');
await call(B, 'select public.duel_ready($1) o', [r.id]);
ok((await duel(r.id)).phase === 'generate', 'osnivač spreman → prva runda počinje');
ok((await duel(old.id)).updated_at.getTime() === wonAt.getTime(), 'vrijeme pobjede stare partije i dalje isto');

console.log('dvoboj: soba za revanš više ne čeka');
const old2 = await finishedDuel(A, B);
const r2 = (await duelRevans(A, old2.id)).duel;
await call(A, 'select public.duel_leave($1) o', [r2.id]); // A otkaže sobu
ok((await duel(r2.id)).status === 'cancelled', 'A otkaže svoju sobu za revanš');
const r3 = (await duelRevans(B, old2.id)).duel;
o = await duel(old2.id);
ok(r3.id !== r2.id && r3.status === 'waiting' && r3.p1 === B && o.revans_id === r3.id && o.revans_by === B,
  'B onda napravi novu sobu (revans_by = B)');
// U sobu za revanš uđe neko drugi s kodom (obična soba) → sljedeći revanš je nova soba.
await call(C, 'select public.duel_join($1) o', [r3.code]);
const r4 = (await duelRevans(A, old2.id)).duel;
ok(r4.id !== r3.id && r4.p1 === A && (await duel(old2.id)).revans_id === r4.id, 'kad je u sobu ušao neko drugi, A pravi novu');
// Istekla soba (stara 2 sata) se ne prihvata.
await db.query(`update public.duels set created_at = now() - interval '3 hours' where id = $1`, [r4.id]);
const r5 = (await duelRevans(B, old2.id)).duel;
ok(r5.id !== r4.id && r5.p1 === B, 'istekla soba za revanš → nova');

// ---------------------------------------------------------------------------
console.log('grupa');
const g0 = (await call(A, 'select public.grupa_create() o')).grupa;
for (const u of [B, C]) {
  await call(u, 'select public.grupa_join($1) o', [g0.code]);
  await call(u, 'select public.grupa_ready($1) o', [g0.id]);
}
await call(A, 'select public.grupa_start($1) o', [g0.id]);
ok((await err(B, 'select public.grupa_revans($1) o', [g0.id])).includes('revans_closed'), 'partija u toku nema revanš');
// Kraj partije (pravila bodovanja testira grupa.mjs).
await db.query(`update public.grupe set status = 'finished', winner = $2, deadline = null where id = $1`, [g0.id, B]);
const gWonAt = (await grupa(g0.id)).updated_at;
ok((await err(D, 'select public.grupa_revans($1) o', [g0.id])).includes('grupa_not_found'), 'neko izvan partije ne može kroz revanš');
let gr = (await grupaRevans(C, g0.id)).grupa;
let go = await grupa(g0.id);
ok(gr.status === 'waiting' && gr.owner === C && gr.igraci.length === 1 && gr.igraci[0].ready === true, 'C traži revanš → nova čekaonica, C je osnivač');
ok(go.revans_id === gr.id && go.revans_by === C, 'stari red: revans_id / revans_by');
ok(go.updated_at.getTime() === gWonAt.getTime() && go.winner === B, 'stari red: vrijeme pobjede i pobjednik isti');
ok((await grupaRevans(C, g0.id)).grupa.id === gr.id && (await count(`select count(*) n from public.grupe where owner = '${C}' and status = 'waiting'`)) === 1,
  'drugi dodir osnivača vrati istu sobu');
gr = (await grupaRevans(A, g0.id)).grupa;
gr = (await grupaRevans(B, g0.id)).grupa;
ok(gr.igraci.map((p) => `${p.seat}:${p.name}:${p.ready}`).join(' ') === '0:cica:true 1:ana:true 2:bobo:true', 'A i B uđu jednim dodirom, odmah spremni');
ok((await grupaRevans(B, g0.id)).grupa.igraci.length === 3, 'ponovni dodir ne duplira igrača');
await call(C, 'select public.grupa_start($1) o', [gr.id]);
ok((await grupa(gr.id)).status === 'playing', 'osnivač odmah pokrene partiju (svi spremni)');
ok((await grupaRevans(A, g0.id)).grupa.id === gr.id, 'u toku: dodir vrati partiju u kojoj sam');

console.log('grupa: puna soba, otkazana soba');
const g1 = (await call(A, 'select public.grupa_create() o')).grupa;
await call(B, 'select public.grupa_join($1) o', [g1.code]);
await db.query(`update public.grupe set status = 'finished', winner = $2 where id = $1`, [g1.id, A]);
const gr1 = (await grupaRevans(A, g1.id)).grupa;
for (const u of [D, E, F, G, H]) await call(u, 'select public.grupa_join($1) o', [gr1.code]); // drugi s kodom
ok((await grupa(gr1.id)).igraci.length === 6, 'soba za revanš se puni i kodom (obična soba)');
ok((await err(B, 'select public.grupa_revans($1) o', [g1.id])).includes('grupa_full'), 'puna soba → grupa_full');
await call(A, 'select public.grupa_leave($1) o', [gr1.id]); // osnivač otkaže
const gr2 = (await grupaRevans(B, g1.id)).grupa;
ok(gr2.id !== gr1.id && gr2.owner === B && (await grupa(g1.id)).revans_by === B, 'otkazana soba → B pravi novu');

// ---------------------------------------------------------------------------
console.log('prava');
for (const fn of ['duel_revans', 'grupa_revans']) {
  ok(/permission denied/.test((await asRole(A, `select public.${fn}('${old.id}')`, 'anon')).error ?? ''), `anon ne smije: ${fn}`);
}
ok(/permission denied/.test((await asRole(A, `update public.duels set revans_id = null where id = '${old.id}'`)).error ?? ''),
  'klijent ne može sam mijenjati revans_id');
ok(/permission denied/.test((await asRole(A, `update public.grupe set revans_by = null where id = '${g0.id}'`)).error ?? ''),
  'klijent ne može sam mijenjati revans_by (grupa)');
const seen = await asRole(B, `select revans_id, revans_by from public.duels where id = '${old.id}'`);
ok(seen.rows?.length === 1 && seen.rows[0].revans_by === B, 'igrač vidi revans_id / revans_by svoje partije (RLS kao i prije)');
ok((await asRole(D, `select 1 from public.duels where id = '${old.id}'`)).rows?.length === 0, 'drugi ne vide tuđu partiju');

console.log('pobjede se ne mijenjaju');
const wins = (await db.query('select user_id, won_at from public._sestoboj_pobjede() order by won_at')).rows;
ok(wins.length === 2 && wins.every((w) => w.user_id !== C && w.user_id !== D), `pobjede: samo dvije grupe (dvoboji su završeni predajom) (${wins.length})`);
ok(wins.find((w) => w.user_id === B)?.won_at.getTime() === gWonAt.getTime(), 'vrijeme pobjede grupe s revanšom je isto kao prije revanša');

console.log(fails ? `\n${fails} neuspjelo` : '\nsve prošlo');
process.exit(fails ? 1 : 0);
