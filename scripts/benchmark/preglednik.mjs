// Benchmark u pregledniku (Chromium preko Playwrighta, kao gost, nad produkcijskim buildom):
//  - učitavanje na sporom telefonu: procesor 4 puta sporiji, 1,6 Mbps, 150 ms;
//  - koliko igra crta dok niko ništa ne radi (baterija i grijanje);
//  - koliko „Savjet“ u Block Escapeu zaledi ekran.
// Pozivi crtanja se broje, a WebGL se ne izvršava, pa rezultat ne zavisi od grafičke kartice.
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';
import { brotliCompressSync, constants } from 'node:zlib';
import { ALATI, predaj, ucitavac } from './alat.mjs';

let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)('playwright'));
} catch {
  console.error('  preglednik: preskočeno, nema Playwrighta (npm i -g playwright && playwright install chromium, pa NODE_PATH=$(npm root -g)).');
  process.exit(3);
}

// ---------- mali server: brotli i keš kao na produkciji ----------

const DIST = process.env.DIST ?? join(ALATI, 'dist'), kes = new Map();
if (!existsSync(join(DIST, 'index.html'))) throw new Error('nema builda: pokreni kroz scripts/benchmark/pokreni.mjs preglednik');
const TIP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = createServer((req, res) => {
  const put = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let f = join(DIST, put);
  if (!f.startsWith(DIST) || !existsSync(f) || statSync(f).isDirectory()) f = join(DIST, 'index.html');
  const ext = extname(f), sabij = !['.png', '.woff2'].includes(ext);
  if (!kes.has(f)) kes.set(f, sabij ? brotliCompressSync(readFileSync(f), { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }) : readFileSync(f));
  const b = kes.get(f);
  res.writeHead(200, { 'content-type': TIP[ext] ?? 'application/octet-stream', 'content-length': b.length, ...(sabij && { 'content-encoding': 'br' }), 'cache-control': put.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' });
  res.end(b);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const ADRESA = `http://localhost:${server.address().port}`;

const preglednik = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

function brojila(spremi) {
  localStorage.setItem('igrice.sound', 'off');
  for (const [k, v] of Object.entries(spremi)) localStorage.setItem(k, v);
  const B = (window.__b = { crtanja: 0, js: 0, zadaci: [] });
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => raf((t) => { const a = performance.now(); f(t); B.js += performance.now() - a; });
  const c2d = CanvasRenderingContext2D.prototype;
  for (const k of ['fill', 'stroke', 'fillRect', 'strokeRect', 'drawImage', 'fillText', 'strokeText']) {
    const o = c2d[k];
    c2d[k] = function (...a) { B.crtanja++; return o.apply(this, a); };
  }
  for (const G of [WebGLRenderingContext, WebGL2RenderingContext]) {
    for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) if (G.prototype[k]) G.prototype[k] = () => { B.crtanja++; };
  }
  new PerformanceObserver((l) => l.getEntries().forEach((e) => B.zadaci.push(e.duration))).observe({ type: 'longtask', buffered: true });
}

async function otvori(putanja, spremi = {}, spor = false) {
  const ctx = await preglednik.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  await p.addInitScript(brojila, spremi);
  const mreza = { bajtova: 0 };
  if (spor) {
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 0.75e6 / 8 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    cdp.on('Network.loadingFinished', (e) => { mreza.bajtova += e.encodedDataLength; });
  }
  await cdp.send('Performance.enable');
  const t0 = performance.now();
  await p.goto(ADRESA + putanja, { waitUntil: 'commit' });
  return { ctx, p, cdp, mreza, t0 };
}

/** Igra je nacrtana (ili početna ima policu) i nema više poruke o učitavanju. */
const spremna = () => {
  if (location.pathname === '/') return !!document.querySelector('.polica');
  const a = document.querySelector('.play-area');
  if (!a || !a.querySelector('button, canvas') || a.querySelector('[data-ucitava]')) return false;
  const l = a.querySelector('.ls-ucitava');
  return l ? l.classList.contains('gotovo') : !/^\s*Učitavam/.test(a.textContent);
};

const mjere = {}, detalji = {};

// ---------- učitavanje (jedno po jedno, da ne smetaju jedno drugom) ----------

async function ucitavanje(ime, putanja) {
  const { ctx, p, mreza, t0 } = await otvori(putanja, {}, true);
  await p.waitForFunction(spremna, null, { timeout: 40000, polling: 50 });
  const spremno = performance.now() - t0;
  await p.waitForTimeout(300); // da se upiše i prvo crtanje
  const r = await p.evaluate(() => ({ prvo: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null, zadaci: window.__b.zadaci }));
  mjere[`ucitavanje.${ime}`] = spremno;
  if (ime === 'pocetna') mjere['ucitavanje.prvikadar'] = r.prvo ?? spremno;
  detalji[`ucitavanje.${ime}`] = { kb: Math.round(mreza.bajtova / 1024), prvoCrtanje: r.prvo && Math.round(r.prvo), zaledjeno: Math.round(r.zadaci.reduce((a, d) => a + Math.max(0, d - 50), 0)) };
  await ctx.close();
}

// ---------- mirovanje ----------

const klik = (p, sel) => p.waitForSelector(sel, { timeout: 20000, state: 'attached' }).then(() => p.evaluate((s) => document.querySelector(s).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })), sel));

