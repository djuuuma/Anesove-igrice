// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node dostignuca.mjs <putanja do repoa>`.
// Test 0047 u PGlite (Supabase stub): značke (pragovi na granici, dva stepena odjednom, ništa prije
// početka osim napretka Block Escapea i Čuvara, isključen sistem, proba za skrivene naloge),
// mjere koje javlja igra (dostignuca_javi: provjere, najveća vrijednost, ograničenje), bodovi i
// okvir avatara, profil (moj, tuđi, skriveni), avatari i prava (anon i direktan pristup tabelama).
// Na kraju i objava (00NN_dostignuca_on.sql): upiše početak samo jednom.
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
const MIG = '0047_dostignuca.sql';
for (const f of readdirSync(migDir).filter((f) => f.endsWith('.sql') && f <= MIG).sort()) {
  await db.exec(readFileSync(join(migDir, f), 'utf8'));
}

const U = (c) => `00000000-0000-0000-0000-0000000000${c}`;
const users = { A: 'ana', B: 'bobo', C: 'cica', D: 'dino', E: 'eda', F: 'fikret', G: 'goga', H: 'hana', T: 'tester' };
const id = Object.fromEntries(Object.keys(users).map((k, i) => [k, U(String(i + 10))]));
await db.exec(`insert into auth.users values ${Object.entries(users)
  .map(([k, n]) => `('${id[k]}', '${n}@anesove-igrice.local', '{"username":"${n}"}')`)
  .join(',')};`);
await db.exec(`insert into public.skriveni_nalozi (user_id) values ('${id.T}');`);
// Rezultati s tačnim vremenom (inače ga postavlja okidač, i ograniči 10 u minuti).
await db.exec('alter table public.scores disable trigger scores_before_insert');

const POCETAK = '2026-12-20T12:00:00+01:00';
const PRIJE = '2026-12-19T10:00:00+01:00';
/** n minuta poslije početka (sarajevsko vrijeme). */
const at = (min) => new Date(Date.parse(POCETAK) + min * 60_000).toISOString();

const score = (u, game, sc, when, dur = 60_000) =>
  db.query(
    `insert into public.scores (user_id, game_id, score, duration_ms, created_at) values ($1, $2, $3, $4, $5)`,
    [u, game, sc, dur, when],
  );
let codes = 0;
const nextCode = () => {
  const n = codes++;
  return 'S' + [100, 10, 1].map((d) => 'ABCDEFGHJK'[Math.floor(n / d) % 10]).join('');
};
/** Dvoboj p1 protiv p2; ishod iz bodova (pobjednik = više bodova), ili predaja. */
const duel = (p1, p2, s1, s2, when, { forfeit = null } = {}) =>
  db.query(
    `insert into public.duels (code, status, p1, p2, p1_name, p2_name, stages, winner, forfeit_by,
       p1_score, p2_score, updated_at)
     values ($1, 'finished', $2, $3, 'x', 'y', '{sifra}', $4, $5, $6, $7, $8)`,
    [nextCode(), p1, p2, forfeit ? (forfeit === p1 ? p2 : p1) : s1 > s2 ? p1 : s2 > s1 ? p2 : null, forfeit, s1, s2, when],
  );
/** igraci: [[id, bodovi, izašao?], …] */
const grupa = (igraci, winner, when) =>
  db.query(
    `insert into public.grupe (code, status, owner, clanovi, igraci, winner, updated_at)
     values ($1, 'finished', $2, $3::uuid[], $4::jsonb, $5, $6)`,
    [
      nextCode(),
      igraci[0][0],
      `{${igraci.map((i) => i[0]).join(',')}}`,
      JSON.stringify(igraci.map(([u, s, left], seat) => ({ id: u, name: 'x', seat, score: s, left: left ?? false }))),
      winner,
      when,
    ],
  );
