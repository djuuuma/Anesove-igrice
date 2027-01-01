// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node ne-ljuti-se.mjs <putanja do repoa>`.
// Test 0057 u PGlite (Supabase stub): soba (kod, mjesta, računari, izlazak, verzija), upisi redom i samo za sebe,
// istek poslije 20 sekundi, izlazak i povratak, sažetak (slaganje, neslaganje, lažan kraj), rang-lista, značke na
// svakom pragu, stare značke, prava i ponovno pokretanje migracije.
// PGlite ima jednu vezu, pa istovremeni pozivi ovdje nisu provjereni.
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
const MIG = '0057_ne_ljuti_se_uzivo.sql';
const migracija = () => db.exec(readFileSync(join(migDir, MIG), 'utf8'));
const migs = readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort();
for (const f of migs.filter((f) => f < MIG)) await db.exec(readFileSync(join(migDir, f), 'utf8'));

const imena = { A: 'ana', B: 'bobo', C: 'cica', D: 'dino', E: 'emir', G: 'goga' };
const id = Object.fromEntries(Object.keys(imena).map((k, i) => [k, `00000000-0000-0000-0000-0000000000${i + 10}`]));
await db.exec(`insert into auth.users values ${Object.entries(imena)
  .map(([k, n]) => `('${id[k]}', '${n}@anesove-igrice.local', '{"username":"${n}"}')`)
  .join(',')};`);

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
/** RPC kao u aplikaciji; vraća odgovor ili { error, code }. */
const rpc = async (uid, fn, args = {}, role) => {
  const k = Object.keys(args);
  const x = await kao(uid, `select public.${fn}(${k.map((a, i) => `${a} => $${i + 1}${a === 'p_sta' || a === 'p_sazetak' ? '::jsonb' : ''}`).join(', ')}) as o`,
    k.map((a) => (a === 'p_sta' || a === 'p_sazetak' ? (args[a] === null ? null : JSON.stringify(args[a])) : args[a])), role);
  return x.rows ? x.rows[0].o : x;
};
const napravi = (uid, v = 1, cilj = 2, kutija = 3) => rpc(uid, 'nlj_napravi', { p_verzija: v, p_tabla: 'klasicna', p_cilj: cilj, p_kutija: kutija });
const udji = (uid, kod, v = 1) => rpc(uid, 'nlj_udji', { p_kod: kod, p_verzija: v });
const ko = (o) => o.soba.mjesta.map((m) => (m === null ? '-' : m.racunar ? 'R' : m.ime)).join(' ');
const upisi = (o) => o.upisi.map((u) => `${u.n}:${u.strana ?? '*'}:${u.sta}`).join(' ');
const potez = (uid, p, n, sta = 'baci') => rpc(uid, 'nlj_potez', { p_id: p, p_n: n, p_sta: sta });
const provjeri = async (uid) => (await kao(uid, 'select public.dostignuca_provjeri() as r')).rows?.[0].r;
const novo = (r) => (r?.novo ?? []).map((x) => `${x.id}:${x.stepen}`).sort().join(' ');
const ljudi = async (p) => (await db.query('select status from public.nlj_partije where id = $1', [p])).rows[0]?.status;
/** Kao da je od zadnjeg upisa (ili početka) prošlo toliko sekundi. */
const prodje = async (p, s) => {
  await db.query(`update public.nlj_potezi set at = at - make_interval(secs => $2) where partija = $1`, [p, s]);
  await db.query(`update public.nlj_partije set pocela_at = pocela_at - make_interval(secs => $2) where id = $1`, [p, s]);
};

// ---------------------------------------------------------------------------
console.log('stare značke prije i poslije migracije');
await db.exec('update public.dostignuca_postavke set pocetak = now()');
await kao(id.G, 'select public.dostignuca_javi($1::jsonb)', [JSON.stringify({ 'slozi.kombo': 3 })]);
const mjere = async (uid, samo = null) =>
  JSON.stringify((await db.query(
    `select m.id, m.vrijednost from public._dostignuca_sve_mjere($1, public._dostignuca_pocetak($1)) m
     where $2::text[] is null or m.id = any ($2) order by m.id`, [uid, samo])).rows);