/** `koraci`: [ime mjere, kako se dođe do tog ekrana]. Mjeri 3 s u kojima niko ništa ne dira. */
async function mirovanje(putanja, koraci, spremi) {
  const { ctx, p, cdp } = await otvori(putanja, spremi);
  await p.waitForFunction(spremna, null, { timeout: 30000, polling: 100 });
  await p.waitForTimeout(2500); // uvod launchera
  const stanje = async () => {
    const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
    return { posao: m.TaskDuration * 1000, ...(await p.evaluate(() => ({ crtanja: window.__b.crtanja, js: window.__b.js, t: performance.now() }))) };
  };
  for (const [ime, dodji] of koraci) {
    await dodji(p);
    const a = await stanje();
    await p.waitForTimeout(3000);
    const z = await stanje(), s = (z.t - a.t) / 1000;
    detalji[ime] = { crtanjaPoS: Math.round((z.crtanja - a.crtanja) / s), jsPoS: +((z.js - a.js) / s).toFixed(1), posaoPoS: +((z.posao - a.posao) / s).toFixed(1) };
    if (process.env.SLIKE) await p.screenshot({ path: join(process.env.SLIKE, `${ime}.png`) });
  }
  await ctx.close();
}

const cekaj = (ms) => (p) => p.waitForTimeout(ms);
const spust = async (p) => {
  await klik(p, '[data-i="0"]');
  await p.waitForFunction(() => !document.querySelector('.ls-hud, .ls-nivo')?.hidden && document.querySelector('.ls-ucitava')?.classList.contains('gotovo'));
  await p.waitForTimeout(2500);
  await p.mouse.move(195, 450);
  await p.mouse.down();
  for (let i = 1; i <= 12; i++) await p.mouse.move(195, 450 + i * 25);
  await p.mouse.up();
  // Niko ne skreće, pa Pahuljko udari u prvu prepreku (ili stigne na cilj) i otvori se ploča.
  await p.waitForFunction(() => { const e = document.querySelector('.ls-panel'); return !!e && e.offsetParent !== null; }, null, { timeout: 40000, polling: 200 });
  await p.waitForTimeout(4000); // scena iza ploče još 2 s živi, pa 1 s usporava
};

// ---------- savjet u Block Escapeu na najtežoj poznatoj tabli ----------

/** Nivo k3-15 poslije 20 nasumičnih poteza (najsporiji savjet od 200 isprobanih tabli). */
const ZALUTALO = 'G42 D43 B74 I24 D45 F06 G44 C50 Ex633 J20 I22 F14 G34 C52 G60 J30 A11 A02 D35 J10'.split(' ').map((x) =>
  x[1] === 'x' ? { t: 'exit', block: x[0], from: [+x[2], +x[3]], door: +x[4] } : { t: 'move', block: x[0], to: [+x[1], +x[2]] });