const beLevels = (u, n, stars = 3) =>
  db.query(
    `insert into public.block_escape_progress (user_id, level_id, stars, points, updated_at)
     select $1, 'k' || ((i - 1) / 20 + 1) || '-' || lpad((((i - 1) % 20) + 1)::text, 2, '0'), $2, 800, $3
     from generate_series(1, $4::integer) i`,
    [u, stars, PRIJE, n],
  );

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
const provjeri = async (uid) => (await call(uid, 'select public.dostignuca_provjeri() r')).rows?.[0]?.r;
const javi = async (uid, m) => call(uid, 'select public.dostignuca_javi($1::jsonb) r', [JSON.stringify(m)]);
/** Otključani stepeni igrača: { id: najveći stepen }. */
const imam = async (uid) => {
  const r = await db.query('select id, max(stepen) s from public.dostignuca where user_id = $1 group by id', [uid]);
  return Object.fromEntries(r.rows.map((x) => [x.id, x.s]));
};
const novo = (r) => (r?.novo ?? []).map((x) => `${x.id}:${x.stepen}`).sort().join(' ');

// ---------------------------------------------------------------------------
console.log('isključeno (pocetak null)');
await score(id.A, 'slozi', 50_000, PRIJE);
let r = await provjeri(id.A);
ok(r?.ukljuceno === false && r.novo.length === 0 && r.bodovi === 0, `ana ne dobija ništa: ${JSON.stringify(r)}`);
ok((await javi(id.A, { 'slozi.kombo': 5 })).rows?.[0]?.r?.ukljuceno === false, 'javi radi bez greške');
ok((await db.query('select count(*)::int n from public.dostignuca_mjere_igre')).rows[0].n === 0, '…ali ništa ne upiše');

console.log('proba: skriveni nalog broji i dok je isključeno');
await score(id.T, 'slozi', 12_000, PRIJE);
r = await provjeri(id.T);
ok(r?.ukljuceno === true && novo(r) === 'slozi.bodovi:1', `tester: ${novo(r)}`);

// ---------------------------------------------------------------------------
await db.query('update public.dostignuca_postavke set pocetak = $1', [POCETAK]);
console.log('od početka: staro se ne broji, osim napretka Block Escapea i Čuvara');
await beLevels(id.A, 25);
await db.query(
  `insert into public.cuvari_carsije_progress (user_id, map_id, lako, srednje, tesko, talas, updated_at)
   values ($1, 'bascarsija', true, true, false, 31, $2)`,
  [id.A, PRIJE],
);
r = await provjeri(id.A);
ok(
  novo(r) === 'block-escape.nivoi:1 block-escape.zvijezde:1 cuvari-carsije.medalje:1 cuvari-carsije.talas:1',
  `ana (50 000 u Eksploziji prije početka se ne broji): ${novo(r)}`,
);
ok(r.bodovi === 40, `4 bronze = 40 bodova (${r.bodovi})`);
r = await provjeri(id.A);
ok(r.novo.length === 0 && r.bodovi === 40, 'ponovna provjera ne mijenja ništa');

console.log('pragovi na granici i dva stepena odjednom');
await score(id.B, 'slozi', 9_999, at(1));
ok(novo(await provjeri(id.B)) === '', 'Eksplozija 9 999: ništa');
await score(id.B, 'slozi', 30_000, at(2));
ok(novo(await provjeri(id.B)) === 'slozi.bodovi:1 slozi.bodovi:2', '30 000: bronza i srebro odjednom');
for (let i = 0; i < 7; i++) await score(id.B, 'slozi', 100, at(3 + i));
ok(!('slozi.partije' in (await imam(id.B))), '9 partija Eksplozije: ništa');
await score(id.B, 'slozi', 100, at(11));
await provjeri(id.B);
ok((await imam(id.B))['slozi.partije'] === 1, '10 partija: bronza');

await score(id.C, 'soliter', 1000 + 900, at(1), 180_000);
await provjeri(id.C);
let c = await imam(id.C);
ok(c['soliter.munja'] === 1 && c['soliter.pobjede'] === 1, 'Munja 3:00: bronza (srebro traži manje od 3:00)');
await score(id.C, 'soliter-tri', 1000 + 1000, at(2), 179_999);
await score(id.C, 'soliter', 615, at(3), 10_000); // poraz, ma koliko brz
await provjeri(id.C);
c = await imam(id.C);
ok(c['soliter.munja'] === 2, 'Tri karte za 2:59.999: srebro');
ok(c['soliter.pobjede'] === 1, 'poraz (615) nije pobjeda');

