#!/usr/bin/env node
/**
 * Ludi spust: alat koji slaže 50 nivoa (pet svjetova po deset). Pokreće se ručno, igra ga ne uvozi:
 *
 *   node scripts/ludi-spust-nivoi.mjs          → svi svjetovi
 *   node scripts/ludi-spust-nivoi.mjs 2 4      → samo svjetovi 2 i 4
 *   node scripts/ludi-spust-nivoi.mjs --rute   → samo nove rute autopilota (poslije ručne dorade
 *                                                nivoa ili promjene fizike)
 *
 * Poslije slaganja alat snimi i rute (`levels/rute.ts`): kojim je smjerom autopilot vozio svaki
 * nivo do ★★★. Testovi nivoa samo ponove rutu, pa traju sekundama umjesto minutama.
 *
 * Nivo se slaže od obrazaca (red prepreka s prolazom, slalom, parkirana auta, rampa preko prepreka,
 * ubrzivač, korito, uska staza, raskrsnica), a težina raste od prvog do pedesetog nivoa. Svaki nivo
 * zatim prođe provjere iz `levels/provjere.ts` i autopilot: najlon kesom bez pada, sa sva 3 zlatna i
 * u granicama trajanja, slabim startom bez pada, i svakim drugim sanjkalom bez pada. Ako ne prođe,
 * pokuša se sljedeće sjeme. Rezultat su obični podaci u `src/games/ludi-spust/levels/svijet<N>.ts`
 * (kestenovi kao pozivi `line`/`arc`/`zig` iz `levels/kit.ts`); smiju se i ručno doraditi, a test
 * ih provjerava.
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

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAME = path.join(ROOT, 'src/games/ludi-spust');
const gameUrl = (p) => pathToFileURL(path.join(GAME, p)).href;

/** Svjetovi: prepreke, težine obrazaca (koliko se često biraju) i nazivi nivoa. */
const WORLDS = [
  {
    n: 1, key: 'mahala', konst: 'MAHALA', ime: 'Mahala',
    names: ['Prvi snijeg', 'Niz sokak', 'Komšijina avlija', 'Kod pekare', 'Strma mahala', 'Iza ćevabdžinice',
      'Parkirani kombiji', 'Ispod munare', 'Sokak s kapijama', 'Kraj mahale'],
    row: ['snjesko', 'sanduk', 'sanduk2'], single: ['snjesko', 'sanduk2'], cars: ['golf', 'kombi'], low: ['sanduk'],
    w: { row: 3, slalom: 3, parked: 2, open: 1 }, movers: [],
  },
  {
    n: 2, key: 'carsija', konst: 'CARSIJA', ime: 'Čaršija',
    names: ['Kameni sokak', 'Kod česme', 'Golubovi', 'Kiosci', 'Prvi tramvaj', 'Kod kazandžija', 'Pijaca',
      'Stari han', 'Tramvajska raskrsnica', 'Čaršijska trka'],
    row: ['kiosk', 'sanduk', 'sanduk2', 'snjesko'], single: ['kiosk', 'snjesko'], cars: ['golf', 'kombi'], low: ['sanduk'],
    w: { row: 3, slalom: 2, parked: 1.5, ramp: 2, mover: 1.2, open: 0.6 }, movers: ['auto', 'tramvaj'],
  },
  {
    n: 3, key: 'most', konst: 'STARI_MOST', ime: 'Stari most',
    names: ['Uz rijeku', 'Kameni luk', 'Led na rijeci', 'Skok s mosta', 'Kamene kuće', 'Strelice', 'Dugi skok',
      'Ljubičasti zalazak', 'Skakači', 'Preko mosta'],
    row: ['kamen', 'sanduk', 'snjesko'], single: ['kamen', 'snjesko', 'sanduk2'], cars: ['golf', 'kombi'], low: ['kamen', 'sanduk'],
    w: { row: 2.5, slalom: 2, parked: 1, ramp: 2.5, boost: 2, mover: 0.5, open: 0.5 }, movers: ['auto'],
  },
  {
    n: 4, key: 'planina', konst: 'PLANINA', ime: 'Planina',
    names: ['Prvi četinari', 'Vikendice', 'Ispod žičare', 'Uska staza', 'Skijaši', 'Korito u šumi', 'Planinarski dom',
      'Kroz jelke', 'Večernja mećava', 'Vrh'],
    row: ['jelka', 'kamen', 'snjesko'], single: ['jelka', 'snjesko'], cars: ['kombi'], low: ['kamen', 'sanduk'],
    w: { row: 2, slalom: 2, ramp: 1.5, boost: 1.5, pipe: 1.4, corridor: 2, mover: 1, open: 0.4 }, movers: ['skijas'],
  },
  {
    n: 5, key: 'bob', konst: 'BOB_STAZA', ime: 'Bob-staza',
    names: ['Stara staza', 'Grafiti', 'Prva krivina', 'Noćna vožnja', 'Lampioni', 'Betonsko korito', 'Šuma i beton',
      'Pod zvijezdama', 'Dugo korito', 'Ludi spust'],
    row: ['bala', 'sanduk', 'sanduk2'], single: ['bala', 'jelka', 'snjesko'], cars: [], low: ['bala', 'sanduk'],
    w: { row: 2, slalom: 2, ramp: 1.5, boost: 1.5, pipe: 2.2, corridor: 1.5, mover: 0.4, open: 0.3 }, movers: ['skijas'],
  },
];

