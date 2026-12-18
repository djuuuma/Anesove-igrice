// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node grupa-rekord.mjs <putanja do repoa>`.
// Test 0045 u PGlite (Supabase stub): red 'sestoboj-grupa' u games (rezultat grupe se može
// sačuvati), stari rezultati grupe prelaze pod grupu samo kad tačno odgovaraju završenoj grupi
// (igrač do kraja, isti bodovi, sačuvan do 10 min poslije kraja, a ne odgovara i dvoboju),
// sve ostalo ostaje; ponovno pokretanje; pobjede (rang-lista) se ne mijenjaju.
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
const MIG = '0045_sestoboj_grupa_rekord.sql';
// Sve migracije osim 0045 (i kasnijih), pa stari podaci, pa 0045.
for (const f of readdirSync(migDir).filter((f) => f.endsWith('.sql') && f < MIG).sort()) {
  await db.exec(readFileSync(join(migDir, f), 'utf8'));
}

const U = (c) => `00000000-0000-0000-0000-00000000000${c}`;
const [A, B, C] = ['a', 'b', 'c'].map(U);
const names = { [A]: 'ana', [B]: 'bobo', [C]: 'cica' };
for (const [id, n] of Object.entries(names)) {
  await db.query(`insert into auth.users values ($1, $2, $3)`, [id, `${n}@anesove-igrice.local`, { username: n }]);
}

/** Kao klijent (uloga authenticated), za upis rezultata i čitanje rekorda. */
const asUser = async (uid, sql, params = []) => {
  await db.exec('reset role');
  await db.query(`select set_config('test.uid', $1, false)`, [uid]);
  await db.exec('set role authenticated');
  try {
    return { rows: (await db.query(sql, params)).rows };
  } catch (e) {
    return { error: e.message };
  } finally {
    await db.exec('reset role');
    await db.query(`select set_config('test.uid', '', false)`); // upisi vlasnika baze bez prijave
  }
};

let codes = 0;
const nextCode = () => 'R' + [100, 10, 1].map((d) => 'ABCDEFGHJK'[Math.floor(codes / d) % 10]).join('') + (codes++, '');
const grupa = (igraci, at, { status = 'finished', winner = null } = {}) =>
  db.query(
    `insert into public.grupe (code, status, owner, clanovi, igraci, winner, updated_at)
     values ($1, $2, $3, $4::uuid[], $5::jsonb, $6, $7)`,
    [nextCode(), status, igraci[0].id, `{${igraci.map((p) => p.id).join(',')}}`, JSON.stringify(igraci), winner, at],
  );
const duel = (p1, s1, p2, s2, at, winner = null) =>
  db.query(
    `insert into public.duels (code, status, p1, p2, p1_name, p2_name, stages, p1_score, p2_score, winner, updated_at)
     values ($1, 'finished', $2, $3, 'x', 'y', '{sifra}', $4, $5, $6, $7)`,
    [nextCode(), p1, p2, s1, s2, winner, at],
  );
/** Rezultat kao stari klijent (pod 'sestoboj'); vrijeme se namjesti poslije (trigger stavi now()). */
const score = async (uid, value, at, game = 'sestoboj') => {
  const id = (await db.query(`insert into public.scores (user_id, game_id, score, duration_ms) values ($1, $2, $3, 1000) returning id`, [uid, game, value])).rows[0].id;
  await db.query('update public.scores set created_at = $2 where id = $1', [id, at]);
  return id;
};
const gameOf = async (id) => (await db.query('select game_id from public.scores where id = $1', [id])).rows[0].game_id;
const wins = async () =>
  (await db.query('select user_id, won_at from public._sestoboj_pobjede() order by user_id, won_at')).rows
    .map((r) => `${r.user_id}@${new Date(r.won_at).toISOString()}`)
    .join(',');

const t0 = '2026-12-10T10:00:00Z';
const t1 = '2026-12-11T10:00:00Z';
const t2 = '2026-12-12T10:00:00Z';
const t3 = '2026-12-13T10:00:00Z';
const plus = (t, s) => new Date(Date.parse(t) + s * 1000).toISOString();

// Grupa 1: ana 120, bobo minus (klijent šalje 0), cica izašla.
await grupa(
  [
    { id: A, score: 120, left: false },
    { id: B, score: -5, left: false },
    { id: C, score: 40, left: true },
  ],
  t0,
  { winner: A },
);
const sA = await score(A, 120, plus(t0, 1));
const sB = await score(B, 0, plus(t0, 2));
const sCleft = await score(C, 40, plus(t0, 1));
const sLate = await score(A, 120, plus(t0, 11 * 60));
const sOther = await score(A, 119, plus(t0, 2));
const sBefore = await score(A, 120, plus(t0, -5));
const sSlozi = await score(A, 120, plus(t0, 1), 'slozi');
// Dvoboj: ostaje pod dvobojem.
await duel(A, 80, B, 60, t1, A);
const dA = await score(A, 80, plus(t1, 1));
const dB = await score(B, 60, plus(t1, 1));
// Isti bodovi u grupi i dvoboju u isto vrijeme: ne zna se odakle je → ostaje.
await grupa([{ id: A, score: 70, left: false }, { id: B, score: 50, left: false }], t2, { winner: A });
await duel(A, 70, C, 10, t2, A);
const sAmb = await score(A, 70, plus(t2, 1));
const sBg2 = await score(B, 50, plus(t2, 1));
const sCd2 = await score(C, 10, plus(t2, 1));
// Grupa koja nije završena.
await grupa([{ id: A, score: 50, left: false }, { id: C, score: 0, left: false }], t3, { status: 'playing' });
const sPlaying = await score(A, 50, plus(t3, 1));