await beLevels(id.D, 19, 1);
await provjeri(id.D);
ok(!('block-escape.nivoi' in (await imam(id.D))), 'Block Escape 19 nivoa: ništa');
await db.query(`insert into public.block_escape_progress values ($1, 'k1-20', 1, 800, $2)`, [id.D, PRIJE]);
await provjeri(id.D);
ok((await imam(id.D))['block-escape.nivoi'] === 1, '20 nivoa (k1-20): bronza');

console.log('Slagalica: pobjede, niz, protivnici, grupa, tajne');
// eda: P P (protivnikova predaja ne prekida) P = niz 3; protiv bobe i cice = 2 protivnika
await duel(id.E, id.B, 50, 40, at(10));
await duel(id.E, id.C, 50, 49, at(11)); // za dlaku
await duel(id.B, id.E, 0, 0, at(12), { forfeit: id.B }); // bobo predao: ne broji se
await duel(id.E, id.B, 60, 30, at(13));
await duel(id.E, id.T, 90, 10, at(14)); // sa skrivenim: ništa
await provjeri(id.E);
let e = await imam(id.E);
ok(e['sestoboj.pobjede'] === 1, 'eda 3 pobjede: bronza Šampiona');
ok(e['sestoboj.niz'] === 1, 'niz 3 (predaja protivnika i partija sa skrivenim ga ne prekidaju): bronza');
ok(e['sestoboj.protivnici'] === 1, '2 različita protivnika: bronza');
ok(e['tajno.za-dlaku'] === 1, 'pobjeda s jednim bodom razlike: Za dlaku');
await duel(id.E, id.B, 10, 10, at(15)); // neriješeno prekida niz
await duel(id.E, id.B, 70, 10, at(16));
await duel(id.E, id.B, 70, 10, at(17));
await duel(id.E, id.B, 70, 10, at(18));
await duel(id.E, id.B, 70, 10, at(19));
await provjeri(id.E);
ok((await imam(id.E))['sestoboj.niz'] === 1, 'neriješeno prekida niz: 4 zaredom je i dalje bronza');
await duel(id.E, id.B, 70, 10, at(20));
await provjeri(id.E);
ok((await imam(id.E))['sestoboj.niz'] === 2, '5 zaredom: srebro');

// fikret: 5 poraza zaredom pa pobjeda; prije početka se ne broji
await duel(id.F, id.B, 70, 10, PRIJE);
for (let i = 0; i < 4; i++) await duel(id.F, id.B, 10, 70, at(30 + i));
await duel(id.F, id.C, 0, 0, at(34), { forfeit: id.F }); // moja predaja je poraz
await provjeri(id.F);
ok(!('sestoboj.pobjede' in (await imam(id.F))), 'pobjeda prije početka se ne broji');
await duel(id.F, id.B, 70, 10, at(35));
await provjeri(id.F);
let f = await imam(id.F);
ok(f['tajno.ne-predaje-se'] === 1 && f['sestoboj.pobjede'] === 1, 'pobjeda poslije 5 poraza: Ne predaje se');

// goga: grupa od 3 (pobjeda), grupa od 2 se ne broji za „Prvi u grupi“
await grupa([[id.G, 30], [id.B, 20]], id.G, at(40));
await provjeri(id.G);
ok(!('sestoboj.grupa' in (await imam(id.G))), 'pobjeda u grupi od 2: ništa');
await grupa([[id.G, 30], [id.B, 20], [id.C, 10, true]], id.G, at(41));
await provjeri(id.G);
ok((await imam(id.G))['sestoboj.grupa'] === 1, 'pobjeda u grupi od 3 (jedan izašao): Prvi u grupi');

