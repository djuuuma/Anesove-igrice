// Pokretanje: u praznom folderu `npm i @electric-sql/pglite@0.3` (Postgres 17, kao produkcija),
// kopiraj ovaj fajl tamo pa `node slagalica.mjs <putanja do repoa>` (oko 20 s).
// Test 0053 u PGlite (Supabase stub): spremljeni kompleti slova — iste riječi kao prije, isti odnos
// dužina (45/35/20 %), rad s praznom tabelom i to da igrač ne može vidjeti riječ računara unaprijed.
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
const q = async (sql, p = []) => (await db.query(sql, p)).rows;
const v = async (sql, p = []) => Object.values((await q(sql, p))[0])[0];

// Kao na Supabaseu: nove tabele i funkcije u public su po pravilu otvorene klijentu.
await db.exec(`
  create role anon; create role authenticated; create role service_role;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
  create publication supabase_realtime;
`);
const migDir = join(repo, 'supabase/migrations');
const migs = readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort();
for (const f of migs) await db.exec(readFileSync(join(migDir, f), 'utf8'));
const nova = readFileSync(join(migDir, '0053_slagalica_brzina.sql'), 'utf8');
await db.exec(nova); // ponovno pokretanje
console.log(`migracije ${migs[0].slice(0, 4)}–${migs.at(-1).slice(0, 4)} OK`);

// Stara pretraga (0007) pod drugim imenom, za poređenje.
const stara = readFileSync(join(migDir, '0007_slagalica.sql'), 'utf8').match(/create or replace function public\._slagalica_fits[\s\S]*?\$\$;/)[0];
await db.exec(stara.replace('_slagalica_fits', '_staro_fits'));

const rijeci = readFileSync(join(repo, 'supabase/seed/slagalica_words.csv'), 'utf8').trim().split('\n').slice(1).map((l) => l.split(','));
await q('insert into public.slagalica_words (word, computer) select * from unnest($1::text[], $2::bool[])', [rijeci.map((r) => r[0]), rijeci.map((r) => r[1] === 'true')]);
await db.exec('analyze');

// ---------- nezavisan račun u JS-u ----------
const plocice = (w) => w.match(/dž|lj|nj|./gu);
const racunar = rijeci.filter((r) => r[1] === 'true').map((r) => plocice(r[0]));
const staju = (slova) => racunar.filter((w) => {
  const ima = [...slova];
  return w.every((t) => { const i = ima.indexOf(t); if (i < 0) return false; ima.splice(i, 1); return true; });
});
/** {dužina: [riječi]} iz kojih računar smije birati, i šansa svake dužine. */
const izbor = (slova) => {
  const sve = staju(slova), naj = Math.max(...sve.map((w) => w.length)), sansa = {}, skup = {};
  [[0, 45], [1, 35], [2, 20]].forEach(([kraca, p]) => {
    const cilj = Math.max(Math.min(naj, 5), naj - kraca), manje = sve.map((w) => w.length).filter((l) => l <= cilj);
    const l = manje.length ? Math.max(...manje) : naj;
    sansa[l] = (sansa[l] ?? 0) + p;
    skup[l] = sve.filter((w) => w.length === l).map((w) => w.join('')).sort();
  });
  return { sansa, skup };
};
const isto = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const poKljucu = (o) => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, [...x].sort()]).sort(([a], [b]) => a - b));

// ---------- prazna tabela: sve radi kao prije ----------
{
  const s = await v('select public._slagalica_letters()');
  ok(s.length === 12, 'bez spremljenih kompleta slova se izvuku na licu mjesta');
  const c = await v('select public._slagalica_computer($1)', [s]), { skup } = izbor(s);
  ok(skup[c.len]?.includes(c.word), `bez spremljenih kompleta računar nađe riječ (${c.word})`);
  const n = await v(`select public._slagalica_computer(array['b','c','č','ć','d','f','g','h','k','l','m','p'])`);
  ok(n.word === null && n.len === 0, 'slova bez ijedne riječi → {word: null, len: 0}');
}

// ---------- punjenje ----------
ok(await v('select public._slagalica_napuni(120)') === 120, '_slagalica_napuni(120) vrati 120 kompleta');
ok(await v('select public._slagalica_napuni(30)') === 150, 'sljedeći poziv dodaje na postojeće');
const kompleti = await q('select id, slova, rijeci from public.slagalica_kompleti order by id');
{
  const samoglasnici = new Set(['a', 'e', 'i', 'o', 'u']);
  ok(kompleti.every((k) => { const n = k.slova.filter((t) => samoglasnici.has(t)).length; return n >= 4 && n <= 6 && k.slova.every((t) => k.slova.filter((x) => x === t).length <= 2); }),
    'svaki komplet: 4–6 samoglasnika i najviše dva ista slova');
  ok(kompleti.every((k) => isto(poKljucu(k.rijeci), poKljucu(izbor(k.slova).skup))), 'spremljene riječi = nezavisan račun, za svih 150 kompleta');
  let isti = true;
  for (const k of kompleti.slice(0, 12)) {
    const [a, b] = await Promise.all(['_staro_fits', '_slagalica_fits'].map((f) => v(`select array_agg(word order by word) from public.${f}($1)`, [k.slova])));
    isti &&= isto(a, b) && a.length === staju(k.slova).length;
  }
  ok(isti, 'nova pretraga nađe iste riječi kao stara (12 kompleta)');
}

