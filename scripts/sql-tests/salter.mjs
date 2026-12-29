// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node salter.mjs <putanja do repoa>`.
// Test 0051 u PGlite (Supabase stub): salter_sacuvaj (prvi upis, nastavak, stariji uređaj, izgubljen
// odgovor, starija verzija zapisa), loši podaci bez nepredviđene greške, tuđi red i prava, pet novih
// znački i ponovno pokretanje migracije.
// PGlite ima jednu vezu, pa istovremeni pozivi ovdje nisu provjereni (savjetodavno zaključavanje
// to rješava u pravoj bazi).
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
  -- kao Supabase: nove tabele i funkcije su otvorene ulogama dok ih migracija ne zatvori
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
`);
const migDir = join(repo, 'supabase/migrations');
const MIG = '0051_salter.sql';
const migracija = () => db.exec(readFileSync(join(migDir, MIG), 'utf8'));
for (const f of readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort()) await db.exec(readFileSync(join(migDir, f), 'utf8'));

const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
await db.exec(`insert into auth.users values
  ('${A}', 'ana@anesove-igrice.local', '{"username":"ana"}'),
  ('${B}', 'bobo@anesove-igrice.local', '{"username":"bobo"}');`);

/** Pozovi kao igrač `uid` (prazno = neprijavljen) s ulogom `role`. */
const kao = async (uid, sql, params = [], role = 'authenticated') => {
  await db.exec('reset role');
  await db.query(`select set_config('test.uid', $1, false)`, [uid]);
  await db.exec(`set role ${role}`);
  try {
    return { rows: (await db.query(sql, params)).rows };
  } catch (e) {
    return { error: e.message, code: e.code };
  } finally {
    await db.exec('reset role');
  }
};
const TELEFON = 'telefon-0001';
const RACUNAR = 'racunar-0001';
const zapis = (km, extra = {}) => ({ v: 1, pocela: true, km, ...extra });
/** `z` je objekat ili gotov JSON tekst; vraća jsonb iz funkcije ili { error, code }. */
const sacuvaj = async (uid, osnova, uredjaj, z, role) => {
  const r = await kao(uid, 'select public.salter_sacuvaj($1::integer, $2::text, $3::jsonb) as o',
    [osnova, uredjaj, typeof z === 'string' || z === null ? z : JSON.stringify(z)], role);
  return r.rows?.[0].o ?? r;
};
const naNalogu = async (uid) => (await db.query('select * from public.salter_karijera where user_id = $1', [uid])).rows[0];

console.log('čuvanje');
let r = await sacuvaj(A, 0, TELEFON, zapis(10));
ok(r.sacuvano === true && r.izdanje === 1 && !Number.isNaN(Date.parse(r.updated_at)) && !('zapis' in r), `prvi upis (${JSON.stringify(r)})`);
r = await sacuvaj(A, 1, TELEFON, zapis(20));
ok(r.sacuvano === true && r.izdanje === 2, 'redovan nastavak: osnova = izdanje');
r = await sacuvaj(A, 2, RACUNAR, zapis(30));
ok(r.sacuvano === true && r.izdanje === 3, 'drugi uređaj koji je uzeo zadnje izdanje');
r = await sacuvaj(A, 2, TELEFON, zapis(25));
ok(r.sacuvano === false && r.izdanje === 3 && r.verzija === 1 && r.zapis?.km === 30 && r.updated_at, `stariji uređaj je odbijen i dobije zapis s naloga (${JSON.stringify(r)})`);
ok((await naNalogu(A)).zapis.km === 30, '…a na nalogu se ništa nije promijenilo');
r = await sacuvaj(A, 2, RACUNAR, zapis(40));
ok(r.sacuvano === true && r.izdanje === 4, 'isti uređaj poslije izgubljenog odgovora');
r = await sacuvaj(A, 99, TELEFON, zapis(1));
ok(r.sacuvano === false, 'izmišljeno izdanje ne prolazi');
r = await sacuvaj(A, 4, TELEFON, zapis(45));
ok(r.sacuvano === true && r.izdanje === 5, 'poslije izbora „Ovaj uređaj“: osnova = izdanje s naloga');

console.log('verzija zapisa');
r = await sacuvaj(A, 5, TELEFON, zapis(50, { v: 2 }));
ok(r.sacuvano === true && (await naNalogu(A)).verzija === 2, 'novija verzija prolazi');
r = await sacuvaj(A, 6, TELEFON, zapis(60));
ok(r.sacuvano === false && r.verzija === 2 && r.zapis?.v === 2, 'starija verzija je odbijena i kad su uređaj i izdanje isti');

console.log('loši podaci');
const prije = JSON.stringify(await naNalogu(A));
for (const [bad, label] of [
  [null, 'nema zapisa'],
  ['null', 'json null'],
  ['5', 'broj'],
  ['"tekst"', 'tekst'],
  [[zapis(1)], 'niz'],
  [{}, 'prazan objekat'],
  [{ v: 1 }, 'nema pocela'],
  [zapis(1, { pocela: false }), 'pocela = false'],
  [zapis(1, { pocela: 'true' }), 'pocela kao tekst'],
  [zapis(1, { pocela: null }), 'pocela = null'],
  [{ pocela: true }, 'nema v'],
  [zapis(1, { v: null }), 'v = null'],
  [zapis(1, { v: '1' }), 'v kao tekst'],
  [zapis(1, { v: [1] }), 'v kao niz'],
  [zapis(1, { v: 0 }), 'v = 0'],
  [zapis(1, { v: -1 }), 'negativan v'],
  [zapis(1, { v: 1.5 }), 'v s decimalama'],
  [zapis(1, { v: 100 }), 'v = 100'],
  ['{"pocela":true,"v":1e400}', 'ogroman v'],
  ['{"pocela":true,"v":1e-400}', 'sićušan v'],
  [zapis(1, { ime: 'č'.repeat(16400) }), 'preko 32 KB (broje se bajti, ne slova)'],
]) {
  const x = await sacuvaj(A, 6, TELEFON, bad);
  ok(x.error === 'invalid_zapis' && x.code === '22023', `odbijeno: ${label}${x.error === 'invalid_zapis' ? '' : ` (${JSON.stringify(x)})`}`);
}
for (const [osnova, uredjaj, label] of [
  [-1, TELEFON, 'negativna osnova'],
  [null, TELEFON, 'osnova null'],
  [6, null, 'uređaj null'],
  [6, '', 'prazna oznaka uređaja'],
  [6, 'kratko', 'prekratka oznaka'],
  [6, 'x'.repeat(65), 'preduga oznaka'],
  [6, 'telefon 0001', 'razmak u oznaci'],
  [6, `${TELEFON}\n`, 'novi red u oznaci'],
]) {
  const x = await sacuvaj(A, osnova, uredjaj, zapis(1, { v: 2 }));
  ok(x.error === 'invalid_zapis' && x.code === '22023', `odbijeno: ${label}${x.error === 'invalid_zapis' ? '' : ` (${JSON.stringify(x)})`}`);
}
ok(JSON.stringify(await naNalogu(A)) === prije, 'odbijeni pozivi nisu ništa promijenili');
r = await sacuvaj(A, 6, crypto.randomUUID(), zapis(1, { v: 2, ime: 'x'.repeat(32000) }));
ok(r.sacuvano === true, 'zapis malo ispod 32 KB i UUID kao oznaka prolaze');

console.log('prava');
ok((await sacuvaj(B, 0, TELEFON, zapis(5))).izdanje === 1, 'drugi igrač ima svoj red, i s istom oznakom uređaja');
const vidi = async (uid, role) => kao(uid, 'select user_id from public.salter_karijera', [], role);
r = await vidi(A);
ok(r.rows?.length === 1 && r.rows[0].user_id === A, 'igrač čita samo svoj red');
ok((await vidi('')).rows?.length === 0, 'bez prijave prazno');
ok(/permission denied/.test((await vidi(A, 'anon')).error ?? ''), 'anon ne smije čitati tabelu');
r = await sacuvaj('', 0, TELEFON, zapis(1));
ok(r.error === 'not_authenticated' && r.code === '28000', 'bez prijave nema čuvanja');
ok(/permission denied/.test((await sacuvaj(A, 0, TELEFON, zapis(1), 'anon')).error ?? ''), 'anon ne smije pozvati funkciju');
for (const [sql, label] of [
  [`insert into public.salter_karijera (user_id, verzija, uredjaj, zapis) values ('${A}', 1, '${TELEFON}', '{}')`, 'insert'],
  [`update public.salter_karijera set izdanje = 1`, 'update'],
  [`delete from public.salter_karijera`, 'delete'],
]) ok(/permission denied/.test((await kao(A, sql)).error ?? ''), `direktan ${label} je odbijen`);

console.log('značke');
const spisak = (await db.query(`select id, izvor, pragovi, granica, tajna from public.dostignuca_spisak where id like 'salter.%' order by redoslijed`)).rows;
const line = spisak.map((s) => `${s.id.slice(7)}:${s.pragovi.join('/')}≤${s.granica}${s.tajna ? '*' : ''}`).join(' ');
ok(line === 'mjesta:1/3/6≤6 pecati:6/12/18≤36 konsenzus:1≤1 penzija:1≤1 garaza:1≤1*' && spisak.every((s) => s.izvor === 'igra'), line);
ok((await db.query('select count(*)::integer as n, count(distinct redoslijed)::integer as r from public.dostignuca_spisak')).rows.every((x) => x.n >= 35 && x.r === x.n), 'spisak ima bar 35 znački (kasnije igre dodaju svoje), redoslijed bez duplikata');
await db.exec('update public.dostignuca_postavke set pocetak = now()');
const javi = (m) => kao(A, 'select public.dostignuca_javi($1::jsonb) as o', [JSON.stringify(m)]);
ok(/invalid_mjere/.test((await javi({ 'salter.mjesta': 7 })).error ?? ''), 'više od 6 mjesta je odbijeno');
r = await javi({ 'salter.mjesta': 3, 'salter.pecati': 12, 'salter.garaza': 1 });
ok(!r.error, `igra javlja vrijednosti (${r.error ?? 'ok'})`);
const otkljucano = (await db.query(`select id || ':' || max(stepen) as z from public.dostignuca where user_id = $1 group by id order by id`, [A])).rows.map((x) => x.z).join(' ');
ok(otkljucano === 'salter.garaza:1 salter.mjesta:2 salter.pecati:2', `otključano (${otkljucano})`);
ok(!(await db.query('select igre from public.dostignuca_postavke')).rows[0].igre.includes('salter'), '„Svestrani“ i dalje ne traži Šalter');

console.log('ponovno pokretanje');
const stanje = async () => JSON.stringify([
  (await db.query('select * from public.salter_karijera order by user_id')).rows,
  (await db.query('select * from public.dostignuca order by id, stepen')).rows,
]);
const s1 = await stanje();
await migracija();
ok((await stanje()) === s1, 'karijere i otključane značke ostaju');
ok(/permission denied/.test((await vidi(A, 'anon')).error ?? '') && (await sacuvaj(B, 1, TELEFON, zapis(6))).izdanje === 2, 'prava i funkcija rade i poslije');
await db.query('delete from auth.users where id = $1', [B]);
ok(!(await naNalogu(B)), 'brisanjem naloga nestaje i zapis');

console.log(fails ? `\n${fails} neuspjelo` : '\nsve prošlo');
process.exit(fails ? 1 : 0);