const mjerePrije = await mjere(id.G), stare = JSON.parse(mjerePrije).map((m) => m.id);
await migracija();
for (const f of migs.filter((f) => f > MIG)) await db.exec(readFileSync(join(migDir, f), 'utf8'));
ok((await mjere(id.G, stare)) === mjerePrije && ['sudoku.nivoi', 'slozi.kombo', 'cuvari-carsije.pecati', 'klikeri.pobjede'].every((x) => mjerePrije.includes(x)), 'vrijednosti svih starih značaka su iste');

// ---------------------------------------------------------------------------
console.log('soba');
let a = await napravi(id.A);
ok(/^[A-Z2-9]{4}$/.test(a.soba.kod) && ko(a) === '- - - ana' && a.soba.status === 'ceka' && !('clanovi' in a.soba) && !('sazetak' in a.soba), 'nova soba: vlasnik dole lijevo');
ok((await udji(id.B, 'ZZZZ')).error === 'nlj_nema_sobe', 'nepoznat kod');
ok((await udji(id.B, a.soba.kod, 2)).error === 'nlj_verzija', 'druga verzija pravila');
let b = await udji(id.B, ` ${a.soba.kod.toLowerCase()} `);
ok(ko(b) === '- bobo - ana', 'kod malim slovima i s razmacima; drugi sjeda prekoputa');
ok(ko(await udji(id.B, a.soba.kod)) === '- bobo - ana', 'ponovni ulazak ništa ne mijenja');
const racunar = (uid, p, s, ima = true) => rpc(uid, 'nlj_racunar', { p_id: p, p_strana: s, p_ima: ima });
ok((await racunar(id.B, a.soba.id, 0)).error === 'nlj_nisi_vlasnik', 'računar dodaje samo vlasnik');
ok(ko(await racunar(id.A, a.soba.id, 1)) === '- bobo - ana', 'računar ne može na mjesto igrača');
ok(ko(await racunar(id.A, a.soba.id, 3, false)) === '- bobo - ana', 'vlasnik ne može maknuti sebe');
await racunar(id.A, a.soba.id, 0);
ok(ko(await racunar(id.A, a.soba.id, 2)) === 'R bobo R ana', 'računari na prazna mjesta');
ok(ko(await racunar(id.A, a.soba.id, 2, false)) === 'R bobo - ana', 'računar se može maknuti');
ok(ko(await udji(id.C, a.soba.kod)) === 'R bobo cica ana', 'prvo prazno mjesto, pa tek onda umjesto računara');
ok(ko(await udji(id.D, a.soba.kod)) === 'dino bobo cica ana', 'četvrti sjeda umjesto računara');
ok((await udji(id.E, a.soba.kod)).error === 'nlj_puna', 'peti ne može');
ok((await rpc(id.B, 'nlj_pocni', { p_id: a.soba.id })).error === 'nlj_nisi_vlasnik', 'počinje samo vlasnik');
await rpc(id.D, 'nlj_izadji', { p_id: a.soba.id });
await rpc(id.C, 'nlj_izadji', { p_id: a.soba.id });
ok(ko(await rpc(id.A, 'nlj_moja')) === '- bobo - ana', 'ko izađe oslobodi mjesto');
ok((await rpc(id.C, 'nlj_moja')) === null && (await rpc(id.C, 'nlj_stanje', { p_id: a.soba.id })).error === 'nlj_nema_sobe', 'i više ne vidi sobu');
ok((await rpc(id.A, 'nlj_kraj', { p_id: a.soba.id, p_sazetak: { kraj: 'kraj', igraci: [] } })) === '' || (await ljudi(a.soba.id)) === 'ceka', 'sažetak prije početka ne radi ništa');
await rpc(id.B, 'nlj_izadji', { p_id: a.soba.id });
ok((await rpc(id.A, 'nlj_pocni', { p_id: a.soba.id })).error === 'nlj_malo_igraca', 'sam ne može početi');
await udji(id.B, a.soba.kod);
const b2 = await napravi(id.B);
ok(ko(await rpc(id.A, 'nlj_moja')) === '- - - ana' && b2.soba.id !== a.soba.id, 'nova soba znači izlazak iz tuđe');
await rpc(id.B, 'nlj_izadji', { p_id: b2.soba.id });
ok((await ljudi(b2.soba.id)) === 'prekinuta' && (await udji(id.C, b2.soba.kod)).error === 'nlj_nema_sobe', 'kad vlasnik izađe, soba se zatvara');
await db.query(`update public.nlj_partije set created_at = now() - interval '31 minutes' where id = $1`, [a.soba.id]);
ok((await udji(id.B, a.soba.kod)).error === 'nlj_nema_sobe' && (await rpc(id.A, 'nlj_moja')) === null, 'soba stara 31 minutu ne važi');
await db.query(`update public.nlj_partije set created_at = now() - interval '25 hours' where id = $1`, [a.soba.id]);