// ---------- izbor riječi računara ----------
{
  const N = 4000;
  let odnos = true, sveRijeci = true, unutra = true;
  for (const k of kompleti.filter((x) => Object.keys(x.rijeci).length === 3).slice(0, 6)) {
    const { sansa, skup } = izbor(k.slova), broj = {}, vidjene = new Set();
    for (const { o } of await q('select public._slagalica_computer($1) o from generate_series(1, $2::int)', [k.slova, N])) {
      broj[o.len] = (broj[o.len] ?? 0) + 1;
      vidjene.add(o.word);
      unutra &&= !!skup[o.len]?.includes(o.word);
    }
    odnos &&= Object.entries(sansa).every(([l, p]) => Math.abs((broj[l] / N) * 100 - p) < 4);
    const naj = skup[Math.max(...Object.keys(skup))];
    if (naj.length < 60) sveRijeci &&= naj.every((w) => vidjene.has(w));
  }
  ok(unutra, 'računar daje samo riječi iz spremljenih');
  ok(odnos, 'odnos dužina je 45/35/20 %');
  ok(sveRijeci, 'svaka od najdužih riječi može doći na red');
}

// ---------- slova za rundu ----------
{
  const s = (await q('select public._slagalica_letters() s from generate_series(1, 1500)')).map((r) => r.s.join(','));
  const spremljeni = new Set(kompleti.map((k) => k.slova.join(',')));
  ok(s.every((x) => spremljeni.has(x)), 'slova dolaze iz spremljenih kompleta');
  ok(new Set(s).size > 145, `svi kompleti dolaze na red (${new Set(s).size} od 150)`);
  await db.exec('delete from public.slagalica_kompleti where id between 60 and 150');
  ok((await q('select public._slagalica_letters() s from generate_series(1, 200)')).every((r) => r.s?.length === 12), 'rupe u brojevima redova ne smetaju');
}

// ---------- cijela runda i prava ----------
const [A, B] = ['a', 'b'].map((c) => `00000000-0000-0000-0000-00000000000${c}`);
for (const [id, n] of [[A, 'ana'], [B, 'bobo']]) await q('insert into auth.users values ($1, $2, $3)', [id, `${n}@anesove-igrice.local`, { username: n }]);
const kao = async (id, sql, p = []) => { await q(`select set_config('test.uid', $1, false)`, [id]); return v(sql, p); };
{
  const d = (await kao(A, 'select public.duel_create()')).duel;
  await kao(B, 'select public.duel_join($1)', [d.code]);
  await kao(A, 'select public.duel_ready($1)', [d.id]);
  await kao(B, 'select public.duel_ready($1)', [d.id]);
  await kao(A, 'select public.duel_generate($1)', [d.id]);
  const uIgri = (await q('select stage_data, stage_result from public.duels where id = $1', [d.id]))[0];
  ok(uIgri.stage_data.type === 'rijec' && isto(Object.keys(uIgri.stage_data).sort(), ['letters', 'type']) && !uIgri.stage_result,
    'dok runda traje, red dvoboja nosi samo slova');
  await q(`update public.duels set deadline = deadline - (play_from - now()) - interval '50 ms', play_from = now() - interval '50 ms' where id = $1`, [d.id]);
  await kao(A, 'select public.duel_submit($1, 0, $2)', [d.id, { idx: [0, 1, 2] }]);
  await kao(B, 'select public.duel_submit($1, 0, $2)', [d.id, { idx: [2, 1, 0] }]);
  const r = (await q('select phase, stage_data, stage_result from public.duels where id = $1', [d.id]))[0], c = r.stage_result?.computer;
  ok(r.phase === 'reveal' && izbor(r.stage_data.letters).skup[c.len]?.includes(c.word), `kraj runde: računar ima riječ od tih slova (${c?.word})`);
}
for (const uloga of ['anon', 'authenticated']) {
  await db.exec(`set role ${uloga}`);
  const pada = async (sql) => { try { await db.query(sql); return false; } catch (e) { return /permission denied/.test(e.message); } };
  ok(await pada('select * from public.slagalica_kompleti'), `${uloga}: ne čita spremljene komplete`);
  const f = ['_slagalica_fits(array[]::text[])', '_slagalica_rijeci(array[]::text[])', '_slagalica_izvuci()', '_slagalica_napuni(1)', '_slagalica_letters()', '_slagalica_computer(array[]::text[])'];
  let sve = true;
  for (const x of f) sve &&= await pada(`select public.${x}`);
  ok(sve, `${uloga}: ne može zvati pomoćne funkcije`);
  await db.exec('reset role');
}

console.log(fails ? `\n${fails} NIJE PROŠLO` : '\nSve prošlo');
process.exit(fails ? 1 : 0);
