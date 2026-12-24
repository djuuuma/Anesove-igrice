#!/usr/bin/env node
/**
 * Ludi spust: alat koji slaže 50 nivoa (pet svjetova po deset). Pokreće se ručno, igra ga ne uvozi:
 *
 *   node scripts/ludi-spust-nivoi.mjs          → svi svjetovi
 *   node scripts/ludi-spust-nivoi.mjs 2 4      → samo svjetovi 2 i 4
 *   node scripts/ludi-spust-nivoi.mjs --rute   → samo nove rute autopilota (poslije ručne dorade
 *                                                nivoa ili promjene fizike)
 *   node scripts/ludi-spust-nivoi.mjs --proba  → brzo slaganje bez autopilota i bez upisivanja
 *
 * Poslije slaganja alat snimi i rute (`levels/rute.ts`): kojim je smjerom autopilot vozio svaki
 * nivo do ★★★. Testovi nivoa samo ponove rutu, pa traju sekundama umjesto minutama.
 *
 * Svaki nivo ima svoj plan: niz obrazaca (`P` u `compose`) kojim redom idu, npr. „skok, polje s
 * magnetom, strmina s rampom na dnu, parkirana vozila, raskrsnica“. Sjeme bira samo sitnice (gdje je
 * prolaz, koja su vozila, krivine), a težina (uži prolazi, veće strmine, gušći red) raste od prvog do
 * pedesetog nivoa. Obrazac smije tražiti svoj komad staze (strmina, ravna raskrsnica); ostatak staze
 * popune blage krivine. Svaki nivo zatim prođe provjere iz `levels/provjere.ts` i autopilot: najlon
 * kesom bez pada, sa sva 3 zlatna i u granicama trajanja, slabim startom bez pada, i svakim drugim
 * sanjkalom bez pada; zatim „spori vozač“ (mijenja smjer samo 3–5 puta u sekundi) i vožnja bez pojačanja.
 * Ako ne prođe, pokuša se sljedeće sjeme. Rezultat su obični podaci u
 * `src/games/ludi-spust/levels/svijet<N>.ts` (kovanice kao pozivi `line`/`field`/`arc`/`zig` iz
 * `levels/kit.ts`); smiju se i ručno doraditi, a test ih provjerava.
 *
 * Logiku igre (TypeScript) uvozi direktno: Node skida tipove sam, a kuka ispod dodaje `.ts` na putanje.
 */
import { registerHooks } from 'node:module';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';

registerHooks({
  resolve(spec, ctx, next) {
    if ((spec.startsWith('./') || spec.startsWith('../')) && !/\.[a-z]+$/.test(spec)) {
      try {
        return next(spec + '.ts', ctx);
      } catch {
        // nije TypeScript fajl, pa ide obično razrješavanje
      }
    }
    return next(spec, ctx);
  },
});

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAME = path.join(ROOT, 'src/games/ludi-spust');
const gameUrl = (p) => pathToFileURL(path.join(GAME, p)).href;

/** Limuzine i ostala lična vozila (preko njih se može preskočiti s rampe). */
const AUTA = ['fico', 'golf', 'jugo', 'stojadin', 'mercedes', 'karavan', 'niva'];

/**
 * Svjetovi. `row` = prepreke u redu, `single` = u slalomu, `cars` = parkirana vozila, `low` = niske
 * prepreke iza rampe, `ulica` = šta vozi preko raskrsnice, `dopuna` = obrasci koji se umetnu između
 * onih iz plana dok nivo ne traje dovoljno dugo, `spoj` = koliko često kovanice vode od obrasca do obrasca.
 *
 * `nivoi`: [ime, plan, tema?]. Plan su obrasci redom, `ime:izbor:izbor+pojačanje` (posljednji je
 * završnica pred ciljem); tema mijenja
 * vrste prepreka samo za taj nivo.
 */