const START = 8;
/** Prosječna brzina za procjenu dužine (m/s); stvarno trajanje mjeri autopilot. */
const V_EST = 26.5;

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

// ---------------------------------------------------------------- slaganje jednog nivoa

/**
 * Složi nivo `i` (0–9) svijeta `W` iz sjemena. `M` su moduli igre. Vraća RawLevel i opis kestenova
 * kao kod (`code`) za ispis.
 */
function compose(W, i, seed, lengthScale, M) {
  const { XMAX, RAMP_LEN, RAMP_H, RAMP_VH, RAMP_VH2, GA, RIDER_MID, VREF } = M.C;
  const RW = M.RIDER_HW;
  const r = rng(seed);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const D = ((W.n - 1) * 10 + i) / 49;
  const lim = XMAX;

  // ---------- staza ----------
  const T = 35 + 30 * D + r() * 3;
  const L = Math.round((T * V_EST * lengthScale) / 2) * 2;
  const finish = START + L;
  const pieces = [[40, 0, 0.07], [40, 0, 0.13]];
  let total = 80, head = 0;
  const gLo = 0.12 + 0.03 * D, gHi = 0.2 + 0.07 * D;
  while (-30 + total < finish + 20) {
    const len = 40 + 2 * Math.floor(r() * 26);
    let turn = Math.round(lerp(6, 14, D) + r() * lerp(10, 16, D));
    let sign = r() < 0.5 ? -1 : 1;
    if (Math.abs(head + sign * turn) > 55) sign = -sign;
    if (r() < 0.18) turn = 0;
    const grade = W.n >= 3 && r() < 0.1 ? 0.08 : r2(lerp(gLo, gHi, r()));
    pieces.push([len, sign * turn, grade]);
    head += sign * turn;
    total += len;
  }
  pieces.push([140, 0, 0.03]);

  // ---------- obrasci ----------
  const out = { obstacles: [], ramps: [], boosts: [], pipes: [], movers: [] };
  const groups = []; // { chest(gold) → [{code, pts}], gold: [{s, x, y?, risk}] , s0, end, entry, exit }
  const L_ = (s0, s1, x0, x1, step = 4) => ({
    code: `...line(${s0}, ${s1}, ${r2(x0)}, ${r2(x1)}${step !== 4 ? `, ${step}` : ''})`,
    pts: M.line(s0, s1, r2(x0), r2(x1), step),
  });
  const P_ = (s, x, y) => ({ code: `{ s: ${s}, x: ${r2(x)}${y !== undefined ? `, y: ${r2(y)}` : ''} }`, pts: [{ s, x: r2(x), ...(y !== undefined ? { y: r2(y) } : {}) }] });
  const size = (t) => M.OBSTACLE_SIZE[t];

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
    for (const x of list) out.obstacles.push({ type: t, s: half(s), x: r2(x) });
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

  const P = {
    row(s) {
      const t = pick(W.row);
      // svaki treći red ima uzak prolaz: tu se stavlja zlatni kesten
      const narrow = r() < 0.33;
      const g = narrow ? 1.0 + r() * 0.35 : lerp(2.6, 1.3, D) + r() * 0.5;
      if (!narrow && D < 0.5 && r() < 0.4) {
        // dva prolaza: lijevo i desno od prepreka u sredini
        const m = (r() - 0.5) * 1.6, bw = 1.6 + r() * 0.8;
        fill(s, m - bw / 2, m + bw / 2, t);
        const c = r() < 0.5 ? (-lim + m - bw / 2) / 2 : (m + bw / 2 + lim) / 2;
        return { s0: s - 12, end: s + 3, entry: c, exit: c, chest: () => [L_(s - 12, s + 4, c, c)], gold: [] };
      }
      const c = gapRow(s, -lim + g / 2 + r() * (2 * lim - g), g, t);
      const hd = size(t).hd;
      return {
        s0: s - 12, end: s + hd + 2, entry: c, exit: c,
        chest: (gold) => [gold ? L_(s - 12, s - 4, c, c) : L_(s - 12, s + 4, c, c)],
        gold: narrow ? [{ s: half(s), x: r2(c), risk: 2.6 - g }] : [],
      };
    },
    slalom(s) {
      const n = 3 + Math.floor(r() * 3) + (D > 0.5 ? 1 : 0);
      const ds = Math.round(lerp(24, 15, D) + r() * 4);
      const e = lerp(1.0, -0.3, D) + r() * 0.4;
      let side = r() < 0.5 ? -1 : 1;
      const t = pick(W.single), pts = [];
      for (let k = 0; k < n; k++) {
        const sk = s + k * ds;
        if (side > 0) fill(sk, e, lim, t);
        else fill(sk, -lim, -e, t);
        pts.push([sk, side > 0 ? (-lim + e) / 2 : (lim - e) / 2]);
        side = -side;
      }
      const last = pts[pts.length - 1];
      return {
        s0: s - 8, end: last[0] + 3, entry: pts[0][1], exit: last[1],
        chest: () => pts.map(([sk, x]) => P_(sk, x)),
        // tik uz vrh prepreke drugog reda (samo ako je to mjesto van prepreka trećeg reda)
        gold: e > 0.3 ? [{ s: pts[1][0], x: r2(Math.sign(pts[1][1]) * (e - 0.45)), risk: 0.9 }] : [],
      };
    },
    parked(s) {
      if (!W.cars.length) return null;
      const side = r() < 0.5 ? -1 : 1, n = 2 + Math.floor(r() * 2);
      const x = side * lerp(3.2, 2.1, D);
      let sk = s;
      for (let k = 0; k < n; k++) {
        const t = pick(W.cars), hd = size(t).hd;
        out.obstacles.push({ type: t, s: half(sk + hd), x: r2(x) });
        sk += 2 * hd + 3 + r() * 5;
      }
      if (D > 0.35) out.obstacles.push({ type: pick(W.single), s: half((s + sk) / 2), x: r2(-side * (lim - 0.4)) });
      const hw = 1.05, free = side > 0 ? (-lim + x - hw - RW) / 2 : (lim + x + hw + RW) / 2;
      const fx = D > 0.35 ? free * 0.6 : free;
      // zlatni tik uz auta, na sredini reda
      const gx = side > 0 ? x - hw - RW - 0.25 : x + hw + RW + 0.25;
      return { s0: s - 6, end: sk + 2, entry: fx, exit: fx, chest: () => [L_(Math.round(s - 4), Math.round(sk), fx, fx)], gold: [{ s: half((s + sk) / 2), x: r2(gx), risk: 0.7 }] };
    },
    ramp(s) {
      const rx = r2((r() - 0.5) * 2 * 2.6);
      out.ramps.push({ s, x: rx });
      const end = s + RAMP_LEN;
      const t = pick(W.low);
      const d1 = Math.round(6 + r() * 4);
      if (D < 0.3) {
        // prepreke iza rampe ostave prolaz daleko od rampe: skok nije obavezan
        const g = 2.0, c = rx > 0 ? -lim + g / 2 : lim - g / 2;
        gapRow(end + d1, c, g, t);
      } else {
        fill(end + d1, -lim, lim, t);
        if (W.n >= 3 && r() < 0.6) fill(end + d1 + 7, -lim, lim, pick(W.low));
      }
      const v = 27, vh = RAMP_VH + (RAMP_VH2 * v) / VREF, tt = 7.5 / v;
      const gy = RAMP_H + vh * tt - (GA / 2) * tt * tt + RIDER_MID;
      return {
        s0: s - 16, end: end + 48, entry: rx, exit: rx,
        // sa zlatnim kestenom u skoku drugi kesten luka se izostavi (bio bi na istom mjestu)
        chest: (gold) => [L_(s - 16, s - 4, rx, rx)].concat(gold
          ? M.arc(s, rx).filter((_, k) => k !== 1).map((p) => P_(r1(p.s), p.x, p.y))
          : [{ code: `...arc(${s}, ${rx})`, pts: M.arc(s, rx) }]),
        gold: [{ s: r1(end + 7.5), x: rx, y: r2(gy), risk: 1.5 }],
      };
    },
    boost(s) {
      const x = r2((r() - 0.5) * 5.6);
      out.boosts.push({ s, x });
      return { s0: s - 10, end: s + 18, entry: x, exit: x, chest: () => [L_(s - 10, s - 2, x, x)], gold: [] };
    },
    pipe(s, ctx) {
      if (ctx.pipes >= ctx.maxPipes) return null;
      const len = 4 * Math.round(W.n === 5 ? (70 + 110 * (i / 9) + r() * 20) / 4 : (30 + 30 * (i / 9) + r() * 10) / 4);
      const from = s + 12, to = from + len;
      if (to + 16 > finish - 30) return null;
      out.pipes.push({ from, to });
      ctx.pipes++;
      const phase = Math.floor(r() * 12);
      const tops = [];
      for (let s1 = from, k = phase; s1 <= to + 0.01; s1 += 4, k++) {
        const z = ((k % 12) + 12) % 12;
        if ((z === 3 || z === 9) && s1 + 2 < to) tops.push([s1, z === 3 ? 1 : -1]);
      }
      if (D > 0.6 && tops.length) {
        const every = D > 0.85 ? 1 : 2;
        tops.forEach(([s1], k) => {
          if (k % every === 0 && s1 > from + 8 && s1 < to - 8) out.obstacles.push({ type: pick(W.low), s: s1, x: 0 });
        });
      }
      const gt = tops[Math.floor(tops.length / 2)];
      return {
        s0: s, end: to + 16, entry: 0, exit: 0,
        chest: () => [{ code: `...zig(${from}, ${to}${phase ? `, ${phase}` : ''})`, pts: M.zig(from, to, phase) }],
        gold: gt ? [{ s: gt[0] + 2, x: gt[1] * 5.2, risk: 1.4 }] : [],
      };
    },
    corridor(s) {
      const n = 4 + Math.floor(D * 5), g = lerp(1.9, 1.2, D) + r() * 0.3, t = pick(W.row);
      let c = (r() - 0.5) * 4;
      const pts = [];
      for (let k = 0; k < n; k++) {
        const sk = s + k * 6;
        const cc = gapRow(sk, clamp(c, -lim + g / 2, lim - g / 2), g, t);
        pts.push([sk, cc]);
        c = cc + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.6);
      }
      const mid = Math.floor(n / 2);
      return {
        s0: s - 8, end: s + (n - 1) * 6 + 3, entry: pts[0][1], exit: pts[n - 1][1],
        chest: (gold) => pts.filter((_, k) => !(gold && k === mid)).map(([sk, x]) => P_(sk, x)),
        gold: [{ s: pts[mid][0], x: r2(pts[mid][1]), risk: 1.2 }],
      };
    },
    mover(s, ctx) {
      if (!W.movers.length || ctx.movers >= 2 || s < START + 40) return null;
      if (W.n === 2 && i < 2) return null;
      const type = W.n === 2 ? (i >= 4 && r() < 0.5 ? 'tramvaj' : 'auto') : pick(W.movers);
      const dir = r() < 0.5 ? -1 : 1;
      const [reach, period] = type === 'tramvaj' ? [46, 10 + r() * 3] : type === 'auto' ? [40, 6.5 + r() * 2.5] : [13, 6 + r() * 2];
      const p = r1(period);
      out.movers.push({ type, s, from: -dir * reach, to: dir * reach, period: p, offset: r1(r() * p) });
      ctx.movers++;
      return { s0: s - 14, end: s + 16, entry: 0, exit: 0, chest: () => [], gold: [] };
    },
    open(s) {
      const a = (r() - 0.5) * 5, b = (r() - 0.5) * 5, c = (r() - 0.5) * 5;
      return {
        s0: s, end: s + 42, entry: a, exit: c,
        chest: () => [L_(s, s + 16, a, b), L_(s + 24, s + 40, b, c)],
        gold: [],
      };
    },
  };

  // dozvoljeni obrasci za ovaj nivo (novi elementi svijeta ulaze postepeno)
  const weights = { ...W.w };
  if (W.n === 4 && i < 1) delete weights.pipe;
  if (W.n === 4 && i < 3) delete weights.corridor;
  if (W.n === 1 && i < 2) delete weights.parked;
  const ctx = { pipes: 0, maxPipes: W.n === 5 ? 2 + (i >= 5 ? 1 : 0) : W.n === 4 ? (i >= 5 ? 2 : 1) : 0, movers: 0 };
  const choose = () => {
    const keys = Object.keys(weights);
    let x = r() * keys.reduce((a, k) => a + weights[k], 0);
    for (const k of keys) if ((x -= weights[k]) <= 0) return k;
    return keys[keys.length - 1];
  };

  // prvi nivoi igre imaju duži zalet i veće razmake
  const easy = W.n === 1 ? Math.max(0, 1 - i / 4) : 0;
  let s = START + 36 + Math.round(40 * easy);
  let prev = { end: START + 6, exit: 0 };
  while (s < finish - 60) {
    let name = choose();
    let g = P[name](Math.round(s), ctx);
    if (!g) {
      name = 'row';
      g = P.row(Math.round(s));
    }
    if (g.end > finish - 22) {
      // ne stane prije cilja: makni što je obrazac dodao
      out.obstacles = out.obstacles.filter((o) => o.s < g.s0);
      out.ramps = out.ramps.filter((o) => o.s < g.s0);
      out.boosts = out.boosts.filter((o) => o.s < g.s0);
      out.pipes = out.pipes.filter((o) => o.from < g.s0);
      out.movers = out.movers.filter((o) => o.s < g.s0);
      break;
    }
    groups.push({ ...g, name, from: prev });
    prev = g;
    // razmak do sljedećeg obrasca: vrijeme za prelazak na drugu stranu staze
    s = g.end + lerp(30, 16, D) + r() * 10 + (name === 'boost' ? 10 : 0) + 14 * easy;
  }

  // ---------- zlatni kestenovi: po jedan u svakoj trećini nivoa, gdje je najrizičnije ----------
  const cands = groups.flatMap((g, k) => g.gold.map((c) => ({ ...c, k })));
  const chosen = [];
  for (let third = 0; third < 3; third++) {
    const a = START + (L * third) / 3, b = START + (L * (third + 1)) / 3;
    const pool = cands.filter((c) => c.s >= a && c.s < b && !chosen.some((x) => x.k === c.k));
    pool.sort((p, q) => q.risk - p.risk || p.s - q.s);
    if (pool.length) chosen.push(pool[Math.floor(r() * Math.min(2, pool.length))]);
  }
  while (chosen.length < 3) {
    const rest = cands.filter((c) => !chosen.some((x) => x.k === c.k)).sort((p, q) => q.risk - p.risk);
    if (!rest.length) break;
    chosen.push(rest[0]);
  }
  chosen.sort((a, b) => a.s - b.s);

  // ---------- kestenovi: obrasci i spojnice između njih ----------
  const chest = [];
  groups.forEach((g, k) => {
    const gap0 = g.from.end + 2, gap1 = g.s0 - 4;
    if (gap1 - gap0 >= 10 && r() < 0.6) {
      const a = Math.round(gap0), b = Math.round(gap1);
      chest.push(L_(a, b, g.from.exit, g.entry));
    }
    chest.push(...g.chest(chosen.some((c) => c.k === k)));
  });
  const ending = Math.round(prev.end + 4);
  if (finish - 4 - ending >= 8) chest.push(L_(ending, finish - 4, prev.exit, 0));

  const raw = {
    id: `${W.key}-${String(i + 1).padStart(2, '0')}`,
    name: W.names[i],
    world: W.n,
    pieces,
    start: START,
    finish,
    obstacles: out.obstacles.sort((a, b) => a.s - b.s || a.x - b.x),
    ramps: out.ramps,
    boosts: out.boosts,
    chestnuts: chest.flatMap((c) => c.pts),
    golden: chosen.map(({ s, x, y }) => (y !== undefined ? { s, x, y } : { s, x })),
    pipes: out.pipes,
    movers: out.movers,
  };
  return { raw, chestCode: chest.map((c) => c.code) };
}