console.log('sve igre: dani zaredom, svestrani, tajne po vremenu');
// hana: 3 dana zaredom po sarajevskom vremenu (23:30 i 00:30 su različiti dani)
await score(id.H, 'slozi', 10, '2026-12-21T23:30:00+01:00');
await score(id.H, 'slozi', 10, '2026-12-22T00:30:00+01:00');
await provjeri(id.H);
ok(!('zajednicko.dani' in (await imam(id.H))), '2 dana: ništa');
await score(id.H, 'sestoboj-grupa', 10, '2026-12-23T22:00:00+01:00');
await provjeri(id.H);
let h = await imam(id.H);
ok(h['zajednicko.dani'] === 1, '3 dana zaredom (Sarajevo): bronza');
ok(!('tajno.nocna-ptica' in h), 'u 00:30 nije noćna ptica');
await score(id.H, 'soliter-spider-2', 10, '2026-12-24T02:30:00+01:00');
await score(id.H, 'block-escape', 10, at(2000));
await score(id.H, 'cuvari-carsije', 10, at(2001));
await provjeri(id.H);
h = await imam(id.H);
ok(h['tajno.nocna-ptica'] === 1, 'partija u 2:30: Noćna ptica');
ok(!('zajednicko.svestrani' in h), '5 od 6 igara: nije Svestrani');
await score(id.H, 'ludi-spust', 10, at(2002));
await provjeri(id.H);
h = await imam(id.H);
ok(h['zajednicko.svestrani'] === 1, 'svih 6 kartica (modovi se broje kao igra): Svestrani');
ok(!('tajno.docek' in h), 'nije bilo dočeka');
await score(id.H, 'slozi', 10, '2027-01-01T00:20:00+01:00');
await provjeri(id.H);
ok((await imam(id.H))['tajno.docek'] === 1, 'partija u 00:20 na Novu godinu: Doček');

// ---------------------------------------------------------------------------
console.log('mjere iz igre (dostignuca_javi)');
const err = async (m) => (await javi(id.D, m)).error ?? '';
ok(/invalid_mjere/.test(await err({ 'slozi.nepoznato': 1 })), 'nepoznat ID: odbijeno');
ok(/invalid_mjere/.test(await err({ 'slozi.bodovi': 99_999 })), 'ID s izvorom baza: odbijeno');
ok(/invalid_mjere/.test(await err({ 'slozi.kombo': 31 })), 'iznad granice (kombo 31): odbijeno');
ok(/invalid_mjere/.test(await err({ 'slozi.kombo': 2.5 })), 'necijeli broj: odbijeno');
ok(/invalid_mjere/.test(await err({ 'slozi.kombo': '5' })), 'tekst: odbijeno');
ok(/invalid_mjere/.test(await err([1])), 'niz umjesto objekta: odbijeno');
ok(
  /invalid_mjere/.test(await err(Object.fromEntries([...Array(21)].map((_, i) => [`x.k${i}`, 1])))),
  'više od 20 mjera: odbijeno',
);
ok((await db.query('select count(*)::int n from public.dostignuca_mjere_igre')).rows[0].n === 0, 'odbijeno ništa ne upiše');
r = (await javi(id.D, { 'slozi.kombo': 5, 'slozi.cista-tabla': 1 })).rows?.[0]?.r;
ok(novo(r) === 'slozi.cista-tabla:1 slozi.kombo:1 slozi.kombo:2', `kombo 5 + čista tabla: ${novo(r)}`);
await javi(id.D, { 'slozi.kombo': 3 });
const kombo = await db.query(`select vrijednost from public.dostignuca_mjere_igre where user_id = $1 and id = 'slozi.kombo'`, [id.D]);
ok(kombo.rows[0].vrijednost === 5, 'manja vrijednost ne briše veću (ostaje 5)');
let limited = '';
for (let i = 0; i < 20 && !limited; i++) limited = (await javi(id.D, { 'slozi.kombo': 1 })).error ?? '';
ok(/rate_limited/.test(limited), `21. poziv u minuti: ${limited || 'nije odbijen'}`);

console.log('bodovi, nivo i okvir avatara');
const bod = async (uid) => (await provjeri(uid)).bodovi;
const nivo = async (b) => (await db.query('select public._dostignuca_nivo($1) n', [b])).rows[0].n;
ok((await nivo(0)) === 1 && (await nivo(19)) === 1 && (await nivo(20)) === 2 && (await nivo(1699)) === 17 && (await nivo(1700)) === 18,
  'nivo: 0 → 1, 19 → 1, 20 → 2, 1 699 → 17, 1 700 → 18');