const WORLDS = [
  {
    n: 1, spoj: 0.1, key: 'mahala', konst: 'MAHALA', ime: 'Mahala',
    row: ['snjesko', 'sanduk', 'sanduk2'], single: ['snjesko', 'sanduk2'], cars: AUTA, low: ['sanduk'],
    ulica: ['auto', 'traktor'], dopuna: ['red', 'skok', 'vozila', 'ubrzivac', 'tunel', 'slalom', 'izbor'],
    nivoi: [
      ['Prvi snijeg', 'skok:prazan polje:magnet red strmina:mala ubrzivac vozila skok:prazan tunel red ubrzivac skok', { cars: ['fico', 'golf'], row: ['sanduk', 'snjesko'] }],
      ['Niz sokak', 'ubrzivac vozila strmina preskok:fico red+stit polje:magnet prelaz:traktor skok tunel slalom ubrzivac skok', { cars: ['fico', 'jugo', 'golf'] }],
      ['Komšijina avlija', 'letenje skok prelaz:auto strmina izbor slalom preskok:red polje:duplo red tunel skok', { cars: ['stojadin', 'golf', 'niva'], single: ['snjesko'] }],
      ['Kod pekare', 'raketa vozila grbe prelaz:auto preskok:kolona izbor+duplo slalom skok tunel strmina:ubrzivac', { cars: ['fico', 'karavan', 'kombi'] }],
      ['Strma mahala', 'strmina:velika skok strmina:rampa red+stit vozila strmina:slalom polje:magnet preskok:fico grbe', { cars: ['niva', 'jugo', 'stojadin'] }],
      ['Iza ćevabdžinice', 'tunel+duplo raskrsnica:auto:traktor skok:dupli izbor strmina:ubrzivac vozila letenje slalom kapije preskok:kombi', { cars: ['mercedes', 'kombi', 'golf'] }],
      ['Parkirani kombiji', 'vozila preskok:kombi cik polje:magnet strmina:rampa:kolona izbor+stit prelaz:auto raketa kapije skok', { cars: ['kombi', 'karavan', 'kombi'] }],
      ['Ispod munare', 'strmina:rampa:velika letenje kapije skok:dupli prelaz:traktor grbe vozila slalom+stit ubrzivac skok', { cars: ['stojadin', 'mercedes', 'fico'] }],
      ['Sokak s kapijama', 'kapije tunel+duplo raskrsnica:traktor:auto strmina:slalom preskok:red izbor polje:magnet kapije ubrzivac skok', { cars: ['jugo', 'fico', 'karavan'], row: ['sanduk2', 'snjesko'] }],
      ['Kraj mahale', 'raketa preskok:kolona raskrsnica:auto:auto letenje cik strmina:velika kapije+stit tunel skok:dupli strmina:rampa:autobus', { cars: ['traktor', 'golf', 'mercedes', 'niva'] }],
    ],
  },
  {
    n: 2, spoj: 0.15, key: 'carsija', konst: 'CARSIJA', ime: 'Čaršija',
    row: ['kiosk', 'sanduk', 'sanduk2', 'snjesko'], single: ['kiosk', 'snjesko'], cars: [...AUTA, 'kombi'], low: ['sanduk'],
    ulica: ['auto', 'tramvaj', 'autobus'], dopuna: ['kapije', 'skok', 'vozila', 'izbor', 'slalom', 'tunel', 'red'],
    nivoi: [
      ['Kameni sokak', 'skok kapije polje:duplo strmina slalom preskok:kombi izbor+stit ubrzivac tunel cik skok:dupli', { cars: ['mercedes', 'golf', 'kombi'] }],
      ['Kod česme', 'letenje red strmina:ubrzivac izbor skok prelaz:auto slalom polje:magnet preskok:red kapije grbe', { cars: ['jugo', 'karavan', 'stojadin'] }],
      ['Golubovi', 'polje:magnet skok:dupli kapije raskrsnica:auto:auto grbe slalom tunel+duplo izbor skok vozila strmina:rampa', { row: ['snjesko', 'sanduk'], single: ['snjesko'] }],
      ['Kiosci', 'kapije raketa slalom tunel strmina:slalom skok izbor+stit prelaz:autobus red ubrzivac kapije preskok:kolona', { row: ['kiosk'], single: ['kiosk'] }],
      ['Prvi tramvaj', 'skok prelaz:tramvaj polje:magnet strmina vozila prelaz:tramvaj preskok:kolona kapije+duplo slalom cik strmina:rampa', { cars: ['fico', 'golf', 'mercedes'] }],
      ['Kod kazandžija', 'izbor tunel+stit strmina:rampa:kolona kapije letenje prelaz:auto slalom skok:dupli red vozila grbe', { cars: ['karavan', 'kombi', 'jugo'], row: ['sanduk2', 'sanduk'] }],
      ['Pijaca', 'kapije polje:magnet preskok:kombi vozila strmina:slalom prelaz:autobus tunel skok izbor+duplo slalom cik raketa', { cars: ['kombi', 'niva', 'traktor'], row: ['kiosk', 'sanduk'] }],
      ['Stari han', 'strmina:velika skok:dupli kapije prelaz:traktor letenje cik grbe tunel+stit izbor red strmina:rampa', { cars: ['traktor', 'karavan', 'niva'], row: ['sanduk2', 'snjesko'] }],
      ['Tramvajska raskrsnica', 'raskrsnica:tramvaj:auto polje:duplo vozila slalom raketa raskrsnica:autobus:tramvaj kapije skok izbor cik strmina:rampa:autobus', { cars: ['autobus', 'golf', 'mercedes'] }],
      ['Čaršijska trka', 'raketa strmina:ubrzivac prelaz:tramvaj preskok:kolona kapije letenje slalom raskrsnica:auto:auto tunel+stit skok:dupli strmina:rampa:autobus', { cars: ['jugo', 'stojadin', 'fico', 'kombi'] }],
    ],
  },
  {
    n: 3, spoj: 0.05, key: 'most', konst: 'STARI_MOST', ime: 'Stari most',
    row: ['kamen', 'sanduk', 'snjesko'], single: ['kamen', 'snjesko', 'sanduk2'], cars: [...AUTA, 'kombi'], low: ['kamen', 'sanduk'],
    ulica: ['auto', 'autobus'], dopuna: ['skok', 'ubrzivac:dva', 'slalom', 'kapije', 'skok:dupli', 'izbor', 'tunel'],
    nivoi: [
      ['Uz rijeku', 'skok:brzi slalom strmina polje:magnet kapije skok:dupli izbor+stit ubrzivac:dva preskok:red tunel slalom strmina:rampa', {}],
      ['Kameni luk', 'strmina:rampa kapije letenje skok:brzi slalom grbe prelaz:auto izbor+duplo skok red preskok:kolona strmina:ubrzivac', { row: ['kamen'], single: ['kamen'] }],
      ['Led na rijeci', 'slalom raketa tunel strmina:slalom skok:dupli kapije+stit polje:magnet preskok:kombi ubrzivac:dva izbor red strmina:rampa', { row: ['snjesko', 'kamen'] }],
      ['Skok s mosta', 'skok:brzi strmina:rampa:kolona red letenje skok:dupli kapije ubrzivac preskok:kolona izbor+duplo slalom strmina:rampa:velika', {}],
      ['Kamene kuće', 'kapije vozila strmina:velika izbor+stit prelaz:autobus preskok:kombi polje:magnet slalom cik grbe tunel skok:brzi', { cars: ['mercedes', 'karavan', 'autobus'], row: ['kamen', 'sanduk2'] }],
      ['Strelice', 'ubrzivac:dva raketa slalom strmina:ubrzivac skok:brzi kapije ubrzivac:dva tunel+duplo izbor grbe skok:brzi strmina:rampa', {}],
      ['Dugi skok', 'strmina:rampa:velika polje:magnet slalom strmina:rampa:autobus kapije letenje izbor+stit skok:brzi red strmina:rampa:kolona', {}],
      ['Ljubičasti zalazak', 'letenje strmina kapije skok:dupli polje:duplo slalom prelaz:auto tunel+magnet grbe preskok:red izbor strmina:ubrzivac', { row: ['snjesko', 'sanduk'] }],
      ['Skakači', 'skok:dupli grbe skok:brzi kapije strmina:rampa+stit skok:dupli raketa preskok:kolona slalom skok:dupli strmina:rampa:kolona', {}],
      ['Preko mosta', 'raketa strmina:slalom preskok:kombi raskrsnica:auto:autobus letenje strmina:velika kapije skok:dupli izbor+duplo tunel slalom strmina:rampa:autobus', { cars: ['autobus', 'mercedes', 'kombi'] }],
    ],
  },
  {
    n: 4, spoj: 0.1, key: 'planina', konst: 'PLANINA', ime: 'Planina',
    row: ['jelka', 'kamen', 'snjesko'], single: ['jelka', 'snjesko'], cars: ['niva', 'kombi', 'traktor', 'karavan'], low: ['kamen', 'sanduk'],
    ulica: ['skijas', 'ralica'], dopuna: ['slalom', 'skok', 'kapije', 'usko', 'ubrzivac:dva', 'izbor', 'red'],
    nivoi: [
      ['Prvi četinari', 'slalom strmina skok polje:magnet kapije prelaz:skijas izbor+stit ubrzivac:dva tunel grbe preskok:red slalom strmina:rampa', { row: ['jelka'] }],
      ['Vikendice', 'vozila strmina:ubrzivac kapije letenje prelaz:ralica skok:dupli korito slalom izbor+duplo strmina:slalom tunel red preskok:kombi', { cars: ['niva', 'kombi', 'karavan'] }],
      ['Ispod žičare', 'raketa slalom strmina:velika skok:brzi raskrsnica:skijas:skijas tunel+stit korito kapije grbe izbor ubrzivac:dva strmina:rampa', {}],
      ['Uska staza', 'usko skok polje:magnet strmina:slalom usko izbor+stit korito prelaz:skijas usko kapije ubrzivac tunel strmina:rampa:kolona', { row: ['jelka'], cars: ['niva', 'traktor'] }],
      ['Skijaši', 'prelaz:skijas strmina:velika raskrsnica:skijas:skijas skok:brzi letenje slalom raskrsnica:skijas:ralica tunel+duplo usko kapije strmina:rampa', { single: ['snjesko'] }],
      ['Korito u šumi', 'korito strmina skok:dupli usko+stit korito letenje kapije strmina:rampa:kolona slalom izbor raketa grbe', {}],
      ['Planinarski dom', 'polje:magnet strmina:velika usko preskok:kombi prelaz:ralica korito skok:brzi izbor+duplo cik slalom kapije strmina:rampa:velika', { cars: ['niva', 'kombi', 'traktor'] }],
      ['Kroz jelke', 'slalom usko strmina:slalom letenje kapije korito tunel+magnet skok:dupli usko grbe izbor+stit slalom strmina:rampa', { row: ['jelka'], single: ['jelka'] }],
      ['Večernja mećava', 'raketa strmina:velika raskrsnica:ralica:skijas usko skok:dupli korito polje:duplo strmina:slalom kapije preskok:kolona slalom strmina:rampa', { single: ['snjesko', 'jelka'] }],
      ['Vrh', 'strmina:rampa:velika usko+stit korito grbe letenje raskrsnica:skijas:skijas slalom raketa strmina:velika kapije skok:brzi strmina:rampa:autobus', { cars: ['niva', 'traktor', 'autobus'] }],
    ],
  },
  {
    n: 5, spoj: 0.3, key: 'bob', konst: 'BOB_STAZA', ime: 'Bob-staza',
    row: ['bala', 'sanduk', 'sanduk2'], single: ['bala', 'jelka', 'snjesko'], cars: ['niva', 'traktor', 'kombi'], low: ['bala', 'sanduk'],
    ulica: ['skijas', 'ralica'], dopuna: ['slalom', 'skok', 'usko', 'kapije', 'ubrzivac:dva', 'izbor', 'red'],
    nivoi: [
      ['Stara staza', 'strmina skok korito polje:magnet slalom kapije izbor+stit korito ubrzivac:dva grbe usko skok:dupli strmina:rampa', { row: ['bala'] }],
      ['Grafiti', 'korito strmina:ubrzivac slalom letenje kapije korito tunel+duplo usko skok:brzi izbor strmina:rampa:kolona', {}],
      ['Prva krivina', 'raketa strmina:velika korito usko+stit skok:dupli strmina:slalom prelaz:skijas korito kapije slalom strmina:rampa', { single: ['bala', 'snjesko'] }],
      ['Noćna vožnja', 'polje:magnet korito strmina:velika kapije skok:brzi izbor+duplo korito usko grbe preskok:red slalom strmina:rampa', {}],
      ['Lampioni', 'letenje strmina:slalom korito tunel+magnet skok:dupli kapije prelaz:ralica korito usko ubrzivac:dva strmina:rampa:velika', { row: ['sanduk2', 'bala'] }],
      ['Betonsko korito', 'korito strmina:velika usko korito raketa slalom kapije+stit korito skok:dupli izbor strmina:rampa', { row: ['sanduk2', 'sanduk'] }],
      ['Šuma i beton', 'slalom strmina:rampa korito letenje usko strmina:velika korito kapije+duplo raskrsnica:skijas:ralica korito skok:brzi grbe', { single: ['jelka', 'bala'] }],
      ['Pod zvijezdama', 'strmina:velika polje:magnet korito skok:dupli usko korito raketa kapije slalom korito tunel strmina:rampa:autobus', {}],
      ['Dugo korito', 'korito strmina:rampa:velika usko+stit korito letenje slalom kapije korito skok:brzi izbor strmina:velika', { row: ['bala', 'sanduk2'] }],
      ['Ludi spust', 'raketa strmina:velika korito usko letenje raskrsnica:ralica:skijas korito strmina:rampa:velika kapije+duplo korito slalom strmina:rampa:autobus', {}],
    ],
  },
];

const START = 8;
/** Uobičajena brzina za razmake između obrazaca (m/s); stvarnu brzinu i trajanje mjeri fizika. */
const V_EST = 27;
/** Najviše pojačanja u nivou. */
const MAX_POWERS = 3;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const r2 = (v) => Math.round(v * 100) / 100;
const r1 = (v) => Math.round(v * 10) / 10;
const half = (v) => Math.round(v * 2) / 2;
const even = (v) => 2 * Math.round(v / 2);
/** Koliko metara se pređe za `sec` sekundi pri uobičajenoj brzini. */
const put = (sec) => Math.round(sec * V_EST);

/** Željeno trajanje nivoa `i` (0–9) svijeta `n` (s). */
const targetTime = (n, i) => 37.5 + 28 * (((n - 1) * 10 + i) / 49);

// ---------------------------------------------------------------- slaganje jednog nivoa

/**
 * Složi nivo `i` (0–9) svijeta `W` iz sjemena, s `extra` obrazaca dopune. `M` su moduli igre. Vraća RawLevel, kovanice kao kod
 * (`chestCode`) za ispis i spisak obrazaca (`used`).
 */
