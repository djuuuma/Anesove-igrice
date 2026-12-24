// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.5.16`, kopiraj ovaj fajl tamo pa
// `node dnevni-cilj.mjs <putanja do repoa>`.
// Test 0050 u PGlite (Supabase stub): dnevni izazov s ciljem — jedan cilj po danu i redoslijed
// spiska, sve tri mjere na granici, dan po sarajevskom vremenu, XP samo jednom i njegov ulazak u
// bodove za nivo, provjera koja zakasni preko ponoći, dan prije početka, spisak ko je ispunio
// (bez skrivenih naloga), moja sedmica, prava i ponovno pokretanje migracije.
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
const MIG = '0050_dnevni_cilj.sql';
for (const f of readdirSync(migDir).filter((f) => f.endsWith('.sql') && f <= MIG).sort()) {
  await db.exec(readFileSync(join(migDir, f), 'utf8'));
}

const U = (c) => `00000000-0000-0000-0000-0000000000${c}`;
const users = { A: 'ana', B: 'bobo', C: 'cica', D: 'dino', E: 'eda', T: 'tester' };
const id = Object.fromEntries(Object.keys(users).map((k, i) => [k, U(String(i + 10))]));
await db.exec(`insert into auth.users values ${Object.entries(users)
  .map(([k, n]) => `('${id[k]}', '${n}@anesove-igrice.local', '{"username":"${n}"}')`)
  .join(',')};`);
await db.exec(`insert into public.skriveni_nalozi (user_id) values ('${id.T}');`);
// Rezultati s tačnim vremenom (inače ga postavlja okidač, i ograniči 10 u minuti).
await db.exec('alter table public.scores disable trigger scores_before_insert');

const q1 = async (sql, params = []) => (await db.query(sql, params)).rows[0];
const DANAS = (await q1(`select (now() at time zone 'Europe/Sarajevo')::date::text d`)).d;
const dan = async (n) => (await q1(`select ($1::date + $2::int)::text d`, [DANAS, n])).d;
const JUCE = await dan(-1);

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
const izazov = async (uid, d = null) => (await call(uid, 'select public.dnevni_izazov($1::date) r', [d])).rows?.[0]?.r;
const provjeri = async (uid) => (await call(uid, 'select public.dostignuca_provjeri() r')).rows?.[0]?.r;
/** Rezultat u trenutku `lokalno` (sarajevsko vrijeme). */
const score = (u, game, sc, lokalno, dur = 60_000) =>
  db.query(
    `insert into public.scores (user_id, game_id, score, duration_ms, created_at)
     values ($1, $2, $3, $4, $5::timestamp at time zone 'Europe/Sarajevo')`,
    [u, game, sc, dur, lokalno],
  );
/** Postavi da je danas na redu cilj `n`; sve odigrano se briše. */
const danasCilj = async (n) => {
  await db.query(`update public.dostignuca_postavke set dnevni_od = $1::date - $2::int, pocetak = '2020-01-01'`, [DANAS, n]);
  await db.exec('delete from public.dnevni_ispunjeni; delete from public.scores; delete from public.dostignuca;');
};

console.log('spisak ciljeva');
const ciljevi = (await db.query('select * from public.dnevni_ciljevi order by redoslijed')).rows;
ok(ciljevi.every((c, i) => c.redoslijed === i), `redoslijed bez rupa (${ciljevi.length})`);
ok(ciljevi.every((c, i) => c.igra !== ciljevi[(i + 1) % ciljevi.length].igra), 'ista igra ne ide dva dana zaredom');
ok((await q1('select dnevni_od::text d from public.dostignuca_postavke')).d === DANAS, 'početak je dan primjene migracije');
let r = await izazov(id.A);
ok(r?.igra === 'slozi' && r.cilj === 10000 && r.xp === 10 && r.dan === DANAS, `prvi dan: ${r?.tekst} (${r?.igra})`);
ok(r.ispunjen === false && r.vrijednost === null && r.igraci.length === 0, 'na početku: ništa, niko');
ok((await izazov(id.A, JUCE)) === null, 'dan prije početka: nema izazova');
await danasCilj(ciljevi.length + 1);
ok((await izazov(id.A)).igra === ciljevi[1].igra && (await izazov(id.A, JUCE)).igra === ciljevi[0].igra, 'spisak ide ukrug; juče je prethodni cilj');

