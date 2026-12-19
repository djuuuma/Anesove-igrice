// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node dnevni.mjs <putanja do repoa>`.
// Test 0049 u PGlite (Supabase stub): dnevni izazov — upis jednom po danu, samo danas i juče,
// samo igre iz izazova, provjera bodova, prava (anon, neprijavljen, direktan upis, tuđi redovi),
// poredak dnevne liste bez skrivenih naloga i ponovno pokretanje migracije.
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
const MIG = '0049_dnevni_izazov.sql';
for (const f of readdirSync(migDir).filter((f) => f.endsWith('.sql') && f <= MIG).sort()) {
  await db.exec(readFileSync(join(migDir, f), 'utf8'));
}

const U = (c) => `00000000-0000-0000-0000-0000000000${c}`;
const users = { A: 'ana', B: 'bobo', C: 'cica', D: 'dino', T: 'tester' };
const id = Object.fromEntries(Object.keys(users).map((k, i) => [k, U(String(i + 10))]));
await db.exec(`insert into auth.users values ${Object.entries(users)
  .map(([k, n]) => `('${id[k]}', '${n}@anesove-igrice.local', '{"username":"${n}"}')`)
  .join(',')};`);
await db.exec(`insert into public.skriveni_nalozi (user_id) values ('${id.T}');`);

const call = async (uid, sql, params = [], role = 'authenticated') => {
  await db.exec('reset role');
  await db.query(`select set_config('test.uid', $1, false)`, [uid]);
  await db.exec(`set role ${role}`);
  try {
    return { rows: (await db.query(sql, params)).rows };
  } catch (e) {
    return { error: e.message };
  } finally {
    await db.exec('reset role');
  }
};
const DANAS = (await db.query(`select (now() at time zone 'Europe/Sarajevo')::date::text d`)).rows[0].d;
const dan = async (pomak) =>
  (await db.query(`select ((now() at time zone 'Europe/Sarajevo')::date + $1::int)::text d`, [pomak])).rows[0].d;
const JUCE = await dan(-1);
const upisi = (uid, igra, d, score, ms = 60_000) =>
  call(uid, 'select public.upisi_dnevni_rezultat($1, $2::date, $3, $4) r', [igra, d, score, ms]);
const lista = async (uid, igra, d = null, limit = 50) =>
  (await call(uid, 'select * from public.get_dnevna_rang_lista($1, $2::date, $3)', [igra, d, limit])).rows ?? [];

console.log(`upis (danas = ${DANAS})`);
ok((await upisi(id.A, 'soliter', DANAS, 1200, 300_000)).rows?.[0]?.r === true, 'prvi rezultat dana: upisan');
ok((await upisi(id.A, 'soliter', DANAS, 1900, 100_000)).rows?.[0]?.r === false, 'drugi rezultat istog dana: nije upisan');
let red = (await db.query('select score, duration_ms from public.dnevni_rezultati where user_id = $1 and igra = $2', [id.A, 'soliter'])).rows;
ok(red.length === 1 && red[0].score === 1200 && red[0].duration_ms === 300_000, 'ostaje prvi rezultat');
ok((await upisi(id.A, 'soliter-spider', DANAS, 800)).rows?.[0]?.r === true, 'druga igra istog dana: upisana');
ok((await upisi(id.A, 'soliter', JUCE, 1000)).rows?.[0]?.r === true, 'jučerašnji dan: upisan');
ok(/pogresan_dan/.test((await upisi(id.A, 'slozi', await dan(-2), 500)).error ?? ''), 'prekjuče: odbijeno');
ok(/pogresan_dan/.test((await upisi(id.A, 'slozi', await dan(1), 500)).error ?? ''), 'sutra: odbijeno');
ok(/pogresan_dan/.test((await upisi(id.A, 'slozi', null, 500)).error ?? ''), 'bez dana: odbijeno');
ok(/pogresna_igra/.test((await upisi(id.A, 'block-escape', DANAS, 500)).error ?? ''), 'igra van izazova: odbijeno');
ok(/invalid_result/.test((await upisi(id.A, 'slozi', DANAS, -1)).error ?? ''), 'negativni bodovi: odbijeno');
ok(/invalid_result/.test((await upisi(id.A, 'slozi', DANAS, 10_000_001)).error ?? ''), 'previše bodova: odbijeno');
ok(/invalid_result/.test((await upisi(id.A, 'slozi', DANAS, 100, 86_400_001)).error ?? ''), 'predugo trajanje: odbijeno');
ok((await db.query(`select count(*)::int n from public.dnevni_rezultati where igra = 'slozi'`)).rows[0].n === 0, 'odbijeni pokušaji ništa ne upišu');