function compose(W, i, seed, extra, M) {
  const { XMAX, RAMP_LEN, RAMP_HW, CILIM_H, RIDER_MID } = M.C;
  const RW = M.RIDER_HW;
  const r = rng(seed);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const [name, plan, tema] = W.nivoi[i];
  const V = { ...W, ...tema };
  const D = ((W.n - 1) * 10 + i) / 49;
  /** Prvi nivoi igre: veći razmaci i širi prolazi (1 → 0 od prvog do petog nivoa). */
  const easy = W.n === 1 ? Math.max(0, 1 - i / 4) : 0;
  const lim = XMAX;

  const out = { obstacles: [], ramps: [], boosts: [], pipes: [], movers: [], powers: [] };
  /** Komadi staze koje obrasci traže: { from, pieces } (strmina, ravna ulica, raketni pravac). */
  const zones = [];
  const size = (t) => M.OBSTACLE_SIZE[t];
  /** Brzina i vrijeme uz stazu; stvarne vrijednosti stignu kad je staza složena. */
  let vAt = () => V_EST, tAt = (s) => s / V_EST;

  // ---------- kovanice (kod za ispis i tačke) ----------
  const L_ = (s0, s1, x0, x1, step = D < 0.35 ? 4 : 5, y) => ({
    code: `...line(${s0}, ${s1}, ${r2(x0)}, ${r2(x1)}${step !== 4 || y !== undefined ? `, ${step}` : ''}${y !== undefined ? `, ${y}` : ''})`,
    pts: M.line(s0, s1, r2(x0), r2(x1), step, y),
  });
  const P_ = (s, x, y) => {
    const p = { s: r1(s), x: r2(x), ...(y !== undefined ? { y: r2(y) } : {}) };
    return { code: `{ s: ${p.s}, x: ${p.x}${y !== undefined ? `, y: ${p.y}` : ''} }`, pts: [p] };
  };
  const F_ = (s0, s1, step = 6) => ({ code: `...field(${s0}, ${s1}${step !== 6 ? `, ${step}` : ''})`, pts: M.field(s0, s1, step) });
  /** Luk kovanica po stvarnoj putanji skoka s rampe na `s`. */
  const A_ = (s, x) => {
    const v = Math.round(vAt(s + RAMP_LEN)), n = Math.min(8, Math.floor(M.jumpLength(v) / (v * 0.13)));
    return { code: `...arc(${s}, ${x}, ${n}, ${v})`, pts: M.arc(s, x, n, v) };
  };
  /** Zlatna u luku skoka, blizu najviše tačke. */
  const inArc = (s, x) => {
    const v = Math.round(vAt(s + RAMP_LEN)), d = v * 0.39;
    return { s: r1(s + RAMP_LEN + d), x, y: r2(Math.min(5.9, M.jumpHeight(v, d) + RIDER_MID)) };
  };

  // ---------- prepreke ----------
  const put1 = (type, s, x) => out.obstacles.push({ type, s: half(s), x: r2(clamp(x, -lim, lim)) });
  /** Prepreke vrste `t` u redu na `s` koje zatvaraju dio [a, b] prostora sredine Pahuljka. */
  const fill = (s, a, b, t) => {
    const { hw } = size(t), e = hw + RW, sp = 2 * hw + 0.5;
    if (b - a < 0.05) return;
    const list = [];
    if (b >= lim - 1e-9) {
      // od unutrašnje ivice prema desnom nasipu
      for (let x = a + e; ; x += sp) {
        list.push(Math.min(x, lim));
        if (x + e >= lim) break;
      }
    } else {
      for (let x = b - e; ; x -= sp) {
        list.push(Math.max(x, a <= -lim + 1e-9 ? -lim : a + e));
        if (x - e <= a) break;
      }
    }
    // krajnja prepreka se pomjeri na ivicu; ako bi se skoro poklopila sa susjednom, izostavi je
    list.filter((x, k) => !k || Math.abs(x - list[k - 1]) > 1.3 * hw).forEach((x) => put1(t, s, x));
  };
  /** Red s prolazom širine `g` (prostor sredine) oko `c`; prolaz se priljubi uz nasip ako bi s druge strane ostalo premalo. */
  const gapRow = (s, c, g, t) => {
    let ga = c - g / 2, gb = c + g / 2;
    if (ga + lim < 1.4) [ga, gb] = [-lim, -lim + g];
    if (lim - gb < 1.4) [ga, gb] = [lim - g, lim];
    fill(s, -lim, ga, t);
    fill(s, gb, lim, t);
    return (ga + gb) / 2;
  };
  /** `n` različitih vozila (dok ih ima). */
  const cars = (n, from = V.cars) => {
    const pool = [...from];
    return Array.from({ length: n }, () => {
      if (!pool.length) pool.push(...from);
      return pool.splice(Math.floor(r() * pool.length), 1)[0];
    });
  };
  /** Vozila koja se mogu preskočiti s rampe pri svakoj brzini (bez autobusa i traktora). */
  const jumpable = () => {
    const a = V.cars.filter((t) => size(t).h < 2);
    return a.length ? a : AUTA;
  };
  /** Kolona vozila jedno iza drugog od `s0`; vraća kraj kolone. */
  const queue = (s0, x, types, gap = 0.9) => {
    let sk = s0;
    for (const t of types) {
      put1(t, sk + size(t).hd, x);
      sk += 2 * size(t).hd + gap;
    }
    return sk - gap;
  };

  /**
   * Obrasci. Svaki dodaje prepreke od `s` nadalje i vraća: `s0`/`entry` = gdje mora biti Pahuljko na
   * ulazu, `end`/`exit` = kraj i izlaz, `chest()` = kovanice, `gold()` = mjesta za zlatnu s rizikom,
   * `pow` = mjesto za pojačanje. `o` su izbori iz plana (`strmina:rampa:velika` → ['rampa', 'velika']).
   * `null` = ovdje ne može.
   */
  const P = {
    /** Jedan red prepreka s prolazom; svaki treći ima uzak prolaz (tu ide zlatna). */
    red(s) {
      const t = pick(V.row);
      const narrow = easy < 0.6 && r() < 0.33;
      const g = narrow ? 1.0 + r() * 0.35 : lerp(2.7, 1.4, D) + r() * 0.5 + easy * 0.6;
      if (!narrow && D < 0.5 && r() < 0.5) {
        // dva prolaza: lijevo i desno od prepreka u sredini
        const m = (r() - 0.5) * 1.6, bw = 1.6 + r() * 0.8;
        fill(s, m - bw / 2, m + bw / 2, t);
        const side = r() < 0.5 ? -1 : 1, c = side < 0 ? (-lim + m - bw / 2) / 2 : (m + bw / 2 + lim) / 2;
        return {
          s0: s - 12, end: s + 3, entry: c, exit: c, chest: () => [L_(s - 12, s + 4, c, c)], pow: { s, x: c },
          gold: () => [{ s: half(s), x: r2(side < 0 ? m - bw / 2 - 0.15 : m + bw / 2 + 0.15), risk: 0.8 }],
        };
      }
      const c = gapRow(s, -lim + g / 2 + r() * (2 * lim - g), g, t);
      return {
        s0: s - 12, end: s + size(t).hd + 2, entry: c, exit: c, chest: () => [L_(s - 12, s + 4, c, c)], pow: { s, x: c },
        gold: () => (narrow ? [{ s: half(s), x: r2(c), risk: 2.6 - g }] : [{ s: half(s), x: r2(c), risk: 0.5 }]),
      };
    },
    /** Tri reda jedan za drugim, prolazi se pomjeraju. */
    kapije(s) {
      const n = D > 0.45 ? 4 : 3, ds = put(lerp(1.2, 0.95, D) + easy * 0.2);
      const g = lerp(2.7, 1.55, D) + r() * 0.3, pts = [];
      let c = (r() - 0.5) * 3, dir = r() < 0.5 ? -1 : 1;
      for (let k = 0; k < n; k++) {
        const cc = gapRow(s + k * ds, c, g, pick(V.row));
        pts.push([s + k * ds, cc]);
        if (Math.abs(cc + dir * 2) > lim - g / 2) dir = -dir;
        c = clamp(cc + dir * (1.5 + r() * 1.1), -lim + g / 2, lim - g / 2);
        if (r() < 0.3) dir = -dir;
      }
      const m = pts[1], tight = pick([-1, 1]);
      return {
        s0: s - 10, end: s + (n - 1) * ds + 3, entry: pts[0][1], exit: pts[n - 1][1],
        chest: () => pts.flatMap(([a, x], k) => [L_(a - 4, a + 4, x, x), ...(k < n - 1 && D < 0.3 ? [L_(a + 9, pts[k + 1][0] - 8, x, pts[k + 1][1], 5)] : [])]),
        pow: { s: pts[1][0], x: pts[1][1] },
        gold: () => [{ s: half(m[0]), x: r2(clamp(m[1] + tight * (g / 2 - 0.25), -lim + 0.2, lim - 0.2)), risk: 1.1 }],
      };
    },
    slalom(s) {
      const n = 3 + Math.floor(r() * 2) + (D > 0.5 ? 1 : 0);
      const ds = put(lerp(1.0, 0.62, D) + easy * 0.2 + r() * 0.12);
      const e = lerp(1.1, -0.2, D) + r() * 0.4;
      let side = r() < 0.5 ? -1 : 1;
      const pts = [];
      for (let k = 0; k < n; k++) {
        const sk = s + k * ds, t = pick(V.single);
        if (side > 0) fill(sk, e, lim, t);
        else fill(sk, -lim, -e, t);
        pts.push([sk, side > 0 ? (-lim + e) / 2 : (lim - e) / 2]);
        side = -side;
      }
      const last = pts[pts.length - 1];
      return {
        s0: s - 8, end: last[0] + 3, entry: pts[0][1], exit: last[1],
        chest: () => pts.flatMap(([sk, x], k) => (k < n - 1 && D < 0.3 ? [L_(sk, sk + Math.round(ds * 0.6), x, lerp(x, pts[k + 1][1], 0.6))] : [L_(sk - 3, sk + 3, x, x, 3)])),
        pow: { s: pts[1][0], x: Math.sign(pts[1][1]) * Math.max(0.2, 0.9 - e) },
        // tik uz vrh prepreke drugog reda
        gold: () => (e > 0.3 ? [{ s: pts[1][0], x: r2(Math.sign(pts[1][1]) * (e - 0.45)), risk: 0.9 }] : [{ s: pts[1][0], x: r2(pts[1][1]), risk: 0.6 }]),
      };
    },
    /** Slalom između vozila koja stoje malo popreko puta. */
    cik(s) {
      const n = 4, ds = put(lerp(1.15, 0.8, D)), list = cars(n), pts = [];
      let side = r() < 0.5 ? -1 : 1;
      list.forEach((t, k) => {
        const x = side * (lerp(1.9, 1.35, D) + (size(t).hw - 0.9));
        put1(t, s + k * ds, x);
        pts.push([s + k * ds, side * (Math.abs(x) - size(t).hw - 0.35) - side * lerp(1.5, 1.1, D), side * (Math.abs(x) - size(t).hw - RW - 0.2)]);
        side = -side;
      });
      return {
        s0: s - 10, end: s + (n - 1) * ds + 5, entry: pts[0][1], exit: pts[n - 1][1],
        chest: () => pts.flatMap(([a, x], k) => [L_(a - 4, a + 4, x, x), ...(k < n - 1 && D < 0.4 ? [L_(a + 9, pts[k + 1][0] - 9, x, pts[k + 1][1], 5)] : [])]),
        pow: { s: pts[1][0], x: pts[1][1] },
        gold: () => [{ s: half(pts[2][0]), x: r2(pts[2][2]), risk: 1 }],
      };
    },
    /** Ulica s parkiranim vozilima na obje strane. */
    vozila(s) {
      const n = easy > 0.6 ? 2 : 3, inner = lerp(2.4, 1.75, D);
      let end = s;
      const mids = [];
      for (const side of [-1, 1]) {
        let sk = s + (side > 0 ? 2 + r() * 5 : 0);
        for (const t of cars(n + (r() < 0.5 ? 1 : 0))) {
          put1(t, sk + size(t).hd, side * (inner + size(t).hw + r() * 0.15));
          mids.push([sk + size(t).hd, side]);
          sk += 2 * size(t).hd + 2.5 + r() * 4;
        }
        end = Math.max(end, sk);
      }
      end = Math.round(end);
      const w = inner - RW - 0.5, a = r() < 0.5 ? -w : w, mid = Math.round((s + end) / 2), g = mids[1 + Math.floor(r() * (mids.length - 1))];
      return {
        s0: s - 6, end: end + 2, entry: a * 0.6, exit: a * 0.4,
        chest: () => [L_(s - 6, mid, a * 0.6, -a), L_(mid + 4, end, -a, a * 0.4)], pow: { s: mid, x: a },
        gold: () => [{ s: half(g[0]), x: r2(g[1] * (inner - RW)), risk: 0.7 }],
      };
    },
    /** Rampa; `prazan` = ništa iza nje, `brzi` = ubrzivač ispred (dug skok), `dupli` = druga rampa na doskoku. */
    skok(s, o) {
      const brzi = o.includes('brzi'), dupli = o.includes('dupli');
      if (brzi) s += 28;
      const x = r2((r() - 0.5) * 2 * 2.4), end = s + RAMP_LEN;
      if (brzi) out.boosts.push({ s: s - 26, x });
      out.ramps.push({ s, x });
      let tail = end + (brzi ? 56 : 46);
      const ramps = [[s, x]];
      if (dupli) {
        const s2 = end + 50, x2 = r2(clamp(x + (r() - 0.5) * 2, -2.5, 2.5));
        out.ramps.push({ s: s2, x: x2 });
        ramps.push([s2, x2]);
        tail = s2 + RAMP_LEN + 46;
      }
      if (!o.includes('prazan')) {
        const t = pick(V.low), d1 = 6 + Math.round(r() * 3);
        if (D < 0.3) {
          // prepreke iza rampe ostave prolaz daleko od rampe: skok nije obavezan
          const g = 2.2 + easy * 0.6, c = x > 0 ? -lim + g / 2 : lim - g / 2;
          gapRow(end + d1, c, g, t);
        } else {
          fill(end + d1, -lim, lim, t);
          if (W.n >= 3 && r() < 0.6) fill(end + d1 + 6, -lim, lim, pick(V.low));
        }
      }
      const g = ramps[ramps.length - 1];
      return {
        s0: s - (brzi ? 36 : 16), end: tail, entry: x, exit: g[1], ramp: true,
        chest: () => [L_(s - (brzi ? 20 : 16), s - 4, x, x), A_(s, x), ...(dupli ? [A_(...ramps[1])] : [])],
        gold: () => [{ ...inArc(...g), risk: 1.4 }],
      };
    },
    /** Rampa preko vozila: `fico`, `kombi`, `red` (tri jedno do drugog) ili `kolona` (jedno iza drugog). Sa strane se prođe. */
    preskok(s, o) {
      const what = o[0] ?? 'kolona', dir = r() < 0.5 ? -1 : 1, x = r2(dir * (0.9 + r() * 0.5)), end = s + RAMP_LEN;
      out.ramps.push({ s, x });
      let last;
      if (what === 'red') {
        // do nasipa s jedne strane stoje tri vozila, s druge ostane širok prolaz
        const list = cars(3, jumpable()), hd = Math.max(...list.map((t) => size(t).hd));
        let xk = dir * (lim - 0.2);
        for (const t of list) {
          xk -= dir * size(t).hw;
          put1(t, end + 3 + hd, xk);
          xk -= dir * (size(t).hw + 0.15);
        }
        last = end + 3 + 2 * hd;
      } else last = queue(end + (what === 'kombi' ? 3.5 : 2.5), x, what === 'fico' ? ['fico'] : what === 'kombi' ? ['kombi'] : cars(D < 0.12 ? 2 : 3, jumpable()));
      const free = -dir * 3;
      return {
        s0: s - 16, end: Math.max(end + 46, last + 26), entry: x, exit: x, ramp: true,
        chest: () => [L_(s - 16, s - 4, x, x), A_(s, x), L_(Math.round(end + 2), Math.round(end + 18), free, free, 8)],
        gold: () => [{ ...inArc(s, x), risk: 1.6 }],
      };
    },
    /** Strelice; `dva` = drugi ubrzivač na drugoj strani. */
    ubrzivac(s, o) {
      const x = r2((r() - 0.5) * 5.2), two = o.includes('dva'), x2 = r2(clamp(-x + (r() - 0.5), -2.6, 2.6)), s2 = s + 34;
      out.boosts.push({ s, x });
      if (two) out.boosts.push({ s: s2, x: x2 });
      const e = two ? s2 : s, xe = two ? x2 : x;
      return {
        s0: s - 10, end: e + 24, entry: x, exit: xe, pow: { s: e + 14, x: xe }, fast: true,
        chest: () => [L_(s - 10, s - 2, x, x), ...(two ? [L_(s + 6, s2 - 4, x, x2)] : []), L_(e + 6, e + 22, xe, clamp(xe + 1.2, -3, 3))], gold: () => [],
      };
    },
    /** Raketa na dugom pravcu, sa snješkima uz ivice (da se brzina vidi). */
    raketa(s) {
      const x = r2((r() - 0.5) * 4), from = even(s), len = 116;
      out.powers.push({ type: 'raketa', s: from + 4, x });
      zones.push({ from, pieces: [[len, 0, r2(lerp(0.2, 0.26, D))]] });
      const t = V.single.includes('snjesko') ? 'snjesko' : V.single[0];
      for (let k = 0; k < 5; k++) for (const side of [-1, 1]) put1(t, from + 34 + k * 16, side * lim);
      const w = 1.5 + r();
      return {
        s0: from - 6, end: from + len - 4, entry: x, exit: 0, fast: true, power: true,
        chest: () => [L_(from + 10, from + 50, x, w, 5), L_(from + 56, from + 104, w, -w, 6)],
        gold: () => [{ s: from + 82, x: r2((r() < 0.5 ? -1 : 1) * (lim - 1.1)), risk: 1 }],
      };
    },
    /** Red pokretnih prepreka na ulici: ravniji komad staze i vozilo (ili skijaš) koje prelazi. */
    prelaz(s, o) {
      const type = o[0] ?? V.ulica[0];
      return P.raskrsnica(s, [type, null]);
    },
    raskrsnica(s, o) {
      const types = o.length ? o.filter(Boolean) : [pick(V.ulica), pick(V.ulica)];
      if (s < START + 44) return null;
      const from = even(s), gap = 36, len = 32 + gap * (types.length - 1);
      zones.push({ from, pieces: [[len, 0, 0.12]] });
      let dir = r() < 0.5 ? -1 : 1;
      types.forEach((type, k) => {
        const [reach, period] = {
          auto: [40, 6.5 + r() * 2], tramvaj: [48, 10 + r() * 2.5], autobus: [48, 10 + r() * 2.5], traktor: [36, 10 + r() * 2],
          ralica: [44, 9.5 + r() * 2], skijas: [13, 5.5 + r() * 2],
        }[type];
        const d = dir, hw = M.MOVER_SIZE[type].hw, just = r() < 0.65;
        const p = r1(period);
        const m = { type, s: from + 16 + k * gap, from: -d * reach, to: d * reach, period: p, offset: 0 };
        // brz igrač ga vidi izbliza: ili je upravo prošao ili tek nailazi
        const at0 = just ? d * (hw + 3 + r() * 3) : -d * (hw + 6 + r() * 5);
        m.time = () => {
          const f = (at0 - m.from) / (m.to - m.from), u = f * p - tAt(m.s) * 1.015;
          m.offset = r1(u - Math.floor(u / p) * p);
          delete m.time;
        };
        out.movers.push(m);
        dir = -dir;
      });
      const a = r2((r() - 0.5) * 4), b = r2((r() - 0.5) * 4), e = from + len;
      return {
        s0: from, end: e, entry: a, exit: b,
        chest: () => [L_(from - 2, from + 10, a, a), ...(types.length > 1 ? [L_(from + 24, from + gap + 8, a, b)] : []), L_(e - 10, e + 2, b, b)], gold: () => [],
      };
    },
    /** Polje kovanica preko cijele staze i pojačanje ispred (`magnet` ili `duplo`). */
    polje(s, o) {
      const type = o[0] ?? 'magnet', x = r2((r() < 0.5 ? -1 : 1) * lerp(0.8, 2.4, D) * (0.6 + r() * 0.6));
      out.powers.push({ type, s, x });
      const a = s + 16, len = 60 + 6 * Math.round(r() * 3);
      if (D > 0.12) {
        // rijetke prepreke u polju, uvijek između kolona kovanica
        for (let k = 0; k < (D > 0.5 ? 4 : 3); k++) put1(pick(V.single), a + 15 + k * 18, (k % 2 ? 1 : -1) * (1.5 + r() * 0.4) * (r() < 0.5 ? 1 : -1));
      }
      const gs = (r() < 0.5 ? -1 : 1);
      return {
        s0: s - 8, end: a + len, entry: x, exit: 0, power: true,
        chest: () => [L_(s - 12, s - 4, x, x), F_(a, a + len)],
        gold: () => [{ s: a + 6 * Math.round(len / 12) + 3, x: r2(gs * 3.7), risk: 0.9 }],
      };
    },
    /** Leteći ćilim iznad polja prepreka, kovanice u zraku. Ko ga ne uzme, prolazi između prepreka. */
    letenje(s) {
      const x = r2((r() - 0.5) * 3.4);
      out.powers.push({ type: 'cilim', s, x });
      const n = D < 0.1 ? 3 : 4, ds = put(lerp(0.85, 0.72, D)), g = lerp(2.8, 1.6, D);
      let c = x;
      for (let k = 0; k < n; k++) {
        const sk = s + 34 + k * ds;
        // svaki drugi red su vozila: izgleda strašno, a s ćilimom se samo preleti
        if (k % 2 && V.cars.length) {
          const [t, t2] = cars(2), side = r() < 0.5 ? -1 : 1;
          put1(t, sk, side * (lim - 0.6 - size(t).hw * 0.5));
          put1(t2, sk + 1, side * (lim - 0.6 - size(t).hw * 1.5 - 0.4 - size(t2).hw));
          c = -side * 2.4;
        } else c = gapRow(sk, clamp(c + (r() - 0.5) * 3, -lim + g / 2, lim - g / 2), g, pick(V.row));
      }
      const y = r1(CILIM_H + RIDER_MID), w = 1.4 + r() * 1.2, d = r() < 0.5 ? -1 : 1;
      return {
        s0: s - 10, end: s + 122, entry: x, exit: 0, power: true,
        chest: () => [L_(s - 12, s - 4, x, x), L_(s + 16, s + 41, x, d * w, 5, y), L_(s + 46, s + 66, d * w, -d * w, 5, y), L_(s + 71, s + 91, -d * w, 0, 5, y)],
        gold: () => [{ s: s + 70, x: r2(-d * (w + 1)), y, risk: 1.3 }],
      };
    },
    /** Vozila ili kiosk na sredini: šira strana je sigurna, uža ima više kovanica. */
    izbor(s) {
      const side = r() < 0.5 ? -1 : 1, two = r() < 0.6, pool = V.cars.length ? V.cars : V.row;
      const list = cars(two ? 2 : 1, pool), hw = Math.max(...list.map((t) => size(t).hw)), m = side * lerp(0.45, 0.2, D);
      const last = queue(s, m, list, 2);
      const t = pick(V.row), e = size(t).hw + RW, a = Math.abs(m) + hw + RW;
      // uža strana: sanduci uz nasip suze prolaz
      const g = lerp(1.7, 1.2, D) + easy * 0.4, wall = a + g + e;
      const len = Math.max(18, Math.round(last - s)), risky = side * (a + g / 2);
      if (wall < lim + size(t).hw) for (let k = 0; k <= 2; k++) put1(t, s + (len * k) / 2, side * Math.min(lim, wall));
      const safe = -side * (lim - (lim - hw - RW + Math.abs(m)) / 2);
      return {
        s0: s - 12, end: Math.max(last, s + len) + 3, entry: risky, exit: risky,
        chest: () => [L_(s - 9, s + len + 3, risky, risky, D < 0.35 ? 3 : 4), L_(s, s + len, safe, safe, 9)],
        pow: { s: Math.round(s + len * 0.35), x: risky }, gold: () => [{ s: half(s + len * 0.7), x: r2(risky), risk: 1.3 }],
      };
    },
    /** Kratak tunel od prepreka pun kovanica; može se i mimo njega. */
    tunel(s) {
      const n = 4 + Math.floor(D * 3), ds = 7, t = pick(V.row), e = size(t).hw + RW, g = lerp(1.9, 1.5, D) + easy * 0.3;
      const c = r2((r() - 0.5) * 2 * Math.max(0, lim - 1.4 - g / 2 - size(t).hw)), bend = (r() - 0.5) * lerp(0, 0.5, D), pts = [];
      for (let k = 0; k < n; k++) {
        const ck = c + bend * k;
        for (const side of [-1, 1]) if (Math.abs(ck + side * (g / 2 + e)) < lim + 0.3) put1(t, s + k * ds, ck + side * (g / 2 + e));
        pts.push(ck);
      }
      const end = s + (n - 1) * ds;
      return {
        s0: s - 12, end: end + 3, entry: c, exit: pts[n - 1], pow: { s: s - 4, x: c },
        chest: () => [L_(s - 9, end + 3, c, pts[n - 1], D < 0.35 ? 3 : 4)],
        gold: () => [{ s: s + ds * Math.floor(n / 2), x: r2(pts[Math.floor(n / 2)]), risk: 1.2 }],
      };
    },
    /**
     * Velika strmina: ravniji prilaz, rub, 44–110 m naglog pada i izravnanje. `mala`/`velika` = blaža i
     * duža; na dnu novčići, `ubrzivac`, `slalom` (širok) ili `rampa` (dug skok, uz `kolona` ili `autobus`
     * preko vozila). Odmah iza ruba nema prepreka.
     */
    strmina(s, o) {
      const big = o.includes('velika') ? 1 : 0, small = o.includes('mala');
      const g = r2(small ? 0.45 : clamp(0.52 + 0.24 * D + big * 0.1 + r() * 0.05, 0.45, 0.85));
      const len = small ? 48 : clamp(even(54 + 34 * D + big * 20 + r() * 8), 44, 110);
      const from = even(s), brink = from + 20, foot = brink + len;
      const turn = Math.round((r() - 0.5) * 16);
      zones.push({ from, pieces: [[20, 0, 0.08], [len, turn, g], [16, 0, r2(g / 2)]] });
      const x0 = r2((r() - 0.5) * 3), w = (r() < 0.5 ? -1 : 1) * (1 + r() * 1.2);
      const drop = (to) => {
        const a = brink + 22, m = even((a + to) / 2);
        return [L_(brink - 14, brink - 6, x0, x0), L_(a, m, x0, w, 6), L_(m + 6, to, w, -w * 0.5, 6)];
      };
      const wall = Math.sign(w) * -3.6;
      if (o.includes('rampa')) {
        const rs = even(foot + 6), rx = r2(-w * 0.5), re = rs + RAMP_LEN;
        out.ramps.push({ s: rs, x: rx });
        let last = re;
        if (o.includes('autobus')) last = queue(re + 7.5, rx, ['autobus']);
        else if (o.includes('kolona')) last = queue(re + 4, rx, cars(3, jumpable()), 1.2);
        return {
          s0: from, end: re + 70, entry: x0, exit: rx, fast: true, ramp: true, last,
          chest: () => [...drop(rs - 4), A_(rs, rx)],
          gold: () => [{ ...inArc(rs, rx), risk: 2 }, { s: even(foot - 14), x: r2(wall), risk: 1.2 }],
        };
      }
      if (o.includes('ubrzivac')) {
        const bs = brink + 32;
        out.boosts.push({ s: bs, x: r2(lerp(x0, w, 0.4)) });
        return {
          s0: from, end: foot + 34, entry: x0, exit: -w * 0.5, fast: true, chest: () => drop(foot + 16),
          gold: () => [{ s: even(foot + 6), x: r2(wall), risk: 1.5 }],
        };
      }
      if (o.includes('slalom')) {
        // široka vrata: prva tek kad se cijela strmina vidi
        const n = 3, ds = 46, a = Math.max(brink + 86, foot - 8), e = lerp(1.2, 0.5, D), pts = [];
        let side = r() < 0.5 ? -1 : 1;
        for (let k = 0; k < n; k++, side = -side) {
          const sk = a + k * ds, t = pick(V.single);
          if (side > 0) fill(sk, e, lim, t);
          else fill(sk, -lim, -e, t);
          pts.push([sk, side > 0 ? (-lim + e) / 2 : (lim - e) / 2]);
        }
        return {
          s0: from, end: a + (n - 1) * ds + 4, entry: x0, exit: pts[n - 1][1], fast: true,
          chest: () => [L_(brink - 14, brink - 6, x0, x0), L_(brink + 22, a - 10, x0, pts[0][1], 5), ...pts.slice(1).map(([sk, x], k) => L_(pts[k][0], sk, pts[k][1], x, 5))],
          gold: () => [{ s: pts[1][0], x: r2(Math.sign(pts[1][1]) * (e - 0.4)), risk: 1.3 }],
        };
      }
      return { s0: from, end: foot + 26, entry: x0, exit: -w * 0.5, fast: true, chest: () => drop(foot + 16), gold: () => [{ s: even(foot - 8), x: r2(wall), risk: 1.2 }] };
    },
    /** Grbe: nekoliko kratkih strmih padova, na svakom rubu mali let. */
    grbe(s) {
      const n = D < 0.3 ? 2 : 3, g = r2(lerp(0.5, 0.62, D)), from = even(s), pieces = [[18, 0, 0.06]], brinks = [];
      let p = from + 18;
      for (let k = 0; k < n; k++) {
        brinks.push(p);
        pieces.push([34, Math.round((r() - 0.5) * 8), g]);
        p += 34;
        if (k < n - 1) {
          pieces.push([32, 0, 0.05]);
          p += 32;
        }
      }
      pieces.push([14, 0, 0.2]);
      zones.push({ from, pieces });
      const xs = brinks.map(() => r2((r() - 0.5) * 5));
      return {
        s0: from, end: p + 16, entry: xs[0], exit: xs[n - 1], fast: true, pow: { s: brinks[0] + 38, x: xs[0] },
        chest: () => brinks.flatMap((b, k) => [L_(b - 12, b - 6, xs[k], xs[k], 3), L_(b, b + 8, xs[k], xs[k], 4, 1.4), L_(b + 14, b + 34, xs[k], xs[Math.min(k + 1, n - 1)], 5)]),
        gold: () => [{ s: brinks[n - 1] + 4, x: r2(xs[n - 1]), y: 1.5, risk: 1.1 }],
      };
    },
    /** Uska staza: mnogo redova zaredom, prolaz vijuga. */
    usko(s) {
      const n = 4 + Math.floor(D * 4), g = lerp(2.0, 1.3, D) + r() * 0.3, t = pick(V.row), ds = 8;
      let c = (r() - 0.5) * 4;
      const pts = [];
      for (let k = 0; k < n; k++) {
        const cc = gapRow(s + k * ds, clamp(c, -lim + g / 2, lim - g / 2), g, t);
        pts.push([s + k * ds, cc]);
        c = cc + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.7);
      }
      const mid = Math.floor(n / 2);
      return {
        s0: s - 10, end: s + (n - 1) * ds + 3, entry: pts[0][1], exit: pts[n - 1][1], pow: { s: pts[1][0], x: pts[1][1] },
        chest: () => [L_(s - 10, s - 4, pts[0][1], pts[0][1], 3), ...pts.slice(0, -1).flatMap(([a, x], k) => (k % 2 ? [P_(a, x)] : [L_(a, a + 4, x, lerp(x, pts[k + 1][1], 0.5))])), P_(...pts[n - 1])],
        gold: () => [{ s: pts[mid][0], x: r2(pts[mid][1]), risk: 1.2 }],
      };
    },
    /** Korito (polucijev) s kovanicama uz zidove. */
    korito(s) {
      const len = 4 * Math.round(W.n === 5 ? (56 + 84 * (i / 9) + r() * 16) / 4 : (34 + 26 * (i / 9) + r() * 10) / 4);
      const from = even(s + 14), to = from + len;
      out.pipes.push({ from, to });
      const phase = Math.floor(r() * 12), tops = [];
      for (let s1 = from, k = phase; s1 <= to + 0.01; s1 += 4, k++) {
        const z = ((k % 12) + 12) % 12;
        if ((z === 3 || z === 9) && s1 + 2 < to) tops.push([s1, z === 3 ? 1 : -1]);
      }
      if (D > 0.6 && tops.length) {
        const every = D > 0.85 ? 1 : 2;
        tops.forEach(([s1], k) => {
          if (k % every === 0 && s1 > from + 8 && s1 < to - 8) put1(pick(V.low), s1, 0);
        });
      }
      const gt = tops[Math.floor(tops.length / 2)];
      return {
        s0: s, end: to + 16, entry: 0, exit: 0, pipe: true,
        chest: () => [{ code: `...zig(${from}, ${to}${phase ? `, ${phase}` : ''})`, pts: M.zig(from, to, phase) }],
        gold: () => (gt ? [{ s: gt[0] + 2, x: gt[1] * 5.2, risk: 1.4 }] : []),
      };
    },
  };

  // ---------- redanje obrazaca ----------
  const tokens = plan.split(' ').map((t) => {
    const [body, pow] = t.split('+');
    const [n, ...o] = body.split(':');
    return { n, o, pow, t };
  });
  // dopuna se umetne ravnomjerno između obrazaca iz plana (nikad iza posljednjeg)
  const order = tokens.map((t) => [t]);
  for (let k = 0; k < extra; k++) order[Math.min(tokens.length - 2, Math.floor(((k + 1) * tokens.length) / (extra + 1)))].push(null);
  const queueT = order.flat();
  const groups = [], used = [];
  let s = START + 38, prev = { end: START + 6, exit: 0 }, powers = 0;
  const recent = [];
  for (let k = 0; k < queueT.length; k++) {
    let tok = queueT[k];
    if (!tok) {
      const near = [...recent.slice(-3), ...queueT.slice(k + 1, k + 3).map((x) => x?.n)];
      const [n, ...o] = pick(W.dopuna.map((x) => x.split(':')).filter(([x]) => !near.includes(x)));
      tok = { n, o, t: [n, ...o].join(':') };
    }
    const g = P[tok.n](Math.round(s), tok.o);
    if (!g) continue;
    if (g.power) powers++;
    if (tok.pow && powers < MAX_POWERS) {
      const p = g.pow ?? { s: g.s0 - 6, x: g.entry };
      out.powers.push({ type: tok.pow, s: p.s, x: r2(clamp(p.x, -lim + 0.4, lim - 0.4)) });
      powers++;
    }
    groups.push({ ...g, name: tok.n, from: prev });
    used.push(`${Math.round(g.s0)} ${tok.t}`);
    recent.push(tok.n);
    prev = g;
    // razmak do sljedećeg obrasca: vrijeme za prelazak na drugu stranu staze (poslije strmine i rakete se ide brže)
    s = g.end + put(lerp(0.95, 0.55, D) + r() * 0.25 + easy * 0.3 + (g.fast ? 0.4 : 0)) + (g.ramp ? 0 : 8);
    const nx = queueT[k + 1]?.n;
    if (['strmina', 'grbe', 'prelaz', 'raskrsnica', 'raketa'].includes(nx)) s = Math.max(prev.end + 14, s - 12);
    // korito mora biti dalje od velike strmine (izglađen nagib se proteže 17 m)
    if (nx === 'korito' && g.fast) s += 10;
  }
  const finish = even(prev.end + 44);

  // ---------- staza: tražene zone, a između njih blage krivine ----------
  const pieces = [[40, 0, 0.07]];
  let pos = 10, head = 0;
  const gLo = 0.15 + 0.03 * D, gHi = 0.22 + 0.06 * D;
  const flow = (to) => {
    while (pos < to) {
      const rest = to - pos;
      let len = 40 + 2 * Math.floor(r() * 26);
      if (rest - len < 30) len = rest;
      let turn = pos === 10 || len < 24 ? 0 : Math.round(lerp(7, 14, D) + r() * lerp(11, 16, D));
      turn = Math.min(turn, Math.round(len * 0.42));
      let sign = r() < 0.5 ? -1 : 1;
      if (Math.abs(head + sign * turn) > 55) sign = -sign;
      if (r() < 0.15) turn = 0;
      pieces.push([len, sign * turn, r2(lerp(gLo, gHi, r()))]);
      head += sign * turn;
      pos += len;
    }
  };
  zones.sort((a, b) => a.from - b.from);
  for (const z of zones) {
    if (z.from < pos) return { error: 'zone se preklapaju' };
    flow(z.from);
    for (const p of z.pieces) {
      pieces.push(p);
      head += p[1];
      pos += p[0];
    }
  }
  if (pos < finish + 20) flow(finish + 20);
  pieces.push([140, 0, 0.03]);

  const base = {
    id: `${W.key}-${String(i + 1).padStart(2, '0')}`, name, world: W.n, pieces, start: START, finish,
    obstacles: out.obstacles.sort((a, b) => a.s - b.s || a.x - b.x), ramps: out.ramps, boosts: out.boosts, pipes: out.pipes,
    powers: out.powers,
  };
  // stvarna brzina i vrijeme uz stazu: po njima idu lukovi skokova i raspored vozila na ulicama
  let prof;
  try {
    prof = M.profile(M.parseLevel({ ...base, id: 'mjera' }));
  } catch (e) {
    return { error: e.message };
  }
  vAt = (q) => M.speedAt(prof, q);
  tAt = (q) => M.timeAt(prof, q);
  for (const m of out.movers) m.time();
  const est = tAt(finish);

  // ---------- zlatne: po jedna u svakoj trećini nivoa, gdje je najrizičnije ----------
  const L = finish - START;
  const cands = groups.flatMap((g, k) => g.gold().map((c) => ({ ...c, k })));
  const chosen = [];
  for (let third = 0; third < 3; third++) {
    const a = START + (L * third) / 3, b = START + (L * (third + 1)) / 3;
    const pool = cands.filter((c) => c.s >= a && c.s < b && !chosen.some((x) => x.k === c.k));
    pool.sort((p, q) => q.risk - p.risk || p.s - q.s);
    if (pool.length) chosen.push(pool[Math.floor(r() * Math.min(3, pool.length))]);
  }
  while (chosen.length < 3) {
    const rest = cands.filter((c) => !chosen.some((x) => x.k === c.k)).sort((p, q) => q.risk - p.risk);
    if (!rest.length) break;
    chosen.push(rest[0]);
  }
  chosen.sort((a, b) => a.s - b.s);

  // ---------- kovanice: obrasci i spojnice između njih ----------
  const chest = [];
  for (const g of groups) {
    const gap0 = g.from.end + 2, gap1 = g.s0 - 4;
    if (gap1 - gap0 >= 10 && r() < W.spoj) chest.push(L_(Math.round(gap0), Math.round(gap1), g.from.exit, g.entry, 5));
    chest.push(...g.chest());
  }
  const ending = Math.round(prev.end + 4);
  if (finish - 4 - ending >= 8) chest.push(L_(ending, finish - 4, prev.exit, 0, 5));
  // kovanica ne smije biti u prepreci, ni na mjestu zlatne ili pojačanja
  const y0 = M.C.KES_Y;
  const taken = (p) => out.obstacles.some((o) => Math.abs(o.s - p.s) < size(o.type).hd + 0.35 && Math.abs(o.x - p.x) < size(o.type).hw + 0.3 && (p.y ?? y0) < size(o.type).h + 0.4)
    || chosen.some((c) => Math.abs(c.s - p.s) < 2.6 && Math.abs(c.x - p.x) < 0.9 && Math.abs((c.y ?? y0) - (p.y ?? y0)) < 1.6)
    || out.powers.some((c) => Math.abs(c.s - p.s) < 2.6 && Math.abs(c.x - p.x) < 1.1)
    || out.ramps.some((c) => p.s > c.s - 1 && p.s < c.s + RAMP_LEN + 0.5 && Math.abs(c.x - p.x) < RAMP_HW + 0.3 && (p.y ?? y0) < 1.8);
  const code = [], pts = [];
  for (const c of chest) {
    const ok = c.pts.filter((p) => !taken(p));
    if (ok.length === c.pts.length) code.push(c.code);
    else code.push(...ok.map((p) => P_(p.s, p.x, p.y).code));
    pts.push(...(ok.length === c.pts.length ? c.pts : ok.map((p) => P_(p.s, p.x, p.y).pts[0])));
  }

  const raw = {
    ...base, movers: out.movers.sort((a, b) => a.s - b.s), chestnuts: pts,
    golden: chosen.map(({ s: gs, x, y }) => (y !== undefined ? { s: gs, x, y } : { s: gs, x })),
  };
  return { raw, chestCode: code, est, used };
}