const bD = await bod(id.D); // bronza nivoi + bronza i srebro komba + čista tabla = 10 + 35 + 25
ok(bD === 70, `dino: 70 bodova (${bD}), nivo ${await nivo(bD)}`);
const uredi = (uid, a, b, o) => call(uid, 'select public.profil_uredi($1, $2, $3::smallint)', [a, b, o]);
ok(/okvir_zakljucan/.test((await uredi(id.D, 'fildzan', 'zelena', 1)).error ?? ''), 'bronzani okvir na nivou 3: odbijeno');
ok(/invalid_avatar/.test((await uredi(id.D, 'zmaj', 'zelena', null)).error ?? ''), 'nepoznata ikonica: odbijeno');
ok(/invalid_avatar/.test((await uredi(id.D, null, 'roza', null)).error ?? ''), 'nepoznata boja: odbijeno');
ok(!(await uredi(id.D, 'fildzan', 'zelena', 0)).error, 'bez okvira: može');
const pd = (await db.query('select avatar, avatar_boja, okvir from public.profiles where id = $1', [id.D])).rows[0];
ok(pd.avatar === 'fildzan' && pd.avatar_boja === 'zelena' && pd.okvir === 0, 'avatar upisan');
ok(/permission denied/.test((await call(id.D, `update public.profiles set okvir = 4 where id = '${id.D}'`)).error ?? ''),
  'direktan upis u profiles: odbijeno');
// dino dobije 140 bodova (nivo 5): bronzani okvir se otključa
await db.query(
  `insert into public.dostignuca (user_id, id, stepen) values ($1, 'slozi.bodovi', 1), ($1, 'slozi.bodovi', 2),
     ($1, 'slozi.bodovi', 3), ($1, 'slozi.partije', 1)`,
  [id.D],
);
ok((await bod(id.D)) === 165 && (await nivo(165)) === 5, 'dino 165 bodova: nivo 5');
ok(!(await uredi(id.D, 'fildzan', 'zelena', 1)).error, 'nivo 5: bronzani okvir može');
ok(/okvir_zakljucan/.test((await uredi(id.D, 'fildzan', 'zelena', 2)).error ?? ''), 'srebrni (nivo 8): odbijeno');
await uredi(id.D, 'fildzan', 'zelena', null);

console.log('avatari');
let av = (await call(id.D, 'select * from public.avatari($1::uuid[])', [`{${id.D},${id.A},${id.T}}`])).rows;
const avD = av.find((x) => x.user_id === id.D);
const avA = av.find((x) => x.user_id === id.A);
ok(av.length === 2 && !av.some((x) => x.user_id === id.T), 'skriveni igrač se ne vraća drugima');
ok(avD?.okvir === 1 && avD.bodovi === 165 && avD.najnovija !== null, `moj red: okvir auto = 1, najnovija (${avD?.najnovija})`);
ok(avA?.okvir === 0 && avA.najnovija === null && avA.bodovi === 40, 'tuđi red: bez najnovije');
av = (await call(id.T, 'select * from public.avatari($1::uuid[])', [`{${id.T}}`])).rows;
ok(av.length === 1, 'skriveni vidi sebe');

console.log('profil');
const profil = async (uid, ime, pob = {}) =>
  (await call(uid, 'select public.profil($1, $2::jsonb) p', [ime, JSON.stringify(pob)])).rows?.[0]?.p;