// ---------------------------------------------------------------------------
console.log('partija');
a = await napravi(id.A);
ok((await db.query(`select count(*)::integer as n from public.nlj_partije where created_at < now() - interval '1 day'`)).rows[0].n === 0, 'nova soba briše partije starije od jednog dana');
const p = a.soba.id;
await udji(id.B, a.soba.kod);
ok((await potez(id.A, p, 1)).upisi.length === 0, 'prije početka se ne upisuje');
let s = await rpc(id.A, 'nlj_pocni', { p_id: p });
ok(s.soba.status === 'igra' && s.soba.pocela_at !== null, 'počelo');
ok((await udji(id.C, a.soba.kod)).error === 'nlj_nema_sobe', 'u započetu partiju se ne ulazi');
s = await potez(id.A, p, 1);
ok(upisi(s) === '1:3:baci' && Number.isInteger(s.upisi[0].rng) && s.upisi[0].rng >= 0, 'prvi upis, sa slučajnim brojem');
s = await potez(id.B, p, 1, 2);
ok(upisi(s) === '1:3:baci', 'zauzet broj: ništa se ne upiše, vrati se ono što je tamo');
ok(upisi(await potez(id.B, p, 3, 2)) === '', 'broj preko reda se ne upisuje');
ok(upisi(await potez(id.B, p, 2, 0)) === '2:1:0', 'redni broj figure');
ok(upisi(await potez(id.A, p, 3, null)) === '3:3:null', 'odustajanje (null)');
ok(upisi(await potez(id.A, p, 4, 'udari')) === '4:3:udari', 'udarac');
for (const los of ['istek', 'izlaz', 'povratak', 'bilo šta', -1, 1.5, 1000, true, [1], { a: 1 }])
  ok((await potez(id.A, p, 5, los)).error === 'nlj_los_potez', `odbijeno: ${JSON.stringify(los)}`);
ok((await potez(id.C, p, 5)).error === 'nlj_nema_sobe', 'ko nije u partiji ne može igrati');
ok(upisi(await rpc(id.B, 'nlj_stanje', { p_id: p, p_od: 2 })) === '3:3:null 4:3:udari', 'stanje od zadatog broja');
ok(new Set((await rpc(id.B, 'nlj_stanje', { p_id: p })).upisi.map((u) => u.rng)).size === 4, 'svaki upis ima svoj slučajni broj');

const istek = (uid, n) => rpc(uid, 'nlj_istek', { p_id: p, p_n: n });
ok(upisi(await istek(id.B, 5)) === '', 'istek prije 20 sekundi se ne prima');
await prodje(p, 19);
ok(upisi(await istek(id.B, 5)) === '', 'ni poslije 19');
await prodje(p, 1.5);
ok(upisi(await istek(id.B, 4)) === '4:3:udari', 'istek za stari broj samo vrati stanje');
ok(upisi(await istek(id.B, 5)) === '5:*:istek', 'poslije 20 se prima');
ok(upisi(await istek(id.A, 5)) === '5:*:istek', 'drugi istek za isti broj se ne upiše dvaput');