// ---------------------------------------------------------------- provjera

/** Koraka fizike (1/120 s) između dvije odluke „sporog vozača“, po svjetovima: u prvima reaguje samo 3 puta u sekundi. */
const SLOW_DRIVER = [40, 36, 30, 26, 24];

/** Brze provjere (bez autopilota): prolazi, skokovi, vidljivost, pojačanja. Vraća razlog ili null. */
function quickCheck(level, M) {
  const sp = M.speeds(level);
  const pass = M.narrowestPassage(level, sp);
  if (pass.width < M.PASSAGE_MIN) return `uzak prolaz na s ${pass.s}`;
  const land = M.badLandings(level, sp);
  if (land.length) return `loš skok s rampe na s ${land[0]}`;
  const lost = M.lostAfterCrest(level, sp);
  if (lost.length) return `rampa ili ubrzivač odmah iza grebena na s ${lost[0]}`;
  const arch = M.archHits(level, sp);
  if (arch.length) return `let u natpis na luku, od s ${arch[0]}`;
  const blind = M.blindSpots(level, sp.fast);
  if (blind.length) return `prepreka se kasno vidi na s ${blind[0].s} (${blind[0].sees} s)`;
  const pow = M.blockedPowers(level);
  if (pow.length) return `zatvoreno pojačanje na s ${pow[0]}`;
  if (!level.powers.length || level.powers.length > MAX_POWERS) return `pojačanja: ${level.powers.length}`;
  if (level.goldenCount !== 3) return 'manje od 3 zlatne';
  return null;
}

