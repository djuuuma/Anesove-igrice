// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node sedmica.mjs <putanja do repoa>`.
// Test 0041 u PGlite (Supabase stub): sedmica počinje u ponedjeljak 00:00 po sarajevskom
// vremenu (i oko promjene ljetnog vremena), sedmične rang-liste po bodovima i po pobjedama
// broje samo ovu sedmicu, preskaču skrivene naloge, a pomoćnu funkciju klijent ne može pozvati.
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
const MIG = '0041_sedmicna_rang_lista.sql';
for (const f of readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort()) await db.exec(readFileSync(join(migDir, f), 'utf8'));
await db.exec(readFileSync(join(migDir, MIG), 'utf8')); // ponovno pokretanje ne smeta

const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
const C = '00000000-0000-0000-0000-00000000000c';
const T = '00000000-0000-0000-0000-00000000000f';
await db.exec(`insert into auth.users values
  ('${A}', 'ana@anesove-igrice.local', '{"username":"ana"}'),
  ('${B}', 'bobo@anesove-igrice.local', '{"username":"bobo"}'),
  ('${C}', 'cica@anesove-igrice.local', '{"username":"cica"}'),
  ('${T}', 'tester@anesove-igrice.local', '{"username":"tester"}');`);
await db.exec(`insert into public.skriveni_nalozi (user_id) values ('${T}');`);

console.log('početak sedmice (Europe/Sarajevo)');
const start = async (t) =>
  (await db.query(`select to_char(public._pocetak_sedmice($1::timestamptz) at time zone 'UTC', 'YYYY-MM-DD HH24:MI') v`, [t])).rows[0].v;
for (const [t, want, msg] of [
  ['2026-12-18 13:00+01', '2026-12-13 23:00', 'petak → ponedjeljak 14.12. u 00:00 (zimsko vrijeme, UTC+1)'],
  ['2026-12-20 23:59+01', '2026-12-13 23:00', 'nedjelja kasno navečer je još ista sedmica'],
  ['2026-12-21 00:00+01', '2026-12-20 23:00', 'ponedjeljak u ponoć počinje novu sedmicu'],
  ['2026-12-20 23:30Z', '2026-12-20 23:00', 'nedjelja 23:30 UTC je već ponedjeljak u Sarajevu'],
  ['2026-07-01 12:00+02', '2026-06-28 22:00', 'ljeto (UTC+2): ponedjeljak 29.6. u 00:00'],
  ['2026-03-29 12:00+02', '2026-03-22 23:00', 'nedjelja promjene na ljetno: sedmica je počela po zimskom'],
  ['2026-03-30 08:00+02', '2026-03-29 22:00', 'ponedjeljak poslije promjene: 00:00 po ljetnom'],
]) {
  const got = await start(t);
  ok(got === want, `${msg} (${got} UTC)`);
}

// Podaci se upisuju direktno (kao vlasnik baze); trigger postavi created_at = now(), pa se
// vrijeme pomjeri poslije upisa.
const score = async (uid, game, value, when) => {
  await db.query(`insert into public.scores (user_id, game_id, score, duration_ms) values ($1, $2, $3, 1000)`, [uid, game, value]);
  await db.query(
    `update public.scores set created_at = public._pocetak_sedmice(now()) + $1::interval
     where id = (select max(id) from public.scores)`,
    [when],
  );
};
const OVA = '1 minute'; // ova sedmica (malo poslije ponedjeljka u ponoć)
const PROSLA = '-1 minute'; // prošla sedmica (nedjelja malo prije ponoći)
await score(A, 'slozi', 900, PROSLA); // ana je najbolja svih vremena, ali ne ove sedmice
await score(A, 'slozi', 100, OVA);
await score(B, 'slozi', 300, OVA);
await score(B, 'slozi', 250, OVA);
await score(C, 'slozi', 400, PROSLA); // cica ove sedmice nije igrala
await score(T, 'slozi', 999, OVA); // skriven
await score(C, 'soliter', 1500, OVA); // druga igra