// ---------------------------------------------------------------- provjera

function verify(raw, M) {
  let level;
  try {
    level = M.parseLevel(raw);
  } catch (e) {
    return { ok: false, why: `nivo: ${e.message}` };
  }
  const pass = M.narrowestPassage(level);
  if (pass.width < M.PASSAGE_MIN) return { ok: false, why: `uzak prolaz na s ${pass.s}` };
  if (M.badLandings(level).length) return { ok: false, why: 'nema doskoka' };
  if (level.goldenCount !== 3) return { ok: false, why: 'manje od 3 zlatna' };
  const main = M.autoRun(level, { pull: 1 });
  if (main.crash) return { ok: false, why: `pad (najlon) na s ${main.crash.s}` };
  if (main.state.gold < 3) {
    const missed = level.chestnuts.filter((c, k) => c.golden && !main.state.got[k]).map((c) => `${c.s}/${c.x}${c.y !== 0.75 ? '/' + c.y : ''}`);
    if (process.env.DEBUG) {
      const miss = level.chestnuts.filter((c, k) => c.golden && !main.state.got[k]);
      const log = [];
      M.autoRun(level, { pull: 1, steer: (c) => { const t = M.planTarget(c, level); for (const g of miss) if (Math.abs(c.s - g.s) < 6) log.push(`${g.s}/${g.x}: s${c.s.toFixed(1)} x${c.x.toFixed(2)} t${t.toFixed(2)} h${c.h.toFixed(2)}`); return t; } });
      const near = miss.map((g) => level.obstacles.filter((o) => Math.abs(o.s - g.s) < 14).map((o) => `${o.type}@${o.s}/${o.x}`).join(','));
      console.log(raw.id, 'promašen', missed.join(' '), '\n   ', log.slice(0, 8).join(' | '), '\n   ', near.join(' ; '));
    }
    return { ok: false, why: `zlatnih ${main.state.gold}/3` };
  }
  const [t0, t1] = M.LEVEL_TIME;
  if (main.state.time < t0 + 1 || main.state.time > t1 - 1) return { ok: false, why: 'trajanje', time: main.state.time };
  const weak = M.autoRun(level, { pull: 0.4 });
  if (weak.crash) return { ok: false, why: `pad (slab start) na s ${weak.crash.s}` };
  for (const sled of M.SLEDS.slice(1)) {
    const res = M.autoRun(level, { pull: 1, sled });
    if (res.crash) return { ok: false, why: `pad (${sled.id}) na s ${res.crash.s}` };
  }
  return { ok: true, time: main.state.time, kest: main.state.kest, level };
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
  const { w, i } = workerData;
  const W = WORLDS[w - 1];
  const why = {};
  for (let attempt = 0; attempt < 80; attempt++) {
    const seed = w * 100000 + i * 1000 + attempt;
    let scale = 1;
    for (let pass = 0; pass < 3; pass++) {
      const { raw, chestCode } = compose(W, i, seed, scale, M);
      const v = verify(raw, M);
      if (v.ok) {
        const fastDefault = v.level.fast;
        const fast = Math.max(fastDefault, r1(v.time * 1.06));
        if (fast > fastDefault) raw.fast = fast;
        parentPort.postMessage({ ok: true, w, i, seed, raw, chestCode, time: v.time, kest: v.kest, chestnuts: v.level.chestnutCount, why });
        return;
      }
      why[v.why.replace(/[0-9.]+/g, '#')] = (why[v.why.replace(/[0-9.]+/g, '#')] ?? 0) + 1;
      if (v.why !== 'trajanje') break;
      const target = 35 + 30 * (((w - 1) * 10 + i) / 49) + 1.5;
      scale *= target / v.time;
    }
  }
  parentPort.postMessage({ ok: false, w, i, why });
}