function verify(raw, M) {
  let level;
  try {
    level = M.parseLevel(raw);
  } catch (e) {
    return { ok: false, why: `nivo: ${e.message}` };
  }
  const quick = quickCheck(level, M);
  if (quick) return { ok: false, why: quick };
  const main = M.autoRun(level, { pull: 1 });
  if (main.crash) return { ok: false, why: `pad (najlon) na s ${main.crash.s}` };
  if (main.state.gold < 3) {
    const missed = level.chestnuts.filter((c, k) => c.golden && !main.state.got[k]).map((c) => `${c.s}/${c.x}${c.y !== 0.75 ? '/' + c.y : ''}`);
    if (process.env.DEBUG) console.log(raw.id, 'promašena zlatna', missed.join(' '));
    return { ok: false, why: `zlatnih ${main.state.gold}/3` };
  }
  const [t0, t1] = M.LEVEL_TIME;
  if (main.state.time < t0 + 1 || main.state.time > t1 - 1) return { ok: false, why: `trajanje ${main.state.time}` };
  const lazy = M.autoRun(level, { pull: 0.7, every: SLOW_DRIVER[level.world - 1] });
  if (lazy.crash) return { ok: false, why: `pad (spori vozač) na s ${lazy.crash.s}` };
  // pojačanja nikad ne smiju biti potrebna da se stigne do cilja
  const plain = M.autoRun({ ...level, powers: [] }, { pull: 0.85 });
  if (plain.crash) return { ok: false, why: `pad (bez pojačanja) na s ${plain.crash.s}` };
  const weak = M.autoRun(level, { pull: 0.4 });
  if (weak.crash) return { ok: false, why: `pad (slab start) na s ${weak.crash.s}` };
  for (const sled of M.SLEDS.slice(1)) {
    const res = M.autoRun(level, { pull: 1, sled });
    if (res.crash) return { ok: false, why: `pad (${sled.id}) na s ${res.crash.s}` };
  }
  return { ok: true, time: main.state.time, kest: main.state.kest, pow: main.state.gotPow.reduce((a, x) => a + x, 0), level };
}

