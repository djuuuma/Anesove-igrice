// Benchmark baze: sve migracije u lokalnoj bazi, rječnik Slagalice i 100 puta više igrača i partija
// nego što ih je bilo 2026-12-29 (15 igrača, 482 rezultata, 40 dvoboja). Živu bazu ne dira.
//
// Mora biti PGlite 0.3 (Postgres 17, kao produkcija). Postgres 18 (PGlite 0.5) sam zaobiđe najveću
// grešku u upitu za riječ računara, pa bi se ovdje vidjelo da je sve u redu.
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ALATI, REPO, dio, mjeriCekaj, predaj, zbir } from './alat.mjs';

if (!existsSync(join(ALATI, 'node_modules/@electric-sql/pglite'))) {
  console.error('  baza: preskočeno, nema PGlite. Instaliraj ga (van projekta):');
  console.error('    npm i --prefix node_modules/.cache/benchmark @electric-sql/pglite@0.3');
  process.exit(3);
}
const { PGlite } = await import(pathToFileURL(createRequire(join(ALATI, 'x.js')).resolve('@electric-sql/pglite')).href);

const db = new PGlite();
await db.exec(`
  create role anon; create role authenticated; create role service_role;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  create publication supabase_realtime;
`);
const migracije = join(REPO, 'supabase/migrations');
for (const f of readdirSync(migracije).filter((f) => f.endsWith('.sql')).sort()) await db.exec(readFileSync(join(migracije, f), 'utf8'));

// Proba migracije koja još nema broj: DODATNI_SQL=<fajl> node scripts/benchmark/pokreni.mjs baza
const dodatni = process.env.DODATNI_SQL ? readFileSync(process.env.DODATNI_SQL, 'utf8') : null;

// ---------- podaci ----------

const IGRACA = 1500;
const uid = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
await db.query(
  `insert into auth.users select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid,
     'igrac' || n || '@anesove-igrice.local', jsonb_build_object('username', 'igrac' || n)
   from generate_series(1, $1::int) n`, [IGRACA]);

const rijeci = readFileSync(join(REPO, 'supabase/seed/slagalica_words.csv'), 'utf8').trim().split('\n').slice(1).map((l) => l.split(','));
await db.query('insert into public.slagalica_words (word, computer) select * from unnest($1::text[], $2::bool[])', [rijeci.map((r) => r[0]), rijeci.map((r) => r[1] === 'true')]);

// Okidači bi svakom redu dali isto vrijeme i ograničili broj u minuti, pa se za punjenje gase.
await db.exec(`
  select setseed(0.5);
  alter table public.scores disable trigger user;
  insert into public.scores (user_id, game_id, score, duration_ms, created_at)
    select ('00000000-0000-0000-0000-' || lpad((1 + floor(random() * random() * ${IGRACA}))::text, 12, '0'))::uuid,
      (array['soliter','soliter','block-escape','slozi','sestoboj','soliter-spider','ludi-spust'])[1 + floor(random() * 7)],
      floor(random() * 20000)::int, 60000 + floor(random() * 600000)::int, now() - random() * interval '60 days'
    from generate_series(1, 48200);
  alter table public.scores enable trigger user;
  insert into public.duels (code, status, p1, p2, p1_name, p2_name, stages, phase, winner, updated_at, created_at)
    select 'AAAA', 'finished', a, b, 'a', 'b', array['broj'], 'reveal', case when random() < 0.5 then a else b end, t, t
    from (select ('00000000-0000-0000-0000-' || lpad((1 + floor(random() * 700))::text, 12, '0'))::uuid a,
            ('00000000-0000-0000-0000-' || lpad((701 + floor(random() * 700))::text, 12, '0'))::uuid b,
            now() - random() * interval '60 days' t from generate_series(1, 4000)) x;
  analyze;
`);

if (dodatni) await db.exec(dodatni);
// Spremljeni kompleti slova (0053): na živoj bazi ih je 5.000; za mjerenje je dovoljno i manje.
if ((await db.query(`select to_regproc('public._slagalica_napuni') is not null as ima`)).rows[0].ima) {
  await db.query('select public._slagalica_napuni(300)');
  await db.exec('analyze public.slagalica_kompleti');
}

// ---------- pomoćno ----------

const kao = async (n, sql, p = []) => {
  await db.query(`select set_config('test.uid', $1, false)`, [uid(n)]);
  return mjeriCekaj(async () => (await db.query(sql, p)).rows);
};
const pomjeri = (id) => db.query(
  `update public.duels set deadline = deadline - (play_from - now()) - interval '50 ms', play_from = now() - interval '50 ms' where id = $1`, [id]);

// ---------- Slagalica: runda „riječ“ kroz iste funkcije koje zove aplikacija ----------

await db.exec(`create or replace function public._duel_stages() returns text[] language sql immutable
  set search_path = '' as $$ select array['rijec','rijec']::text[] $$;`);
const slova = [], rijec = [];
for (let i = 0; i < 22; i++) {
  const [a, b] = [1401 + i * 2, 1402 + i * 2];
  const d = (await kao(a, 'select public.duel_create() o'))[1][0].o.duel;
  await kao(b, 'select public.duel_join($1) o', [d.code]);
  await kao(a, 'select public.duel_ready($1) o', [d.id]);
  await kao(b, 'select public.duel_ready($1) o', [d.id]);
  slova.push((await kao(a, 'select public.duel_generate($1) o', [d.id]))[0]);
  await pomjeri(d.id);
  await kao(a, 'select public.duel_submit($1, 0, $2) o', [d.id, { idx: [0, 1, 2] }]);
  const [ms, r] = await kao(b, 'select public.duel_submit($1, 0, $2) o', [d.id, { idx: [2, 1, 0] }]);
  if (r[0].o.duel?.phase !== 'reveal' && r[0].o.phase !== 'reveal') throw new Error(`runda nije završena: ${JSON.stringify(r[0].o).slice(0, 300)}`);
  rijec.push(ms);
}

// ---------- 100 puta više igrača ----------

const POCETNA = [
  ['select game_id, best_score from public.personal_bests where user_id = auth.uid()'],
  ['select public.get_my_duel_wins()'], ['select public.get_my_block_escape_furthest()'],
  ['select public.get_my_cuvari_carsije_bodovi()'], ['select public.get_my_sudoku()'],
  ['select public.dnevni_izazov(null)'], ['select * from public.avatari(array[auth.uid()])'],
];
const pocetna = [], provjera = [], lista = [];
for (let i = 0; i < 25; i++) {
  const n = 1 + i * 7;
  const t = [];
  for (const [sql] of POCETNA) t.push((await kao(n, sql))[0]);
  pocetna.push(zbir(t));
  provjera.push((await kao(n, 'select public.dostignuca_provjeri()'))[0]);
  lista.push((await kao(n, `select * from public.get_leaderboard('soliter', 50)`))[0]);
}

predaj({
  'slagalica.rijec': dio(rijec, 0.5),
  'slagalica.slova': dio(slova, 0.5),
  'baza100.pocetna': dio(pocetna, 0.5),
  'baza100.provjera': dio(provjera, 0.5),
  'baza100.lista': dio(lista, 0.5),
});
