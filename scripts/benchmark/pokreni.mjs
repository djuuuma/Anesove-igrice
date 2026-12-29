// Benchmark: gdje je projekat danas i koliko fali do ciljeva iz docs/plan-100x.md (oko 1,5 min).
//
//   node scripts/benchmark/pokreni.mjs                    sve, u poređenju s docs/benchmark/pocetak.json
//   node scripts/benchmark/pokreni.mjs logika baza        samo ti dijelovi (logika, baza, preglednik)
//   node scripts/benchmark/pokreni.mjs --prema <ime>      poređenje s docs/benchmark/<ime>.json
//   node scripts/benchmark/pokreni.mjs --upisi <ime>      snimi rezultat u docs/benchmark/<ime>.json
//
// Milisekunde zavise od računara: na svom prvo snimi `--upisi moj` pa poredi s `--prema moj`.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ALATI, REPO, mjeri } from './alat.mjs';
import { MJERE } from './mjere.mjs';

const DIJELOVI = ['logika', 'baza', 'preglednik'];
const arg = process.argv.slice(2);
const opcija = (ime) => { const i = arg.indexOf(ime); return i < 0 ? null : arg.splice(i, 2)[1] ?? ''; };
const upisi = opcija('--upisi'), prema = opcija('--prema') ?? 'pocetak';
const losi = arg.filter((a) => !DIJELOVI.includes(a));
if (losi.length || [upisi, prema].some((x) => x !== null && !/^[\w-]+$/.test(x))) {
  console.error(`Ne razumijem: ${losi.join(' ') || 'ime fajla'}. Dijelovi: ${DIJELOVI.join(', ')}; opcije: --prema <ime>, --upisi <ime>.`);
  process.exit(2);
}
const radi = arg.length ? DIJELOVI.filter((d) => arg.includes(d)) : DIJELOVI;
const fajl = (ime) => join(REPO, 'docs/benchmark', `${ime}.json`);

/** Isti mali proračun svaki put: pokazuje je li ovaj računar brži ili sporiji od onog na početku. */
function brzinaRacunara() {
  const t = [];
  for (let k = 0; k < 9; k++) t.push(mjeri(() => { let x = 1; for (let i = 0; i < 2e7; i++) x = Math.imul(x ^ i, 0x01000193); return x; })[0]);
  return Math.min(...t);
}

const pokreni = (kom, a, env = {}) => new Promise((ok) => {
  const p = spawn(kom, a, { cwd: REPO, env: { ...process.env, ...env }, stdio: ['ignore', 'ignore', 'inherit'] });
  p.on('error', () => ok(-1));
  p.on('close', ok);
});

const privremeno = mkdtempSync(join(tmpdir(), 'benchmark-'));
async function dijelom(ime) {
  const izlaz = join(privremeno, `${ime}.json`), t = performance.now();
  const kod = await pokreni(process.execPath, [join(REPO, 'scripts/benchmark', `${ime}.mjs`)], { IZLAZ: izlaz });
  if (kod === 3) return {}; // nema alata; dio je sam ispisao kako se instalira
  if (kod !== 0) throw new Error(`dio „${ime}“ nije uspio (kod ${kod})`);
  console.error(`  ${ime}: ${Math.round((performance.now() - t) / 1000)} s`);
  return JSON.parse(readFileSync(izlaz, 'utf8'));
}