// ---------------------------------------------------------------- radnik (jedan nivo)

/** Ruta autopilota za postojeći nivo `index` (iz `levels/index.ts`), s provjerom da vodi do ★★★. */
async function routeWorker() {
  const { LEVELS } = await import(gameUrl('levels/index.ts'));
  const { parseLevel } = await import(gameUrl('logic/level.ts'));
  const { recordRoute, replayRoute } = await import(gameUrl('logic/autopilot.ts'));
  const { scoreRide } = await import(gameUrl('logic/score.ts'));
  const { LEVEL_TIME } = await import(gameUrl('levels/provjere.ts'));
  const { index } = workerData;
  const level = parseLevel(LEVELS[index]);
  const { state, crash, route } = recordRoute(level);
  const again = replayRoute(level, route);
  let why = null;
  if (crash) why = `pad na s ${crash.s}`;
  else if (state.phase !== 'cilj') why = 'ne stiže do cilja';
  else if (state.gold < 3) why = `zlatnih ${state.gold}/3`;
  else if (state.time < LEVEL_TIME[0] || state.time > LEVEL_TIME[1]) why = `trajanje ${state.time.toFixed(1)} s`;
  else if (scoreRide(level, state).stars < 3) why = 'nema ★★★';
  else if (again.state.time !== state.time || again.state.kest !== state.kest) why = 'ponovljena ruta ne daje istu vožnju';
  parentPort.postMessage({ index, id: level.id, ok: !why, why, route, time: state.time });
}