// ---------------------------------------------------------------- ispis

function emitLevel(res) {
  const { raw, chestCode, seed, time } = res;
  const o = [];
  const list = (arr, fn, per) => {
    const lines = [];
    for (let k = 0; k < arr.length; k += per) lines.push('      ' + arr.slice(k, k + per).map(fn).join(' '));
    return lines;
  };
  o.push('  {');
  o.push(`    // sjeme ${seed} · ${raw.finish - raw.start} m · autopilot ${time.toFixed(1).replace('.', ',')} s`);
  o.push(`    id: '${raw.id}',`);
  o.push(`    name: '${raw.name.replace(/'/g, "\\'")}',`);
  o.push(`    world: ${raw.world},`);
  o.push('    pieces: [');
  o.push(...list(raw.pieces, (p) => `[${p.join(', ')}],`, 6));
  o.push('    ],');
  o.push(`    start: ${raw.start},`);
  o.push(`    finish: ${raw.finish},`);
  if (raw.fast) o.push(`    fast: ${raw.fast},`);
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
  if (raw.ramps.length) o.push(`    ramps: [${raw.ramps.map((x) => `{ s: ${x.s}, x: ${x.x} }`).join(', ')}],`);
  if (raw.boosts.length) o.push(`    boosts: [${raw.boosts.map((x) => `{ s: ${x.s}, x: ${x.x} }`).join(', ')}],`);
  if (raw.pipes.length) o.push(`    pipes: [${raw.pipes.map((x) => `{ from: ${x.from}, to: ${x.to} }`).join(', ')}],`);
  if (raw.movers.length) {
    o.push('    movers: [');
    for (const m of raw.movers) o.push(`      { type: '${m.type}', s: ${m.s}, from: ${m.from}, to: ${m.to}, period: ${m.period}, offset: ${m.offset} },`);
    o.push('    ],');
  }
  o.push('    chestnuts: [');
  for (const c of chestCode) o.push(`      ${c},`);
  o.push('    ],');
  o.push(`    golden: [${raw.golden.map((g) => `{ s: ${g.s}, x: ${g.x}${g.y !== undefined ? `, y: ${g.y}` : ''} }`).join(', ')}],`);
  o.push('  },');
  return o.join('\n');
}