async function savjet() {
  const { ucitaj, zatvori } = await ucitavac();
  const { LEVELS } = await ucitaj('games/block-escape/levels/index.ts'), { levelHash } = await ucitaj('games/block-escape/logic/level.ts');
  const { serializeRun } = await ucitaj('games/block-escape/logic/run.ts');
  const i = LEVELS.findIndex((l) => l.id === 'k3-15');
  const zapis = serializeRun({ levelId: 'k3-15', levelHash: levelHash(LEVELS[i]), moves: ZALUTALO, madeMoves: ZALUTALO.length, activeMs: 60000 });
  const napredak = { v: 1, levels: Object.fromEntries(LEVELS.slice(0, i).map((l) => [l.id, { stars: 3, points: 900 }])) };
  await zatvori();
  const { ctx, p } = await otvori('/block-escape', { 'block-escape.run.gost': zapis, 'block-escape.progress.gost': JSON.stringify(napredak) });
  await p.waitForFunction(spremna, null, { timeout: 30000, polling: 100 });
  await p.waitForTimeout(2500);
  if (!(await p.$('[data-act="hint"]'))) await klik(p, '[data-play]');
  await p.waitForSelector('[data-act="hint"]');
  await p.waitForTimeout(1000);
  await p.evaluate(() => { window.__b.zadaci.length = 0; });
  await klik(p, '[data-act="hint"]');
  await p.waitForSelector('.be-hint, #be-tip-t', { timeout: 20000, state: 'attached' });
  await p.waitForTimeout(500);
  mjere['blockescape.zaledi'] = await p.evaluate(() => Math.max(0, ...window.__b.zadaci)); // duže od 50 ms; inače 0
  if (process.env.SLIKE) await p.screenshot({ path: join(process.env.SLIKE, 'blockescape.zaledi.png') });
  await ctx.close();
}

try {
  const samo = process.env.SAMO?.split(',');
  const treba = (x) => !samo || samo.includes(x);
  if (treba('ucitavanje')) {
    for (const [ime, put] of [['pocetna', '/'], ['blockescape', '/block-escape'], ['cuvari', '/cuvari-carsije'], ['ludispust', '/ludi-spust'], ['salter', '/salter']]) await ucitavanje(ime, put);
  }
  if (treba('savjet')) await savjet();
  if (treba('mirovanje')) {
    const poslovi = [
      () => mirovanje('/cuvari-carsije', [
        ['mir.cuvari-priprema', async (p) => { await klik(p, '[data-igraj]'); await p.waitForSelector('[data-pusti]', { timeout: 40000 }); await p.waitForTimeout(4000); }],
        ['mir.cuvari-pauza', async (p) => { await klik(p, '[data-pusti]'); await p.waitForTimeout(1500); await klik(p, '[data-pauza]'); await p.waitForTimeout(2500); /* prva sekunda pauze se još crta */ }],
      ]),
      () => mirovanje('/ludi-spust', [['mir.ludispust-mapa', cekaj(500)], ['mir.ludispust-ploca', spust]]),
      () => mirovanje('/salter', [['mir.salter-list', cekaj(4000)]]),
      async () => {
        await mirovanje('/slozi', [['mir.blockblast', cekaj(500)]]);
        await mirovanje('/block-escape', [['mir.blockescape-mapa', cekaj(500)]]);
        await mirovanje('/soliter', [['mir.soliter', async (p) => { await klik(p, '[data-mode="soliter"]'); await p.waitForTimeout(2500); }]]);
        await mirovanje('/sudoku', [['mir.sudoku', async (p) => { await klik(p, '.su-glavno'); await p.waitForTimeout(1000); }]]);
      },
    ];
    // Broj crtanja ne zavisi od opterećenja, pa idu po tri zajedno.
    const radi = async () => { for (let f = poslovi.shift(); f; f = poslovi.shift()) await f(); };
    await Promise.all([radi(), radi(), radi()]);
    for (const [ime, d] of Object.entries(detalji)) if (ime.startsWith('mir.')) mjere[ime] = d.crtanjaPoS;
    mjere['mir.blockescape-mapa'] = detalji['mir.blockescape-mapa'].posaoPoS; // SVG i CSS: nema poziva crtanja
    mjere['mir.ludispust-mapa'] = detalji['mir.ludispust-mapa'].posaoPoS;
  }
} finally {
  await preglednik.close();
  server.close();
}
predaj({ ...mjere, detalji });