async function worker() {
  if (workerData.mode === 'ruta') return routeWorker();
  const M = {
    C: await import(gameUrl('logic/constants.ts')),
    ...(await import(gameUrl('logic/level.ts'))),
    ...(await import(gameUrl('logic/autopilot.ts'))),
    ...(await import(gameUrl('logic/collisions.ts'))),
    ...(await import(gameUrl('logic/sleds.ts'))),
    ...(await import(gameUrl('levels/kit.ts'))),
    ...(await import(gameUrl('levels/provjere.ts'))),
  };
  const { w, i, samo } = workerData;
  const W = WORLDS[w - 1];
  const why = {}, target = targetTime(w, i);
  /** Zašto sjeme nije prošlo: razlog i obrazac u kojem je mjesto „na s …“ (za DEBUG ispis). */
  const count = (x, used = []) => {
    const s = Number(/na s ([0-9.]+)/.exec(x)?.[1] ?? NaN);
    const where = used.filter((u) => parseInt(u, 10) <= s + 4).pop();
    const k = x.replace(/( na s)? [0-9.]+.*/, '') + (where ? `: ${where.replace(/^\d+ /, '')}` : '');
    why[k] = (why[k] ?? 0) + 1;
  };
  for (let attempt = 0; attempt < 400; attempt++) {
    const seed = w * 100000 + i * 1000 + attempt;
    // broj obrazaca dopune se podesi prema trajanju koje izmjeri fizika, bez autopilota
    const off = (est) => Math.abs(est - target) + (est < M.LEVEL_TIME[0] + 2 || est > M.LEVEL_TIME[1] - 2 ? 100 : 0);
    let c = null;
    for (let extra = 0; extra < 14; extra++) {
      const next = compose(W, i, seed, extra, M);
      if (!c || c.error || (!next.error && off(next.est) < off(c.est))) c = next;
      if (!next.error && next.est > target) break;
    }
    if (c.error) {
      count(c.error);
      continue;
    }
    if (samo) {
      // samo probno slaganje (`--proba`): bez autopilota
      let bad;
      try {
        bad = quickCheck(M.parseLevel(c.raw), M);
      } catch (e) {
        bad = e.message;
      }
      if (bad) {
        count(bad, c.used);
        continue;
      }
      parentPort.postMessage({ ok: true, w, i, seed, ...c, time: c.est, kest: 0, chestnuts: c.raw.chestnuts.length, why, attempt });
      return;
    }
    const v = verify(c.raw, M);
    if (!v.ok) {
      count(v.why, c.used);
      continue;
    }
    // „brzo“ vrijeme: malo sporije od autopilota, u prvim nivoima s više mjesta za grešku
    c.raw.fast = r1(v.time * (w === 1 ? lerp(1.13, 1.08, i / 9) : 1.07));
    c.raw.slow = r1(c.raw.fast * 1.55);
    parentPort.postMessage({ ok: true, w, i, seed, ...c, time: v.time, kest: v.kest, pow: v.pow, chestnuts: v.level.chestnutCount, why, attempt });
    return;
  }
  parentPort.postMessage({ ok: false, w, i, why });
}