console.log('dnevna lista');
await upisi(id.B, 'soliter', DANAS, 1500, 100_000);
await upisi(id.C, 'soliter', DANAS, 1500, 90_000);
await upisi(id.D, 'soliter', DANAS, 1500, 90_000);
await upisi(id.T, 'soliter', DANAS, 9999, 1000);
let l = await lista(id.A, 'soliter');
ok(l.map((r) => r.username).join(',') === 'cica,dino,bobo,ana' || l.map((r) => r.username).join(',') === 'dino,cica,bobo,ana',
  `poredak: bodovi, pa kraće vrijeme (${l.map((r) => `${r.rank}.${r.username}`).join(' ')})`);
ok(l.map((r) => Number(r.rank)).join(',') === '1,1,3,4', 'isti bodovi i vrijeme: isto mjesto');
ok(!l.some((r) => r.username === 'tester'), 'skriveni nalog nije na listi');
ok(l[0].score === 1500 && l[0].duration_ms === 90_000 && l[0].achieved_at, 'red ima bodove, vrijeme i trenutak upisa');
l = await lista(id.A, 'soliter', JUCE);
ok(l.length === 1 && l[0].username === 'ana' && l[0].score === 1000, 'jučerašnja lista je odvojena');
ok((await lista(id.A, 'soliter-spider')).length === 1, 'lista je po igri');
ok((await lista(id.A, 'soliter', null, 0)).length === 1, 'limit 0 → bar 1 red');
ok((await lista(id.A, 'soliter', null, 1000)).length === 4, 'limit iznad 100 se ograniči (4 reda)');
ok((await lista('', 'soliter')).length === 0, 'neprijavljen (bez uid): prazna lista');

console.log('prava');
ok(/permission denied/.test((await call(id.A, 'select public.upisi_dnevni_rezultat($1, $2::date, 1, 1)', ['slozi', DANAS], 'anon')).error ?? ''), 'anon: upis odbijen');
ok(/permission denied/.test((await call(id.A, `select * from public.get_dnevna_rang_lista('soliter')`, [], 'anon')).error ?? ''), 'anon: lista odbijena');
ok(/not_authenticated/.test((await upisi('', 'slozi', DANAS, 100)).error ?? ''), 'bez prijave: not_authenticated');
const svoji = (await call(id.B, 'select user_id, igra from public.dnevni_rezultati')).rows ?? [];
ok(svoji.length === 1 && svoji[0].user_id === id.B, `igrač direktno vidi samo svoje redove (${svoji.length})`);
ok(/permission denied/.test((await call(id.B, `insert into public.dnevni_rezultati (user_id, igra, dan, score, duration_ms) values ($1, 'slozi', $2::date, 5, 5)`, [id.B, DANAS])).error ?? ''), 'direktan upis: odbijen');
ok(/permission denied/.test((await call(id.B, `update public.dnevni_rezultati set score = 99999`)).error ?? ''), 'izmjena: odbijena');
ok(/permission denied/.test((await call(id.B, `delete from public.dnevni_rezultati`)).error ?? ''), 'brisanje: odbijeno');

console.log('ponovno pokretanje migracije');
const prije = (await db.query('select count(*)::int n from public.dnevni_rezultati')).rows[0].n;
let greska = null;
try {
  await db.exec(readFileSync(join(migDir, MIG), 'utf8'));
} catch (e) {
  greska = e.message;
}
ok(greska === null, `bez greške${greska ? `: ${greska}` : ''}`);
ok((await db.query('select count(*)::int n from public.dnevni_rezultati')).rows[0].n === prije, 'rezultati ostaju');

console.log(fails ? `\n${fails} neuspjelo` : '\nsve prošlo');
process.exit(fails ? 1 : 0);