await rpc(id.B, 'nlj_izadji', { p_id: p });
await rpc(id.B, 'nlj_izadji', { p_id: p });
ok(upisi(await rpc(id.A, 'nlj_stanje', { p_id: p, p_od: 5 })) === '6:1:izlaz', 'izlazak se upiše jednom');
ok((await rpc(id.B, 'nlj_moja')).soba.id === p, 'ko je izašao i dalje nađe partiju');
ok(upisi(await rpc(id.B, 'nlj_vrati', { p_id: p, p_od: 5 })) === '6:1:izlaz 7:1:povratak', 'povratak');
ok(upisi(await rpc(id.B, 'nlj_vrati', { p_id: p, p_od: 6 })) === '7:1:povratak', 'dva povratka zaredom su jedan');
await udji(id.B, (await napravi(id.C)).soba.kod);
ok(upisi(await rpc(id.A, 'nlj_stanje', { p_id: p, p_od: 7 })) === '8:1:izlaz', 'ulazak u drugu sobu je izlazak iz partije');

// ---------------------------------------------------------------------------
console.log('kraj');
const igrac = (strana, pobjeda, jos = {}) => ({ strana, pobjeda, vracene: 2, kutije: 3, mirna: false, ...jos });
const kraj = (uid, partija, sazetak) => rpc(uid, 'nlj_kraj', { p_id: partija, p_sazetak: sazetak });
const rezultati = async (partija) =>
  (await db.query(`select r.*, p.username from public.nlj_rezultati r join public.profiles p on p.id = r.user_id where partija = $1 order by p.username`, [partija])).rows
    .map((r) => `${r.username}:${r.pobjeda ? 1 : 0}:${r.vracene}:${r.kutije}:${r.mirna ? 1 : 0}`).join(' ');