const sada = { datum: new Date().toISOString().slice(0, 10), verzija: JSON.parse(readFileSync(join(REPO, 'package.json'), 'utf8')).version, racunar: brzinaRacunara(), mjere: {}, otisci: {}, detalji: {} };
try {
  const dodaj = ({ otisci, detalji, ...m }) => { Object.assign(sada.mjere, m); Object.assign(sada.otisci, otisci); Object.assign(sada.detalji, detalji); };
  // Logika i baza zauzimaju po jedno jezgro, pa idu zajedno; preglednik poslije njih, sam.
  (await Promise.all(['logika', 'baza'].filter((d) => radi.includes(d)).map(dijelom))).forEach(dodaj);
  if (radi.includes('preglednik')) {
    // Svoj build, kao gost: bez pristupa bazi i bez diranja dist/.
    const vite = join(REPO, 'node_modules/vite/bin/vite.js');
    const kod = await pokreni(process.execPath, [vite, 'build', '--logLevel', 'error', '--emptyOutDir', '--outDir', join(ALATI, 'dist')], { VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' });
    if (kod !== 0) throw new Error('build nije uspio');
    dodaj(await dijelom('preglednik'));
  }
} finally {
  rmSync(privremeno, { recursive: true, force: true });
}

// ---------- tabela ----------

const staro = existsSync(fajl(prema)) ? JSON.parse(readFileSync(fajl(prema), 'utf8')) : null;
const br = (x) => (x === undefined ? '–' : x === 0 ? '0' : x >= 100 ? Math.round(x).toLocaleString('de-DE') : x.toFixed(x >= 10 ? 1 : 2).replace('.', ','));
const puta = (a, b) => (a === undefined || b === undefined ? '' : a === b ? '1x' : b === 0 ? 'nestalo' : `${br(a / b)}x`);
/** „cuvaj“: do 1,6 puta (i bar 1 jedinica) je šum mjerenja, a ne kvar. */
const pokvareno = (p, s) => p !== undefined && s > p * 1.6 && s - p > 1;
const NASLOV = { sto: 'CILJ 100x', brze: 'BRŽE, ALI NE 100x', cuvaj: 'VEĆ DOBRO, NE POKVARITI' };
let stiglo = 0, mjereno = 0, kvar = false;

for (const vrsta of Object.keys(NASLOV)) {
  const redovi = MJERE.filter((m) => m.vrsta === vrsta && sada.mjere[m.id] !== undefined);
  if (!redovi.length) continue;
  console.log(`\n${NASLOV[vrsta].padEnd(52)}${'početak'.padStart(10)}${'sada'.padStart(10)}${'bolje'.padStart(10)}${'cilj'.padStart(10)}`);
  for (const m of redovi) {
    const p = staro?.mjere[m.id], s = sada.mjere[m.id];
    const cilj = vrsta === 'sto' ? p !== undefined && p / 100 : m.cilj;
    const ok = vrsta === 'cuvaj' ? !pokvareno(p, s) : cilj !== false && s <= cilj;
    if (vrsta === 'sto') { mjereno++; if (ok) stiglo++; }
    if (vrsta === 'cuvaj' && !ok) kvar = true;
    console.log(`${ok ? '✓' : vrsta === 'cuvaj' ? '✗' : '·'} ${`${m.naziv}, ${m.jed}`.padEnd(50)}${br(p).padStart(10)}${br(s).padStart(10)}${puta(p, s).padStart(10)}${(cilj === undefined || cilj === false ? '' : br(cilj)).padStart(10)}`);
  }
}
if (mjereno) console.log(`\nCilj 100x: ${stiglo} od ${mjereno}.`);
if (staro) {
  const odnos = sada.racunar / staro.racunar;
  if (odnos > 1.4 || odnos < 0.7) console.log(`Pažnja: ovaj računar je ${br(odnos > 1 ? odnos : 1 / odnos)} puta ${odnos > 1 ? 'sporiji' : 'brži'} nego pri snimanju „${prema}“, pa milisekunde nisu uporedive.`);
  for (const [k, v] of Object.entries(sada.otisci)) {
    if (staro.otisci[k] && staro.otisci[k] !== v) { kvar = true; console.log(`✗ ${k}: rezultat više nije isti (${staro.otisci[k]} → ${v}). Brži kod mora dati isto što i stari.`); }
  }
}
if (upisi) {
  const zaokruzi = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? +v.toPrecision(4) : v]));
  mkdirSync(join(REPO, 'docs/benchmark'), { recursive: true });
  writeFileSync(fajl(upisi), `${JSON.stringify({ ...sada, racunar: +sada.racunar.toFixed(1), mjere: zaokruzi(sada.mjere) }, null, 2)}\n`);
  console.log(`Snimljeno: docs/benchmark/${upisi}.json`);
}
process.exitCode = kvar ? 1 : 0;