let p = await profil(id.C, null, { soliter: 1000, 'soliter-tri': 1000 });
ok(p?.ja === true && p.ime === 'cica' && p.ukljuceno === true, 'moj profil');
const sol = p.statistika.find((s) => s.igra === 'soliter');
ok(sol?.partija === 2 && sol.pobjede === 1 && sol.rekord === 1900, `statistika Solitera: ${JSON.stringify(sol)}`);
ok(p.spisak.length === 30 && p.znacke.length === 3, `spisak 30, značke ${p.znacke.length}`);
ok(p.mjere['soliter.munja'] === 179_999 && !('tajno.za-dlaku' in p.mjere), 'mjere za trake (bez tajni)');
p = await profil(id.C, 'EDA');
ok(p?.ja === false && p.ime === 'eda' && p.slagalica.pobjede === 8, `tuđi profil po imenu (bez velikih slova): ${p?.slagalica?.pobjede} pobjeda`);
ok(p.slagalica.nerijeseno === 1 && p.slagalica.porazi === 0, 'eda: 1 neriješeno, 0 poraza');
ok((await profil(id.C, 'tester')) === null, 'skriveni igrač: null');
ok((await profil(id.C, 'niko')) === null, 'nepostojeći: null');
ok((await profil(id.T, null))?.ja === true, 'skriveni vidi svoj profil');
const ima = (pp, zid, st) => pp.imaju.find((x) => x.id === zid && x.stepen === st)?.broj ?? 0;
p = await profil(id.A, null);
ok(ima(p, 'slozi.bodovi', 1) === 2 && p.igraca === 8, `bronzu Majstora eksplozija imaju 2 od 8 (tester se ne broji): ${ima(p, 'slozi.bodovi', 1)} od ${p.igraca}`);

console.log('ponovno pokretanje migracije');
const prije = (await db.query('select count(*)::int n from public.dostignuca')).rows[0].n;
await db.exec(readFileSync(join(migDir, MIG), 'utf8'));
ok((await db.query('select count(*)::int n from public.dostignuca')).rows[0].n === prije, 'značke ostaju');
ok((await db.query('select avatar from public.profiles where id = $1', [id.D])).rows[0].avatar === 'fildzan', 'avatar ostaje');
ok((await db.query('select pocetak from public.dostignuca_postavke')).rows[0].pocetak !== null, 'početak ostaje');

console.log('objava (0048)');
await db.exec('update public.dostignuca_postavke set pocetak = null');
const ON = readdirSync(migDir).find((f) => /^\d{4}_dostignuca_on\.sql$/.test(f));
await db.exec(readFileSync(join(migDir, ON), 'utf8'));
const poc1 = (await db.query('select pocetak from public.dostignuca_postavke')).rows[0].pocetak;
ok(poc1 !== null && Math.abs(Date.now() - new Date(poc1).getTime()) < 60_000, `${ON}: početak = sada`);
ok((await call(id.A, 'select public.dostignuca_provjeri() as r')).rows?.[0]?.r?.ukljuceno === true, 'poslije objave: uključeno za sve');
await db.query('update public.dostignuca_postavke set pocetak = $1', [POCETAK]);
await db.exec(readFileSync(join(migDir, ON), 'utf8'));
ok(new Date((await db.query('select pocetak from public.dostignuca_postavke')).rows[0].pocetak).toISOString() === new Date(POCETAK).toISOString(), 'ponovno pokretanje ne mijenja početak');

console.log('prava');
for (const fn of ['dostignuca_provjeri()', `dostignuca_javi('{}')`, 'profil()', 'avatari(null)', 'profil_uredi(null, null, null)']) {
  ok(/permission denied/.test((await call(id.A, `select public.${fn}`, [], 'anon')).error ?? ''), `anon: ${fn} odbijeno`);
}
for (const fn of ['_dostignuca_mjere(null, null)', '_dostignuca_provjeri(null)', '_sestoboj_ishodi(null)']) {
  ok(/permission denied/.test((await call(id.A, `select * from public.${fn}`)).error ?? ''), `prijavljen: ${fn} odbijeno`);
}
for (const t of ['dostignuca', 'dostignuca_spisak', 'dostignuca_mjere_igre', 'dostignuca_postavke', 'dostignuca_javljanja']) {
  ok(/permission denied/.test((await call(id.A, `select * from public.${t}`)).error ?? ''), `čitanje ${t}: odbijeno`);
}
ok(/not_authenticated/.test((await call('', 'select public.dostignuca_provjeri()')).error ?? ''), 'bez prijave: not_authenticated');

console.log(fails ? `\n${fails} neuspjelo` : '\nsve prošlo');
process.exit(fails ? 1 : 0);