const winsBefore = await wins();
const insertBefore = await asUser(A, `insert into public.scores (game_id, score, duration_ms) values ('sestoboj-grupa', 10, 1000)`);
ok(insertBefore.error?.includes('foreign key'), 'bez migracije rezultat grupe ne može pod sestoboj-grupa (zato migracija ide prije klijenta)');

console.log('migracija');
await db.exec(readFileSync(join(migDir, MIG), 'utf8'));
ok((await wins()) === winsBefore, 'pobjede (rang-lista) su iste kao prije migracije');
const row = (await db.query(`select name from public.games where id = 'sestoboj-grupa'`)).rows[0];
ok(row?.name === 'Slagalica – Grupa', 'games ima red sestoboj-grupa „Slagalica – Grupa“');

console.log('stari rezultati');
ok((await gameOf(sA)) === 'sestoboj-grupa', 'rezultat grupe (isti bodovi, sekundu poslije kraja) → grupa');
ok((await gameOf(sB)) === 'sestoboj-grupa', 'minus u grupi, sačuvana 0 → grupa');
ok((await gameOf(sBg2)) === 'sestoboj-grupa', 'rezultat druge grupe → grupa');
ok((await gameOf(sCleft)) === 'sestoboj', 'igrač koji je izašao iz grupe → ostaje');
ok((await gameOf(sLate)) === 'sestoboj', 'sačuvan više od 10 min poslije kraja → ostaje');
ok((await gameOf(sOther)) === 'sestoboj', 'drugi bodovi → ostaje');
ok((await gameOf(sBefore)) === 'sestoboj', 'sačuvan prije kraja grupe → ostaje');
ok((await gameOf(sSlozi)) === 'slozi', 'druga igra se ne dira');
ok((await gameOf(dA)) === 'sestoboj' && (await gameOf(dB)) === 'sestoboj', 'rezultati dvoboja → ostaju');
ok((await gameOf(sAmb)) === 'sestoboj', 'isti bodovi i u grupi i u dvoboju u isto vrijeme → ostaje (dvoboj)');
ok((await gameOf(sCd2)) === 'sestoboj', 'dvoboj u isto vrijeme kao grupa, igrač nije u grupi → ostaje');
ok((await gameOf(sPlaying)) === 'sestoboj', 'grupa koja nije završena → ostaje');

console.log('ponovno pokretanje');
const snapshot = async () => (await db.query('select id, game_id from public.scores order by id')).rows.map((r) => `${r.id}:${r.game_id}`).join(',');
const before = await snapshot();
await db.exec(readFileSync(join(migDir, MIG), 'utf8'));
ok((await snapshot()) === before, 'ništa se ne mijenja drugi put');
ok(Number((await db.query(`select count(*) n from public.games where id = 'sestoboj-grupa'`)).rows[0].n) === 1, 'red u games nije dupliran');
// Stari klijent poslije migracije, prije objave: grupa opet pod 'sestoboj'; ponovno pokretanje je prebaci.
const t4 = '2026-12-14T10:00:00Z';
await grupa([{ id: C, score: 33, left: false }, { id: B, score: 20, left: false }], t4, { winner: C });
const sGap = await score(C, 33, plus(t4, 1));
await db.exec(readFileSync(join(migDir, MIG), 'utf8'));
ok((await gameOf(sGap)) === 'sestoboj-grupa', 'rezultat koji je stari klijent sačuvao poslije prvog pokretanja → grupa');

console.log('klijent');
const ins = await asUser(A, `insert into public.scores (game_id, score, duration_ms) values ('sestoboj-grupa', 150, 1000)`);
ok(!ins.error, 'prijavljeni igrač čuva rezultat grupe pod sestoboj-grupa');
const bests = await asUser(A, `select game_id, best_score, games_played::int n from public.personal_bests order by game_id`);
const by = Object.fromEntries((bests.rows ?? []).map((r) => [r.game_id, r]));
ok(by['sestoboj']?.best_score === 120 && by['sestoboj']?.n === 6, 'rekord dvoboja: 120 (stari kasni rezultat ostao), 6 partija');
ok(by['sestoboj-grupa']?.best_score === 150 && by['sestoboj-grupa']?.n === 2, 'rekord grupe: 150, 2 partije');
const upd = await asUser(A, `update public.scores set game_id = 'sestoboj' where game_id = 'sestoboj-grupa'`);
ok(!!upd.error, 'klijent ne može mijenjati rezultate');

console.log('pobjede');
const winRows = (await db.query('select user_id from public._sestoboj_pobjede()')).rows;
ok(winRows.filter((r) => r.user_id === A).length === 4 && winRows.filter((r) => r.user_id === C).length === 1, 'ana 4 pobjede (2 grupe, 2 dvoboja), cica 1 (nova grupa)');

console.log(fails ? `\n${fails} provjera nije prošlo` : '\nSve provjere prošle');
process.exit(fails ? 1 : 0);