function emitWorld(W, results) {
  const helpers = ['line', 'arc', 'zig'].filter((h) => results.some((r) => r.chestCode.some((c) => c.startsWith(`...${h}(`))));
  return `import type { RawLevel } from '../logic/level';
import { ${helpers.join(', ')} } from './kit';

/**
 * Svijet ${W.n}: ${W.ime} (nivoi ${(W.n - 1) * 10 + 1}–${W.n * 10}). Složio ih je alat \`scripts/ludi-spust-nivoi.mjs\`
 * (sjeme je u komentaru), a autopilot je svaki prešao svakim sanjkalom. Smiju se ručno doraditi:
 * \`levels/svijet${W.n}.test.ts\` provjerava prolaze, doskoke, trajanje i da se može uzeti ★★★.
 */
export const ${W.konst}: RawLevel[] = [
${results.map(emitLevel).join('\n')}
];
`;
}

// ---------------------------------------------------------------- glavni dio

/** Pokreni `jobs` u radnicima (svaki posao svoj radnik, najviše jezgara − 1 odjednom). */
async function runPool(jobs, onMessage, onError) {
  let running = 0, next = 0;
  const cpus = Math.max(1, Math.min(os.cpus().length - 1, jobs.length));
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
  const worlds = only.length ? only : [1, 2, 3, 4, 5];
  const jobs = worlds.flatMap((w) => Array.from({ length: 10 }, (_, i) => ({ w, i })));
  const results = new Map();
  const failed = [];
  await runPool(
    jobs,
    (res) => {
      const tag = `${WORLDS[res.w - 1].key}-${String(res.i + 1).padStart(2, '0')}`;
      if (res.ok) {
        results.set(`${res.w}-${res.i}`, res);
        console.log(`✓ ${tag}  ${res.time.toFixed(1)} s, ${res.chestnuts} kestenova, ${res.raw.obstacles.length} prepreka (sjeme ${res.seed})`);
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
