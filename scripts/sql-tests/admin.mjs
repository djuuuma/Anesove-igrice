// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node admin.mjs <putanja do repoa>`.
// Test 0043 u PGlite (Supabase stub): „anes“ postaje admin, admin_je_li / admin_igraci /
// admin_sakrij rade samo za admina, sakrivanje i vraćanje mijenja rang-listu, a tabelu admina
// i pomoćnu provjeru klijent ne može čitati ni pozvati. Edge Function admin-lozinka se ovdje ne
// testira (Deno + Auth); njena logika ima test u src/lib/adminLozinka.test.ts.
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
const MIG = '0043_admin.sql';
for (const f of readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort()) await db.exec(readFileSync(join(migDir, f), 'utf8'));

const N = '00000000-0000-0000-0000-0000000000a0'; // Anes
const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
const T = '00000000-0000-0000-0000-00000000000f';
const X = '00000000-0000-0000-0000-000000000099'; // ne postoji

console.log('migracija');
ok((await db.query('select count(*)::int n from public.admini')).rows[0].n === 0, 'prvo pokretanje: Anes još nema nalog');
await db.exec(`insert into auth.users values
  ('${N}', 'anes@anesove-igrice.local', '{"username":"Anes"}'),
  ('${A}', 'ana@anesove-igrice.local', '{"username":"ana"}'),
  ('${B}', 'bobo@anesove-igrice.local', '{"username":"bobo"}'),
  ('${T}', 'tester@anesove-igrice.local', '{"username":"tester"}');`);
await db.exec(`insert into public.skriveni_nalozi (user_id) values ('${T}');`);
await db.exec(readFileSync(join(migDir, MIG), 'utf8'));
let admins = (await db.query('select user_id from public.admini')).rows;
ok(admins.length === 1 && admins[0].user_id === N, 'ponovno pokretanje doda „Anes“ (ime bez obzira na velika slova)');
await db.exec(readFileSync(join(migDir, MIG), 'utf8'));
ok((await db.query('select count(*)::int n from public.admini')).rows[0].n === 1, 'treće pokretanje ne pravi duplikat');

await db.exec(`insert into public.scores (user_id, game_id, score, duration_ms) values
  ('${A}', 'slozi', 100, 1000), ('${B}', 'slozi', 200, 1000);`);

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
const board = async () =>
  ((await call(A, `select * from public.get_leaderboard('slozi', 50)`)).rows ?? []).map((r) => r.username).join(',');
const hiddenIds = async () => (await db.query('select user_id from public.skriveni_nalozi order by user_id')).rows.map((r) => r.user_id);

console.log('admin_je_li');
ok((await call(N, 'select public.admin_je_li() v')).rows[0].v === true, 'Anes je admin');
ok((await call(A, 'select public.admin_je_li() v')).rows[0].v === false, 'ana nije admin');
ok((await call('', 'select public.admin_je_li() v')).rows[0].v === false, 'bez prijave nije admin');

console.log('admin_igraci');
let r = await call(N, 'select * from public.admin_igraci()');
const list = (r.rows ?? []).map((p) => `${p.username}${p.skriven ? '(skriven)' : ''}${p.admin ? '(admin)' : ''}`).join(' ');
ok(list === 'ana Anes(admin) bobo tester(skriven)', `svi igrači po imenu, s oznakama (${list})`);
r = await call(A, 'select * from public.admin_igraci()');
ok(/not_admin/.test(r.error ?? ''), 'ana ne vidi spisak (not_admin)');

console.log('admin_sakrij');
ok((await board()) === 'bobo,ana', 'prije: oboje na rang-listi');
r = await call(N, `select public.admin_sakrij('${A}', true) v`);
ok(r.rows?.[0]?.v === true && (await hiddenIds()).includes(A), 'Anes sakrije anu');
ok((await board()) === 'bobo', 'ana više nije na rang-listi');
r = await call(N, `select public.admin_sakrij('${A}', true) v`);
ok(!r.error && (await hiddenIds()).filter((id) => id === A).length === 1, 'ponovno sakrivanje ne smeta');
r = await call(N, `select public.admin_sakrij('${A}', false) v`);
ok(r.rows?.[0]?.v === false && !(await hiddenIds()).includes(A), 'Anes vrati anu');
ok((await board()) === 'bobo,ana', 'ana je opet na rang-listi');
r = await call(A, `select public.admin_sakrij('${B}', true) v`);
ok(/not_admin/.test(r.error ?? '') && !(await hiddenIds()).includes(B), 'ana ne može sakriti boba');
r = await call(A, `select public.admin_sakrij('${T}', false) v`);
ok(/not_admin/.test(r.error ?? '') && (await hiddenIds()).includes(T), 'ana ne može vratiti testera');
r = await call(N, `select public.admin_sakrij('${X}', true) v`);
ok(/unknown_user/.test(r.error ?? ''), 'nepostojeći igrač: unknown_user');
r = await call(N, `select public.admin_sakrij(null, true) v`);
ok(/unknown_user/.test(r.error ?? ''), 'bez igrača: unknown_user');

console.log('prava');
ok(/permission denied/.test((await call(N, 'select * from public.admini')).error ?? ''), 'ni admin ne čita tabelu admini direktno');
ok(/permission denied/.test((await call(A, `insert into public.admini values ('${A}')`)).error ?? ''), 'klijent ne može postati admin');
ok(/permission denied/.test((await call(N, 'select public._admin_provjeri()')).error ?? ''), 'klijent ne može pozvati _admin_provjeri');
for (const fn of ['admin_je_li()', 'admin_igraci()', `admin_sakrij('${A}', true)`]) {
  ok(/permission denied/.test((await call(N, `select * from public.${fn}`, 'anon')).error ?? ''), `anon ne smije: ${fn}`);
}

console.log(fails ? `\n${fails} neuspjelo` : '\nsve prošlo');
process.exit(fails ? 1 : 0);