console.log('mjera bodovi (10.000 u jednoj partiji)');
await danasCilj(0);
await score(id.A, 'slozi', 9_999, `${DANAS} 00:00`);
await score(id.A, 'soliter-spider', 50_000, `${DANAS} 00:00`);
r = await provjeri(id.A);
ok(r.izazov.length === 0, '9.999 i druga igra: nije ispunjen');
r = await izazov(id.A);
ok(r.vrijednost === 9_999 && !r.ispunjen, 'napredak = najbolja partija dana');
const bodoviPrije = (await provjeri(id.A)).bodovi;
await score(id.A, 'slozi', 10_000, `${DANAS} 00:00`);
r = await provjeri(id.A);
ok(r.izazov.length === 1 && r.izazov[0].xp === 10 && r.izazov[0].igra === 'slozi' && r.izazov[0].dan === DANAS, 'tačno 10.000: ispunjen');
// isti rezultat otključa i bronzu „Majstor eksplozija“ (10 bodova)
ok(r.novo.length === 1 && r.bodovi === bodoviPrije + 20, `XP se sabira s bodovima znački (${bodoviPrije} → ${r.bodovi})`);
await score(id.A, 'slozi', 15_000, `${DANAS} 00:00`);
const bodovi = r.bodovi;
r = await provjeri(id.A);
ok(r.izazov.length === 0 && r.bodovi === bodovi, 'ponovo istog dana: bez novog XP');
r = await izazov(id.A);
ok(r.ispunjen && r.vrijednost === 15_000 && r.igraci.map((x) => x.ime).join() === 'ana', 'izazov je ispunjen, ana je na spisku');
const prof = (await call(id.B, `select public.profil('ana') r`)).rows[0].r;
const ava = (await call(id.B, 'select bodovi from public.avatari($1::uuid[])', [[id.A]])).rows[0];
ok(prof.bodovi === bodovi && ava.bodovi === bodovi, 'profil i avatar imaju iste bodove');

console.log('dan po sarajevskom vremenu');
await score(id.B, 'slozi', 20_000, `${JUCE} 23:59:59`);
ok((await izazov(id.B)).ispunjen === false, 'jučerašnja partija ne ispunjava današnji izazov');
await danasCilj(1); // juče: slozi 10.000, danas: block-escape
await score(id.C, 'slozi', 12_000, `${JUCE} 23:59:59`);
r = await provjeri(id.C);
ok(r.izazov.length === 1 && r.izazov[0].dan === JUCE, 'provjera poslije ponoći upiše jučerašnji izazov');
await score(id.B, 'slozi', 12_000, `${DANAS} 00:00`);
ok((await provjeri(id.B)).izazov.length === 0, 'današnja partija ne ispunjava jučerašnji izazov');
ok((await izazov(id.C, JUCE)).igraci.length === 1 && (await izazov(id.C)).igraci.length === 0, 'spiskovi po danu su odvojeni');

console.log('mjera partije (3 nivoa)');
await score(id.A, 'block-escape', 700, `${DANAS} 00:00`);
await score(id.A, 'block-escape', 1400, `${DANAS} 00:00`);
await score(id.A, 'block-escape', 9000, `${DANAS} 00:00`, 0);
r = await izazov(id.A);
ok(r.vrijednost === 2 && !r.ispunjen, 'usklađivanje rekorda (trajanje 0) se ne broji');
await score(id.A, 'block-escape', 2100, `${DANAS} 00:00`);
r = await izazov(id.A);
ok(r.vrijednost === 3 && r.ispunjen && r.xp === 5, 'treći nivo: ispunjen (upisuje i sam dnevni_izazov)');
await danasCilj(2);
await score(id.A, 'soliter', 999, `${DANAS} 00:00`);
ok((await izazov(id.A)).vrijednost === null, 'Soliter: 999 bodova nije pobjeda');
await score(id.A, 'soliter', 1000, `${DANAS} 00:00`);
ok((await izazov(id.A)).ispunjen, 'Soliter: 1.000 bodova je pobjeda');

console.log('mjera vrijeme (manje od 4 minute)');
await danasCilj(8);
await score(id.A, 'soliter', 300, `${DANAS} 00:00`, 30_000);
ok((await izazov(id.A)).vrijednost === null, 'brz poraz se ne računa');
await score(id.A, 'soliter', 2000, `${DANAS} 00:00`, 240_000);
r = await izazov(id.A);
ok(r.vrijednost === 240_000 && !r.ispunjen, 'tačno 4:00: nije ispunjen');
await score(id.A, 'soliter', 2001, `${DANAS} 00:00`, 239_999);
ok((await provjeri(id.A)).izazov[0]?.xp === 15, '3:59,999: ispunjen, 15 XP');

console.log('spisak igrača i isključen sistem');
await danasCilj(0);
for (const u of [id.D, id.T, id.B]) await score(u, 'slozi', 11_000, `${DANAS} 00:00`);
for (const u of [id.D, id.T, id.B]) await provjeri(u);
r = await izazov(id.A);
ok(r.igraci.map((x) => x.ime).join() === 'dino,bobo', `redom kako su ispunili, bez skrivenog (${r.igraci.map((x) => x.ime)})`);
ok((await izazov(id.T)).ispunjen === true, 'skriveni nalog vidi svoj ispunjen izazov');
await db.exec('update public.dostignuca_postavke set pocetak = null');
await score(id.E, 'slozi', 11_000, `${DANAS} 00:00`);
ok((await provjeri(id.E)).izazov.length === 0 && (await izazov(id.E)).ispunjen === false, 'isključen sistem ne upisuje ništa');
await db.exec(`update public.dostignuca_postavke set pocetak = '2020-01-01'`);