// ---------------------------------------------------------------- ispis

function emitLevel(res) {
  const { raw, chestCode, seed, time, used } = res;
  const o = [];
  const list = (arr, fn, per) => {
    const lines = [];
    for (let k = 0; k < arr.length; k += per) lines.push('      ' + arr.slice(k, k + per).map(fn).join(' '));
    return lines;
  };
  const point = (g) => `{ s: ${g.s}, x: ${g.x}${g.y !== undefined ? `, y: ${g.y}` : ''} }`;
  o.push('  {');
  o.push(`    // sjeme ${seed} · ${raw.finish - raw.start} m · autopilot ${time.toFixed(1).replace('.', ',')} s`);
  o.push(`    // ${used.join(' · ')}`);
  o.push(`    id: '${raw.id}',`);
  o.push(`    name: '${raw.name.replace(/'/g, "\\'")}',`);
  o.push(`    world: ${raw.world},`);
  o.push('    pieces: [');
  o.push(...list(raw.pieces, (p) => `[${p.join(', ')}],`, 6));
  o.push('    ],');
  o.push(`    start: ${raw.start},`);
  o.push(`    finish: ${raw.finish},`);
  o.push(`    fast: ${raw.fast},`);
  o.push(`    slow: ${raw.slow},`);
  o.push('    obstacles: [');
  // jedan red prepreka (isto s) u jednom redu fajla
  const rows = [];
  for (const ob of raw.obstacles) {
    const last = rows[rows.length - 1];
    if (last && last[0].s === ob.s) last.push(ob);
    else rows.push([ob]);
  }
  for (const row of rows) o.push('      ' + row.map((ob) => `{ type: '${ob.type}', s: ${ob.s}, x: ${ob.x} },`).join(' '));
  o.push('    ],');
  if (raw.ramps.length) o.push(`    ramps: [${raw.ramps.map(point).join(', ')}],`);
  if (raw.boosts.length) o.push(`    boosts: [${raw.boosts.map(point).join(', ')}],`);
  o.push(`    powers: [${raw.powers.map((p) => `{ type: '${p.type}', s: ${p.s}, x: ${p.x} }`).join(', ')}],`);
  if (raw.pipes.length) o.push(`    pipes: [${raw.pipes.map((x) => `{ from: ${x.from}, to: ${x.to} }`).join(', ')}],`);
  if (raw.movers.length) {
    o.push('    movers: [');
    for (const m of raw.movers) o.push(`      { type: '${m.type}', s: ${m.s}, from: ${m.from}, to: ${m.to}, period: ${m.period}, offset: ${m.offset} },`);
    o.push('    ],');
  }
  o.push('    chestnuts: [');
  // pojedinačne kovanice po nekoliko u redu
  let singles = [];
  const flush = () => {
    if (singles.length) o.push(...list(singles, (c) => `${c},`, 5));
    singles = [];
  };
  for (const c of chestCode) {
    if (c.startsWith('{')) singles.push(c);
    else {
      flush();
      o.push(`      ${c},`);
    }
  }
  flush();
  o.push('    ],');
  o.push(`    golden: [${raw.golden.map(point).join(', ')}],`);
  o.push('  },');
  return o.join('\n');
}

function emitWorld(W, results) {
  const helpers = ['arc', 'field', 'line', 'zig'].filter((h) => results.some((r) => r.chestCode.some((c) => c.startsWith(`...${h}(`))));
  return `import type { RawLevel } from '../logic/level';
import { ${helpers.join(', ')} } from './kit';

/**
 * Svijet ${W.n}: ${W.ime} (nivoi ${(W.n - 1) * 10 + 1}–${W.n * 10}). Složio ih je alat \`scripts/ludi-spust-nivoi.mjs\`
 * (u komentaru su sjeme i obrasci, s mjestom gdje počinju), a autopilot je svaki prešao svakim sanjkalom. Smiju se ručno
 * doraditi: \`levels/svijet${W.n}.test.ts\` provjerava prolaze, skokove, vidljivost, trajanje i da se može
 * uzeti ★★★.
 */
export const ${W.konst}: RawLevel[] = [
${results.map(emitLevel).join('\n')}
];
`;
}

// ---------------------------------------------------------------- glavni dio

/** Pokreni `jobs` u radnicima (svaki posao svoj radnik, najviše pola jezgara odjednom, da računar ostane upotrebljiv). */
async function runPool(jobs, onMessage, onError) {
  let running = 0, next = 0;
  const cpus = Math.max(1, Math.min(Math.floor(os.cpus().length / 2), jobs.length));
  if (!jobs.length) return;
  await new Promise((done) => {
    const launch = () => {
      while (running < cpus && next < jobs.length) {
        const job = jobs[next++];
        running++;
        const wk = new Worker(fileURLToPath(import.meta.url), { workerData: job });
        wk.on('message', onMessage);
        wk.on('error', (e) => onError(job, e));
        wk.on('exit', () => {
          running--;
          if (next < jobs.length) launch();
          else if (running === 0) done();
        });
      }
    };
    launch();
  });
}

/**
 * Snimi rute autopilota za sve nivoe u `levels/rute.ts` (testovi nivoa ih ponavljaju). Treba
 * ponovo kad se nivo ručno promijeni ili kad se promijeni fizika (`logic/`).
 */
async function recordRoutes() {
  const { LEVEL_IDS } = await import(gameUrl('levels/index.ts'));
  const routes = new Map();
  const failed = [];
  await runPool(
    LEVEL_IDS.map((_, index) => ({ mode: 'ruta', index })),
    (res) => {
      if (res.ok) {
        routes.set(res.index, res);
        console.log(`✓ ruta ${res.id}  ${res.time.toFixed(1)} s`);
      } else {
        failed.push(res.id);
        console.log(`✗ ruta ${res.id}  ${res.why}`);
      }
    },
    (job, e) => {
      console.error(`✗ ruta ${LEVEL_IDS[job.index]}: ${e.stack ?? e}`);
      failed.push(LEVEL_IDS[job.index]);
    },
  );
  if (failed.length) {
    console.log(`Rute nisu upisane: autopilot ne prelazi ${failed.join(', ')} sa ★★★.`);
    process.exitCode = 1;
    return;
  }
  const body = LEVEL_IDS.map((id, i) => `  '${id}': '${routes.get(i).route}',`).join('\n');
  const file = path.join(GAME, 'levels/rute.ts');
  writeFileSync(file, `/**
 * Rute autopilota (\`logic/autopilot.ts\` → \`recordRoute\`): kako je autopilot najlon kesom vozio
 * svaki nivo do ★★★. Testovi nivoa ih ponavljaju. Zapisuje ih \`node scripts/ludi-spust-nivoi.mjs --rute\`
 * (i samo slaganje nivoa); ne mijenjati ručno. Igra ih ne uvozi.
 */
export const RUTE: Readonly<Record<string, string>> = {
${body}
};
`.replace(/\n/g, '\r\n'));
  console.log(`→ ${path.relative(ROOT, file)}`);
}

async function main() {
  if (process.argv.includes('--rute')) return recordRoutes();
  const only = process.argv.slice(2).map(Number).filter((n) => n >= 1 && n <= 5);
  // `--proba`: samo složi i brzo provjeri nivoe (bez autopilota), ništa ne upisuje
  const samo = process.argv.includes('--proba');
  const worlds = only.length ? only : [1, 2, 3, 4, 5];
  const jobs = worlds.flatMap((w) => Array.from({ length: 10 }, (_, i) => ({ w, i, samo })));
  const results = new Map();
  const failed = [];
  await runPool(
    jobs,
    (res) => {
      const tag = `${WORLDS[res.w - 1].key}-${String(res.i + 1).padStart(2, '0')}`;
      if (res.ok) {
        results.set(`${res.w}-${res.i}`, res);
        console.log(`✓ ${tag}  ${res.time.toFixed(1)} s, ${res.raw.finish - START} m, ${res.chestnuts} kovanica (autopilot ${res.kest}), ${res.raw.obstacles.length} prepreka, pojačanja ${res.raw.powers.map((p) => p.type).join(' ')}, pokušaj ${res.attempt + 1} ${process.env.DEBUG ? JSON.stringify(res.why) : ''}\n    ${res.used.join(' · ')}`);
      } else {
        failed.push(tag);
        console.log(`✗ ${tag}  ${JSON.stringify(res.why)}`);
      }
    },
    (job, e) => {
      console.error(`✗ ${job.w}-${job.i}: ${e.stack ?? e}`);
      failed.push(`${job.w}-${job.i}`);
    },
  );
  if (samo) return;
  let written = 0;
  for (const w of worlds) {
    const W = WORLDS[w - 1];
    const list = Array.from({ length: 10 }, (_, i) => results.get(`${w}-${i}`));
    if (list.some((x) => !x)) {
      console.log(`Svijet ${w} nije upisan: neki nivoi nisu prošli provjeru.`);
      continue;
    }
    const file = path.join(GAME, `levels/svijet${w}.ts`);
    writeFileSync(file, emitWorld(W, list).replace(/\n/g, '\r\n'));
    console.log(`→ ${path.relative(ROOT, file)}`);
    written++;
  }
  if (failed.length) process.exitCode = 1;
  // novi nivoi trebaju nove rute (radnici čitaju upravo upisane fajlove)
  if (written) await recordRoutes();
}

if (isMainThread) await main();
else await worker();