/** Nova partija A i B (i C) s po `odluka` odluka svakog. */
const partija = async (odluka = 5, { cilj = 2, treci = false } = {}) => {
  const o = await napravi(id.A, 1, cilj), x = o.soba.id;
  await udji(id.B, o.soba.kod);
  if (treci) await udji(id.C, o.soba.kod);
  await rpc(id.A, 'nlj_pocni', { p_id: x });
  const redom = treci ? [id.A, id.C, id.B] : [id.A, id.B];
  for (let n = 0; n < odluka * redom.length; n++) await potez(redom[n % redom.length], x, n + 1);
  return x;
};
const dobro = { kraj: 'kraj', igraci: [igrac(1, false), igrac(3, true)] };
let x = await partija();
for (const [los, label] of [
  [null, 'sql null'], [[], 'niz'], [{}, 'prazan'], [{ kraj: 'traje', igraci: [] }, 'partija traje'], [{ kraj: 'kraj' }, 'bez igrača'],
  [{ kraj: 'kraj', igraci: [igrac(3, true)] }, 'fali igrač'], [{ kraj: 'kraj', igraci: [igrac(1, false), igrac(2, false), igrac(3, true)] }, 'igrač viška'],
  [{ kraj: 'kraj', igraci: [igrac(3, true), igrac(3, false)] }, 'isti dvaput'], [{ kraj: 'kraj', igraci: [igrac(1, true), igrac(3, true)] }, 'dva pobjednika'],
  ...[{ strana: '3' }, { pobjeda: 'true' }, { pobjeda: null }, { vracene: -1 }, { vracene: 1000 }, { vracene: 1.5 }, { kutije: null }, { mirna: 1 }]
    .map((l) => [{ kraj: 'kraj', igraci: [igrac(1, false), igrac(3, true, l)] }, JSON.stringify(l)]),
]) ok((await kraj(id.A, x, los)).error === 'nlj_los_sazetak', `odbijeno: ${label}`);
ok((await kraj(id.C, x, dobro)).error === 'nlj_nema_sobe', 'sažetak šalje samo igrač');
await kraj(id.A, x, dobro);
ok((await rezultati(x)) === 'ana:1:2:3:0 bobo:0:2:3:0' && (await ljudi(x)) === 'gotova', 'prvi sažetak se upiše');
ok((await rpc(id.A, 'nlj_moja')) === null, 'gotova partija se više ne nudi');
await kraj(id.B, x, { igraci: dobro.igraci.map((i) => Object.fromEntries(Object.entries(i).reverse())), kraj: 'kraj' });
ok((await rezultati(x)) === 'ana:1:2:3:0 bobo:0:2:3:0', 'isti sažetak (drugim redom ključeva) ništa ne mijenja');
ok(upisi(await potez(id.B, x, 11)) === '11:1:baci', 'i poslije prvog sažetka se igra do kraja');
await kraj(id.B, x, { kraj: 'kraj', igraci: [igrac(1, true), igrac(3, false)] });
ok((await rezultati(x)) === '', 'kad se sažeci ne slažu, partija se ne broji nikome');
await kraj(id.A, x, dobro);
ok((await rezultati(x)) === '', 'i više se ne može upisati');
x = await partija(4);
await kraj(id.A, x, dobro);
ok((await rezultati(x)) === '', 'po 4 odluke: premalo da bi se brojalo');
x = await partija(5, { treci: true });
await potez(id.A, x, 16);
await kraj(id.A, x, { kraj: 'kraj', igraci: [igrac(0, false), igrac(1, false), igrac(3, true, { mirna: true })] });
ok((await rezultati(x)) === 'ana:1:2:3:0 bobo:0:2:3:0 cica:0:2:3:0', 'troje; mirna u brzoj partiji se ne priznaje');
x = await partija(5, { cilj: 4 });
await kraj(id.B, x, { kraj: 'kraj', igraci: [igrac(1, false, { mirna: true }), igrac(3, true, { mirna: true })] });
ok((await rezultati(x)) === 'ana:1:2:3:1 bobo:0:2:3:0', 'mirna samo uz pobjedu u punoj partiji');
x = await partija();
await kraj(id.A, x, { kraj: 'prekid', igraci: [] });
ok((await ljudi(x)) === 'igra', 'prekid se ne prima dok ima novih upisa');
await prodje(x, 61);
await kraj(id.A, x, { kraj: 'prekid', igraci: [] });
ok((await ljudi(x)) === 'prekinuta' && (await rezultati(x)) === '', 'prekid poslije minute bez upisa');

console.log('još jedna');
x = await partija(5, { cilj: 4 });
await kraj(id.A, x, dobro);
b = await rpc(id.B, 'nlj_opet', { p_id: x });
a = await rpc(id.A, 'nlj_opet', { p_id: x });
ok(a.soba.id === b.soba.id && ko(a) === '- ana - bobo' && a.soba.cilj === 4 && a.soba.id !== x, 'prvi napravi sobu, drugi uđe u nju');
ok((await rpc(id.B, 'nlj_opet', { p_id: x })).soba.id === b.soba.id, 'ponovljen poziv ne pravi novu');
await rpc(id.B, 'nlj_izadji', { p_id: b.soba.id });
a = await rpc(id.A, 'nlj_opet', { p_id: x });
ok(a.soba.id !== b.soba.id && ko(a) === '- - - ana', 'ako je ta zatvorena, pravi se nova');

// ---------------------------------------------------------------------------
console.log('rang-lista');
const upisiRezultate = (uid, k, r = {}) => db.query(
  `insert into public.nlj_rezultati (partija, user_id, pobjeda, vracene, kutije, mirna)
   select gen_random_uuid(), $1, $2, $3, $4, $5 from generate_series(1, $6)`,
  [uid, r.pobjeda ?? false, r.vracene ?? 0, r.kutije ?? 0, r.mirna ?? false, k]);