console.log('moja sedmica');
await danasCilj(0);
const PON = (await q1(`select date_trunc('week', $1::timestamp)::date::text d`, [DANAS])).d;
const PON_JUCE = (await q1(`select date_trunc('week', $1::timestamp)::date::text d`, [JUCE])).d;
const odPon = async (n) => (await q1(`select ($1::date + $2::int)::text d`, [PON, n])).d;
const upisi = (u, d) =>
  db.query(`insert into public.dnevni_ispunjeni (user_id, dan, igra, tekst, xp) values ($1, $2::date, 'slozi', 'x', 10)`, [u, d]);
ok((await izazov(id.A)).sedmica.length === 0, 'na početku prazna');
// nedjelja prije, ponedjeljak, nedjelja i ponedjeljak poslije: broje se samo srednja dva
for (const n of [-1, 0, 6, 7]) await upisi(id.A, await odPon(n));
await upisi(id.B, await odPon(1));
r = await izazov(id.A);
ok(r.sedmica.join() === [PON, await odPon(6)].join(), `od ponedjeljka do nedjelje, samo moji dani (${r.sedmica})`);
const ocekivano = PON_JUCE === PON ? [PON, await odPon(6)] : [await odPon(-1)];
await db.query('update public.dostignuca_postavke set dnevni_od = $1::date', [JUCE]);
r = await izazov(id.A, JUCE);
ok(r.sedmica.join() === ocekivano.join(), `za juče: sedmica u kojoj je juče (${r.sedmica})`);
await db.exec('delete from public.dnevni_ispunjeni');
await score(id.A, 'block-escape', 700, `${DANAS} 00:00`);
await score(id.A, 'block-escape', 700, `${DANAS} 00:00`);
await score(id.A, 'block-escape', 700, `${DANAS} 00:00`);
r = await izazov(id.A);
ok(r.ispunjen && r.sedmica.join() === DANAS, 'upravo ispunjen dan je odmah u sedmici');
await danasCilj(5);
await db.query(`update public.profiles set created_at = '2026-01-01' where id = $1`, [id.A]);
await db.query(`update public.profiles set created_at = $2::timestamp at time zone 'Europe/Sarajevo' where id = $1`, [id.B, `${JUCE} 00:00`]);
ok((await izazov(id.A)).od === (await dan(-5)), 'od: početak izazova');
ok((await izazov(id.B)).od === JUCE, 'od: dan registracije (sarajevsko vrijeme), ako je kasniji');
await upisi(id.B, DANAS); // ostaje za provjeru ponovnog pokretanja

console.log('prava');
const err = async (...a) => (await call(...a)).error ?? '';
ok(/pogresan_dan/.test(await err(id.A, 'select public.dnevni_izazov($1::date)', [await dan(1)])), 'sutra: odbijeno');
ok(/pogresan_dan/.test(await err(id.A, 'select public.dnevni_izazov($1::date)', [await dan(-2)])), 'prekjuče: odbijeno');
ok(/not_authenticated/.test(await err('', 'select public.dnevni_izazov()')), 'bez prijave: odbijeno');
ok(/permission denied/.test(await err(id.A, 'select public.dnevni_izazov()', [], 'anon')), 'anon: odbijeno');
for (const t of ['dnevni_ciljevi', 'dnevni_ispunjeni']) {
  ok(/permission denied/.test(await err(id.A, `select * from public.${t}`)), `${t}: direktno čitanje odbijeno`);
}
ok(/permission denied/.test(await err(id.A, `insert into public.dnevni_ispunjeni (user_id, dan, igra, tekst, xp) values ($1, $2::date, 'slozi', 'x', 50)`, [id.A, DANAS])), 'direktan upis XP: odbijen');
for (const f of [`_dnevni_cilj('${DANAS}')`, `_dnevni_vrijednost('${id.B}', '${DANAS}')`, `_dnevni_upisi('${id.A}')`, `_dostignuca_provjeri('${id.B}')`, `_dostignuca_bodovi('${id.B}')`]) {
  ok(/permission denied/.test(await err(id.A, `select public.${f}`)), `${f.split('(')[0]}: privatna`);
}

console.log('ponovno pokretanje migracije');
const stanje = () => q1(`select (select count(*)::int from public.dnevni_ispunjeni) n, (select dnevni_od::text from public.dostignuca_postavke) od`);
await db.query('update public.dostignuca_postavke set dnevni_od = $1::date', [JUCE]);
const prije = await stanje();
let greska = null;
try {
  await db.exec(readFileSync(join(migDir, MIG), 'utf8'));
} catch (e) {
  greska = e.message;
}
const poslije = await stanje();
ok(greska === null, `bez greške${greska ? `: ${greska}` : ''}`);
ok(prije.n > 0 && poslije.n === prije.n && poslije.od === JUCE, 'ispunjeni izazovi i dan početka ostaju');

console.log(fails ? `\n${fails} neuspjelo` : '\nsve prošlo');
process.exit(fails ? 1 : 0);