let codes = 0;
const nextCode = () => {
  const n = codes++;
  return 'W' + [100, 10, 1].map((d) => 'ABCDEFGHJK'[Math.floor(n / d) % 10]).join('');
};
const duel = (p1, p2, winner, when, { forfeit = null } = {}) =>
  db.query(
    `insert into public.duels (code, status, p1, p2, p1_name, p2_name, stages, winner, forfeit_by, updated_at)
     values ($1, 'finished', $2, $3, 'x', 'y', '{sifra}', $4, $5, public._pocetak_sedmice(now()) + $6::interval)`,
    [nextCode(), p1, p2, winner, forfeit, when],
  );
const grupa = (clanovi, winner, when) =>
  db.query(
    `insert into public.grupe (code, status, owner, clanovi, igraci, winner, updated_at)
     values ($1, 'finished', $2, $3::uuid[], $4::jsonb, $5, public._pocetak_sedmice(now()) + $6::interval)`,
    [nextCode(), clanovi[0], `{${clanovi.join(',')}}`, JSON.stringify(clanovi.map((id) => ({ id }))), winner, when],
  );
await duel(A, B, A, PROSLA);
await duel(A, B, A, PROSLA);
await duel(A, C, C, OVA);
await duel(B, C, B, OVA);
await duel(B, A, B, OVA);
await duel(C, B, C, OVA, { forfeit: B }); // predaja: ne broji se
await duel(A, T, A, OVA); // protiv skrivenog: ne broji se
await grupa([A, B, C], C, OVA);

const call = async (uid, sql, role = 'authenticated') => {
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
const line = (rows, value) => (rows ?? []).map((r) => `${r.rank}.${r.username}=${r[value]}`).join(' ');

console.log('sedmična rang-lista po bodovima');
let s = line((await call(A, `select * from public.get_weekly_leaderboard('slozi', 50)`)).rows, 'best_score');
ok(s === '1.bobo=300 2.ana=100', `samo ova sedmica, najbolji po igraču, bez skrivenog (${s})`);
s = line((await call(A, `select * from public.get_leaderboard('slozi', 50)`)).rows, 'best_score');
ok(s === '1.ana=900 2.cica=400 3.bobo=300', `„Sve vrijeme“ ostaje isto (${s})`);
s = line((await call(A, `select * from public.get_weekly_leaderboard('soliter', 50)`)).rows, 'best_score');
ok(s === '1.cica=1500', `svaka igra posebno (${s})`);
s = line((await call(A, `select * from public.get_weekly_leaderboard('slozi', 1)`)).rows, 'best_score');
ok(s === '1.bobo=300', `p_limit radi (${s})`);
const cols = (await call(A, `select * from public.get_weekly_leaderboard('slozi', 50)`)).rows[0];
ok(cols && Object.keys(cols).join(',') === 'rank,user_id,username,best_score,achieved_at', 'isti stupci kao get_leaderboard');

console.log('sedmična rang-lista po pobjedama');
s = line((await call(A, 'select * from public.get_weekly_duel_wins_leaderboard(50)')).rows, 'wins');
ok(s === '1.bobo=2 1.cica=2', `ova sedmica: dvoboji i grupa, bez predaje i skrivenog (${s})`);
s = line((await call(A, 'select * from public.get_duel_wins_leaderboard(50)')).rows, 'wins');
ok(s === '1.ana=2 1.bobo=2 1.cica=2', `„Sve vrijeme“ ostaje isto (${s})`);

console.log('prava');
ok((await call('', `select * from public.get_weekly_leaderboard('slozi', 50)`)).rows.length === 0, 'bez prijave nema redova');
ok((await call('', 'select * from public.get_weekly_duel_wins_leaderboard(50)')).rows.length === 0, 'bez prijave nema pobjeda');
for (const fn of [`get_weekly_leaderboard('slozi', 50)`, 'get_weekly_duel_wins_leaderboard(50)']) {
  ok(/permission denied/.test((await call(A, `select * from public.${fn}`, 'anon')).error ?? ''), `anon ne smije: ${fn}`);
}
ok(/permission denied/.test((await call(A, 'select public._pocetak_sedmice(now())')).error ?? ''), 'klijent ne može pozvati _pocetak_sedmice');

console.log(fails ? `\n${fails} neuspjelo` : '\nsve prošlo');
process.exit(fails ? 1 : 0);