await db.exec('delete from public.nlj_rezultati');
await upisiRezultate(id.D, 3, { pobjeda: true });
await upisiRezultate(id.E, 5, { pobjeda: true });
await upisiRezultate(id.E, 9);
await upisiRezultate(id.G, 1);
const lista = async () => (await kao(id.A, 'select * from public.get_nlj_leaderboard(50)')).rows.map((r) => `${r.rank}:${r.username}:${r.pobjede}`).join(' ');
ok((await lista()) === '1:emir:5 2:dino:3', `samo pobjede (${await lista()})`);
ok((await kao(id.E, 'select public.get_my_nlj_pobjede() as n')).rows[0].n === 5 && (await kao(id.A, 'select public.get_my_nlj_pobjede() as n')).rows[0].n === 0, 'moje pobjede');
await db.query('insert into public.skriveni_nalozi (user_id) values ($1)', [id.E]);
ok((await lista()) === '1:dino:3', 'skriven nalog nije na listi');

console.log('značke');
const spisak = (await db.query(`select * from public.dostignuca_spisak where id like 'ne-ljuti-se.%' order by redoslijed`)).rows;
const line = spisak.map((z) => `${z.redoslijed} ${z.id}:${z.pragovi.join('/')}:${z.izvor}`).join(' ');
ok(line === '46 ne-ljuti-se.pobjede:5/25/100:baza 47 ne-ljuti-se.vracene:25/150/600:baza 48 ne-ljuti-se.kutije:25/150/600:baza 49 ne-ljuti-se.mirna:1:baza', line);
ok((await db.query('select count(*)::integer as n, count(distinct redoslijed)::integer as r from public.dostignuca_spisak')).rows.every((z) => z.n >= 49 && z.r === z.n), 'redoslijed bez duplikata');
const moje = async (uid) => novo(await provjeri(uid)).split(' ').filter((z) => z.startsWith('ne-ljuti-se.')).join(' ');
const korak = async (k, r, ocekivano, label) => { await upisiRezultate(id.C, k, r); const z = await moje(id.C); ok(z === ocekivano, `${label}: ${z || 'ništa'}`); };
await korak(4, { pobjeda: true }, '', '4 pobjede');
await korak(1, { pobjeda: true }, 'ne-ljuti-se.pobjede:1', '5 pobjeda');
await korak(20, { pobjeda: true }, 'ne-ljuti-se.pobjede:2', '25 pobjeda');
await korak(75, { pobjeda: true }, 'ne-ljuti-se.pobjede:3', '100 pobjeda');
await korak(4, { vracene: 6, kutije: 5 }, '', '24 vraćene, 20 kutija');
await korak(1, { vracene: 1, kutije: 5 }, 'ne-ljuti-se.kutije:1 ne-ljuti-se.vracene:1', 'po 25');
await korak(5, { vracene: 25, kutije: 25 }, 'ne-ljuti-se.kutije:2 ne-ljuti-se.vracene:2', 'po 150');
await korak(5, { vracene: 90, kutije: 90 }, 'ne-ljuti-se.kutije:3 ne-ljuti-se.vracene:3', 'po 600');
await korak(1, { pobjeda: true, mirna: true }, 'ne-ljuti-se.mirna:1', 'mirna partija');

