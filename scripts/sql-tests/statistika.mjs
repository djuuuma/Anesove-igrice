// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node statistika.mjs <putanja do repoa>`.
// Test 0042 u PGlite (Supabase stub): get_my_duel_record() broji pobjede (isto kao
// get_my_duel_wins), poraze i neriješeno u dvobojima i grupama po pravilima iz migracije
// (predaja, izlazak iz grupe, prekinuta grupa, izjednačenje, skriveni nalog), samo za
// prijavljenog igrača, a anon funkciju ne može pozvati.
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
const MIG = '0042_slagalica_statistika.sql';
for (const f of readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort()) await db.exec(readFileSync(join(migDir, f), 'utf8'));
await db.exec(readFileSync(join(migDir, MIG), 'utf8')); // ponovno pokretanje ne smeta

const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
const C = '00000000-0000-0000-0000-00000000000c';
const D = '00000000-0000-0000-0000-00000000000d';
const T = '00000000-0000-0000-0000-00000000000f';
await db.exec(`insert into auth.users values
  ('${A}', 'ana@anesove-igrice.local', '{"username":"ana"}'),
  ('${B}', 'bobo@anesove-igrice.local', '{"username":"bobo"}'),
  ('${C}', 'cica@anesove-igrice.local', '{"username":"cica"}'),
  ('${D}', 'dino@anesove-igrice.local', '{"username":"dino"}'),
  ('${T}', 'tester@anesove-igrice.local', '{"username":"tester"}');`);
await db.exec(`insert into public.skriveni_nalozi (user_id) values ('${T}');`);

let codes = 0;
const nextCode = () => {
  const n = codes++;
  return 'S' + [100, 10, 1].map((d) => 'ABCDEFGHJK'[Math.floor(n / d) % 10]).join('');
};
const duel = (p1, p2, winner, { forfeit = null, status = 'finished' } = {}) =>
  db.query(
    `insert into public.duels (code, status, p1, p2, p1_name, p2_name, stages, winner, forfeit_by)
     values ($1, $2, $3, $4, 'x', 'y', '{sifra}', $5, $6)`,
    [nextCode(), status, p1, p2, winner, forfeit],
  );
/** igraci: [[id, bodovi, izašao?], …] */
const grupa = (igraci, winner, { early = false } = {}) =>
  db.query(
    `insert into public.grupe (code, status, owner, clanovi, igraci, winner, ended_early)
     values ($1, 'finished', $2, $3::uuid[], $4::jsonb, $5, $6)`,
    [
      nextCode(),
      igraci[0][0],
      `{${igraci.map((i) => i[0]).join(',')}}`,
      JSON.stringify(igraci.map(([id, score, left], seat) => ({ id, name: 'x', seat, score, left: left ?? false }))),
      winner,
      early,
    ],
  );

await duel(A, B, A); // ana pobjeda, bobo poraz
await duel(B, A, B); // bobo pobjeda, ana poraz
await duel(A, B, null); // neriješeno obojici
await duel(A, C, C, { forfeit: A }); // ana predala: ana poraz, cici se ne broji
await duel(C, A, A, { forfeit: C }); // cica predala: cica poraz, ani se ne broji
await duel(A, T, A); // protiv skrivenog: ništa
await duel(A, B, null, { status: 'playing' }); // nedovršena: ništa
await duel(A, B, null, { status: 'cancelled' }); // otkazana: ništa
await grupa([[A, 30], [B, 20], [C, 10]], A); // ana pobjeda, bobo i cica poraz
await grupa([[A, 30], [B, 30], [C, 10]], null); // izjednačenje: ana i bobo neriješeno, cica poraz
await grupa([[A, 30], [B, 20], [C, 40, true]], A); // cica izašla: poraz iako je imala najviše bodova
await grupa([[A, 5, true], [B, 9, true], [C, 3]], null, { early: true }); // prekinuta: izašli poraz, cici ništa
await grupa([[A, 30], [B, 20], [T, 10]], A); // sa skrivenim: ništa nikome
await grupa([[A, 10], [D, 20]], D); // dino pobjeda, ana poraz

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
const record = async (uid) => {
  const r = (await call(uid, 'select * from public.get_my_duel_record()')).rows;
  return r?.length === 1 ? `${r[0].wins}/${r[0].losses}/${r[0].draws}` : JSON.stringify(r);
};
const myWins = async (uid) => Number((await call(uid, 'select public.get_my_duel_wins() v')).rows?.[0]?.v);

console.log('pobjede / porazi / neriješeno');
for (const [uid, name, want, why] of [
  [A, 'ana', '3/4/2', 'dvoboj + 2 grupe; poraz na bodove, predaja, izlazak, grupa; dvoboj i grupa neriješeno'],
  [B, 'bobo', '1/4/2', 'pobjeda u dvoboju; porazi u dvoboju i 3 grupe (jedna prekinuta, izašao)'],
  [C, 'cica', '0/4/0', 'predaja; 2 grupe na bodove; izlazak; protivnikova predaja i prekinuta grupa se ne broje'],
  [D, 'dino', '1/0/0', 'jedna pobjeda u grupi'],
  [T, 'tester', '0/0/0', 'skriveni nalog nema ništa'],
]) {
  const got = await record(uid);
  ok(got === want, `${name}: ${got} — ${why}`);
}

console.log('pobjede su iste kao na kartici (get_my_duel_wins)');
for (const [uid, name] of [[A, 'ana'], [B, 'bobo'], [C, 'cica'], [D, 'dino'], [T, 'tester']]) {
  const w = Number((await call(uid, 'select wins from public.get_my_duel_record()')).rows[0].wins);
  ok(w === (await myWins(uid)), `${name}: ${w}`);
}

console.log('prava');
ok((await record('')) === '0/0/0', 'bez prijave sve nule');
ok(/permission denied/.test((await call(A, 'select * from public.get_my_duel_record()', 'anon')).error ?? ''), 'anon ne smije');

console.log(fails ? `\n${fails} neuspjelo` : '\nsve prošlo');
process.exit(fails ? 1 : 0);