// ---------------------------------------------------------------------------
console.log('prava');
const odbijeno = (z) => /permission denied/.test(z.error ?? '');
x = await partija();
ok((await kao(id.A, 'select id from public.nlj_partije where id = $1', [x])).rows.length === 1 && (await kao(id.A, 'select n from public.nlj_potezi where partija = $1', [x])).rows.length === 10, 'igrač čita svoju partiju i upise');
ok((await kao(id.D, 'select id from public.nlj_partije where id = $1', [x])).rows.length === 0 && (await kao(id.D, 'select n from public.nlj_potezi where partija = $1', [x])).rows.length === 0, 'tuđu ne');
ok((await kao(id.C, 'select distinct user_id from public.nlj_rezultati')).rows.every((z) => z.user_id === id.C), 'samo svoji rezultati');
const prava = async () => {
  const l = [
    await kao(id.A, 'select * from public.nlj_partije', [], 'anon'), await kao(id.A, 'select * from public.nlj_potezi', [], 'anon'), await kao(id.A, 'select * from public.nlj_rezultati', [], 'anon'),
    await rpc(id.A, 'nlj_moja', {}, 'anon'), await rpc(id.A, 'nlj_napravi', { p_verzija: 1, p_tabla: 'klasicna', p_cilj: 2, p_kutija: 3 }, 'anon'),
    await kao(id.A, `select public._nlj_upisi($1, 3::smallint, '5')`, [x]), await kao(id.A, 'select public._nlj_out($1)', [x]),
    await kao(id.A, 'select public._nlj_napusti($1, null)', [id.B]), await kao(id.A, 'select * from public._nlj_mjere($1)', [id.B]),
    await kao(id.A, 'select public._nlj_moja($1)', [x]), await kao(id.A, `select public._nlj_nova($1, 'x', 1, 'klasicna', 2, 3)`, [id.B]),
    await kao(id.A, `select public._nlj_sjedni(p, $1, 'x') from public.nlj_partije p`, [id.B]), await kao(id.A, 'select * from public._dostignuca_sve_mjere($1, now())', [id.B]),
    ...await Promise.all(['nlj_partije', 'nlj_potezi', 'nlj_rezultati'].flatMap((t) => [`delete from public.${t}`, `truncate public.${t}`]).map((q) => q)).then(async (q) => { const o = []; for (const z of q) o.push(await kao(id.A, z)); return o; }),
    await kao(id.A, `update public.nlj_partije set seed = 1`), await kao(id.A, `update public.nlj_potezi set rng = 1`), await kao(id.A, `update public.nlj_rezultati set pobjeda = true`),
    await kao(id.A, `insert into public.nlj_rezultati (partija, user_id, pobjeda, vracene, kutije, mirna) values (gen_random_uuid(), '${id.A}', true, 0, 0, false)`),
  ];
  return l.every(odbijeno) ? '' : l.map((z, i) => (odbijeno(z) ? '' : `${i}: ${JSON.stringify(z)}`)).filter(Boolean).join(' ');
};
ok((await prava()) === '', `anon ne smije ništa, a privatne funkcije i izmjene tabela su zatvorene ${await prava()}`);
ok((await rpc('', 'nlj_napravi', { p_verzija: 1, p_tabla: 'klasicna', p_cilj: 2, p_kutija: 3 })).error === 'not_signed_in' && (await rpc('', 'nlj_moja')) === null, 'bez prijave nema sobe');
ok((await db.query(`select count(*)::integer as n from pg_publication_tables where pubname = 'supabase_realtime' and tablename in ('nlj_partije', 'nlj_potezi')`)).rows[0].n === 2, 'obje tabele javljaju izmjene uživo');

console.log('ponovno pokretanje');
const stanje = async () => JSON.stringify(await Promise.all(['nlj_partije order by id', 'nlj_potezi order by partija, n', 'nlj_rezultati order by partija, user_id', 'dostignuca order by user_id, id, stepen', 'dostignuca_spisak order by redoslijed']
  .map(async (t) => (await db.query(`select * from public.${t}`)).rows)));
const s1 = await stanje();
await migracija();
ok((await stanje()) === s1, 'partije, rezultati, značke i spisak ostaju isti');
ok((await prava()) === '', 'prava ostaju ista');
await db.query('delete from auth.users where id = $1', [id.C]);
ok((await db.query('select 1 from public.nlj_rezultati where user_id = $1', [id.C])).rows.length === 0, 'brisanjem naloga nestaju i rezultati');

console.log(fails ? `\n${fails} neuspjelo` : '\nsve prošlo');
process.exit(fails ? 1 : 0);
