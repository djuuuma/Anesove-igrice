import * as THREE from 'three';
import { DS, S_MIN } from '../logic/constants';
import type { Level } from '../logic/level';
import type { Track } from '../logic/track';
import { snjesko } from './models';
import { BIJELO, T, TAMNO_DRVO, placer, rng, type Shapes } from './util3d';
import { KROVOVI, type Chunk, type Zgrade } from './zgrade';

/**
 * Okolina staze po svijetu (plan §4): mahala, čaršija, stari most s rijekom, planina sa šumom i
 * žičarom, stara betonska bob-staza. Sve ide u mreže po dijelovima staze (`chunk`).
 */

export interface EnvCtx {
  level: Level;
  TR: Track;
  ground: (u: number, s: number) => number;
  GEO: Shapes;
  Z: Zgrade;
  chunk(s: number): Chunk;
  baseAt(s: number, u: number, h: number, flip?: boolean, tilt?: boolean, sc?: number): THREE.Matrix4;
  maxGround(u: number, s: number, w: number, d: number): number;
  wpos(s: number, u: number, h: number, v?: THREE.Vector3): THREE.Vector3;
  /** Na poprečnoj ulici (i `pad` m oko nje) nema zgrada ni ograda. */
  onStreet(s: number, pad?: number): boolean;
  /** Ćilimi prebačeni preko ograde (crta ih world.ts). */
  rugs: { s: number; side: number }[];
}

export function buildEnvironment(c: EnvCtx): void {
  if (c.level.world === 2) carsija(c);
  else if (c.level.world === 3) stariMost(c);
  else if (c.level.world === 4) planina(c);
  else if (c.level.world === 5) bobStaza(c);
  else mahala(c);
}

/** Koliko je staza duža od probnog nivoa (za gustinu stvari na brdima). */
const lengthK = (c: EnvCtx) => (c.TR.end - S_MIN) / 960;

type FenceStyle = 'plot' | 'zid' | 'kamen' | 'beton';

/** Ograda uz stazu na bočnom pomaku `u` (po komadima od DS m); `style(s)` bira izgled ili `null` = bez ograde. */
function fence(c: EnvCtx, side: number, uAbs: number, style: (s: number) => FenceStyle | null, r: () => number) {
  const { GEO, ground } = c;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), gq = new THREE.Vector3();
  const graf = ['#b8473b', '#d3a23a', '#3a8f8f', '#7c5a9e', '#4f8a5b', '#c06b2c', '#e9e1d2'];
  let tag = 0, tagC = graf[0];
  for (let s = S_MIN; s < c.TR.end - DS; s += DS) {
    const st = style(s + 1);
    if (!st || c.onStreet(s + 1, -1)) continue;
    const u = side * uAbs, B = c.chunk(s);
    c.wpos(s, u, ground(u, s), a);
    c.wpos(s + DS, u, ground(u, s + DS), b);
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz);
    const ry = Math.atan2(dx, dz), rx = -Math.asin(dy / L);
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, mz = (a.z + b.z) / 2;
    if (st === 'zid' || st === 'kamen') {
      const cz = st === 'zid' ? '#d9d2c5' : '#c4b69f';
      B.lit.add(GEO.box, cz, T(mx, my + 0.55, mz, ry, 0.5, 1.3, L + 0.02, rx));
      B.lit.add(GEO.box, BIJELO, T(mx, my + 1.26, mz, ry, 0.62, 0.16, L + 0.04, rx));
    } else if (st === 'beton') {
      B.lit.add(GEO.box, '#8f9599', T(mx, my + 0.7, mz, ry, 0.5, 1.6, L + 0.02, rx));
      B.lit.add(GEO.box, BIJELO, T(mx, my + 1.55, mz, ry, 0.6, 0.12, L + 0.04, rx));
      // grafiti na strani prema stazi
      if (tag <= 0 && r() < 0.18) {
        tag = 2 + ((r() * 4) | 0);
        tagC = graf[(r() * graf.length) | 0];
      }
      if (tag > 0) {
        tag--;
        const h = 0.5 + r() * 0.5, q = c.wpos(s + 1, side * (uAbs - 0.27), ground(side * uAbs, s + 1) + 0.35 + h / 2, gq);
        B.lit.add(GEO.box, tagC, T(q.x, q.y, q.z, ry, 0.02, h, L * (0.6 + r() * 0.4), rx));
      }
    } else {
      B.lit.add(GEO.box, TAMNO_DRVO, T(a.x, a.y + 0.6, a.z, ry, 0.13, 1.35, 0.13));
      for (const k of [-0.25, 0.25]) {
        B.lit.add(GEO.box, k < 0 ? '#8a6040' : '#7c5536', T(mx + dx * k, my + dy * k + 0.62, mz + dz * k, ry, 0.05, 1.0 + (r() - 0.5) * 0.12, L / 2 - 0.06, rx));
      }
      B.lit.add(GEO.box, BIJELO, T(mx, my + 1.17, mz, ry, 0.14, 0.07, L, rx));
      if (r() < 0.03 && s > c.level.start + 20) c.rugs.push({ s: s + 1, side });
    }
  }
}

/** Kuće i četinari na brdima (dalje od staze). `minU(side)` = najmanji bočni pomak na toj strani. */
function hills(
  c: EnvCtx, r: () => number,
  o: { houses: number; trees: number; minU?: (side: number) => number; skip?: (s: number, u: number) => boolean; stone?: boolean },
) {
  const { TR, Z } = c, k = lengthK(c);
  const minU = o.minU ?? (() => 24);
  for (let n = 0; n < o.houses * k; n++) {
    const s = S_MIN + r() * (TR.end - S_MIN), side = r() < 0.5 ? -1 : 1, u = side * (minU(side) + r() * 26);
    if (c.onStreet(s, 5) || o.skip?.(s, u)) continue;
    const base = c.baseAt(s, u, c.maxGround(u, s, 6, 6), side < 0, false, 0.85);
    if (o.stone) Z.kamenaKuca(c.chunk(s), base, r, { simple: true, w: 5 + r() * 2.5 });
    else Z.kuca(c.chunk(s), base, r, { simple: true, w: 5 + r() * 2.5, d: 5 + r() });
  }
  const p = new THREE.Vector3();
  for (let n = 0; n < o.trees * k; n++) {
    const s = S_MIN + r() * (TR.end - S_MIN), side = r() < 0.5 ? -1 : 1;
    const u = side * (minU(side) - 3 + Math.pow(r(), 0.8) * 56);
    if (c.onStreet(s, 4) || o.skip?.(s, u)) continue;
    c.wpos(s, u, c.ground(u, s), p);
    Z.cetinar(c.chunk(s), p.x, p.y - 0.3, p.z, 0.8 + r() * 0.7, r);
  }
}

/** Snješkovi u avlijama (ukras, nisu prepreke). */
function snjeskovi(c: EnvCtx, n: number, u: number) {
  const { level } = c, step = (level.finish - level.start) / n;
  for (let k = 0; k < n; k++) {
    const s = level.start + 50 + k * step, uu = (k % 2 ? -1 : 1) * u;
    if (c.onStreet(s, 2)) continue;
    snjesko(placer(c.chunk(s).lit, c.baseAt(s, uu, c.ground(uu, s), uu < 0)), c.GEO, 0.9);
  }
}

function lamps(c: EnvCtx, every: number, u: number, lantern = false) {
  for (let s = 22, k = 0; s < c.TR.end - 20; s += every, k++) {
    const side = k % 2 ? 1 : -1, uu = side * u;
    if (c.onStreet(s, 1)) continue;
    c.Z.lampa(c.chunk(s), c.baseAt(s, uu, c.ground(uu, s), side < 0), lantern);
  }
}

// ---------------------------------------------------------------- 1 mahala

function mahala(c: EnvCtx) {
  const { level, TR, Z, ground } = c;
  const r = rng(2024);
  const gates: Record<string, number[]> = { '-1': [], '1': [] };
  const mosqueS = Math.round(level.start + (level.finish - level.start) * 0.6);
  for (const side of [-1, 1]) {
    let s = -28 + r() * 6;
    while (s < TR.end - 12) {
      const w = 6 + r() * 3.2, sc = s + w / 2;
      if (c.onStreet(sc, w / 2 + 1)) {
        s += w + 1.6;
        continue;
      }
      if (r() < 0.13) {
        const u = side * (11 + r() * 3);
        Z.vocka(c.chunk(sc), c.baseAt(sc, u, ground(u, sc)), r);
        s += 7 + r() * 4;
        continue;
      }
      const u = side * (11.6 + r() * 3.8);
      const yb = c.maxGround(u, sc, w, 7);
      const roofC = KROVOVI[(r() * KROVOVI.length) | 0];
      Z.kuca(c.chunk(sc), c.baseAt(sc, u, yb, side < 0), r, { w });
      if (r() < 0.5 && sc > level.start + 14) {
        const gs = sc + (r() - 0.5) * w * 0.4, gu = side * 8.9;
        Z.kapija(c.chunk(gs), c.baseAt(gs, gu, ground(gu, gs), side < 0), roofC);
        gates[side].push(gs);
      }
      if (r() < 0.25) {
        const vs = sc + (r() < 0.5 ? -1 : 1) * (w / 2 + 0.6), vu = side * (10.4 + r());
        Z.vocka(c.chunk(vs), c.baseAt(vs, vu, ground(vu, vs)), r);
      }
      s += w + 1.6 + r() * 5;
    }
  }
  for (const side of [-1, 1]) {
    let style: FenceStyle = 'plot', left = 0;
    fence(c, side, 8.9, (s) => {
      if (left <= 0) {
        style = r() < 0.55 ? 'plot' : 'zid';
        left = 20 + r() * 40;
      }
      left -= DS;
      return gates[side].some((g) => Math.abs(g - s) < 2.4) ? null : style;
    }, r);
  }
  lamps(c, 38, 7.9);
  Z.dzamija(c.chunk(mosqueS), c.baseAt(mosqueS, 26, c.maxGround(26, mosqueS, 13, 11), false));
  hills(c, r, { houses: 80, trees: 520, minU: () => 24, skip: (s, u) => Math.abs(s - mosqueS) < 24 && u > 0 && u < 44 });
  snjeskovi(c, 5, 10.3);
}

// ---------------------------------------------------------------- 2 čaršija

function carsija(c: EnvCtx) {
  const { level, TR, Z, ground } = c;
  const r = rng(3033);
  const L = level.finish - level.start;
  const kulaS = Math.round(level.start + L * 0.35), mosqueS = Math.round(level.start + L * 0.7);
  for (const side of [-1, 1]) {
    let s = -26 + r() * 4;
    while (s < TR.end - 8) {
      const w = 4 + r() * 2.2, sc = s + w / 2;
      if (c.onStreet(sc, w / 2 + 1)) {
        s += w + 1;
        continue;
      }
      const u = side * (10.4 + r() * 0.6);
      Z.ducan(c.chunk(sc), c.baseAt(sc, u, c.maxGround(u, sc, w, 4.5), side < 0), r, w);
      if (r() < 0.08 && sc > level.start + 20) {
        const cu = side * 9.2;
        Z.cesma(c.chunk(sc), c.baseAt(sc, cu, ground(cu, sc), side < 0));
      }
      if (r() < 0.22) {
        const gu = side * (8.6 + r());
        Z.golubovi(c.chunk(sc), c.baseAt(sc, gu, ground(gu, sc)), r);
      }
      s += w + 0.3 + r() * 1.2;
    }
    // drugi red: hanovi s kubetima i kuće
    let s2 = -20 + r() * 20;
    while (s2 < TR.end - 12) {
      const u = side * (17.5 + r() * 3);
      if (!c.onStreet(s2, 8) && Math.abs(s2 - kulaS) > 10 && Math.abs(s2 - mosqueS) > 18) {
        const base = c.baseAt(s2, u, c.maxGround(u, s2, 12, 7), side < 0);
        if (r() < 0.35) Z.kubeta(c.chunk(s2), base, r);
        else Z.kuca(c.chunk(s2), base, r, { simple: r() < 0.5 });
      }
      s2 += 10 + r() * 9;
    }
  }
  Z.kula(c.chunk(kulaS), c.baseAt(kulaS, 16, c.maxGround(16, kulaS, 4, 4), false));
  Z.dzamija(c.chunk(mosqueS), c.baseAt(mosqueS, -27, c.maxGround(-27, mosqueS, 13, 11), true));
  lamps(c, 30, 8.0);
  hills(c, r, { houses: 110, trees: 300, minU: () => 30 });
}

// ---------------------------------------------------------------- 3 stari most

/** Rijeka pod ledom teče lijevo od staze: od u = −16 do −38 (vidi `makeGround`). */
export const RIVER = { from: -38, to: -16, bed: -3 };

function stariMost(c: EnvCtx) {
  const { level, TR, Z, ground } = c;
  const r = rng(4044);
  // desna strana: kamene kuće i avlijski zidovi
  let s = -28 + r() * 6;
  while (s < TR.end - 12) {
    const w = 6 + r() * 3, sc = s + w / 2;
    if (c.onStreet(sc, w / 2 + 1)) {
      s += w + 1.6;
      continue;
    }
    if (r() < 0.18) Z.vocka(c.chunk(sc), c.baseAt(sc, 11 + r() * 3, ground(11, sc)), r);
    else Z.kamenaKuca(c.chunk(sc), c.baseAt(sc, 11.6 + r() * 3.5, c.maxGround(12, sc, w, 7)), r, { w });
    s += w + 2 + r() * 5;
  }
  fence(c, 1, 8.9, () => 'kamen', r);
  // lijevo: kameni zid uz obalu, a preko rijeke kamene kuće okrenute prema stazi
  fence(c, -1, 9.2, (s) => (Math.floor(s / 30) % 3 === 2 ? null : 'kamen'), r);
  s = -20;
  while (s < TR.end - 12) {
    const w = 6 + r() * 3, sc = s + w / 2, u = -(43 + r() * 4);
    if (!c.onStreet(sc, 6)) Z.kamenaKuca(c.chunk(sc), c.baseAt(sc, u, c.maxGround(u, sc, w, 7), true), r, { w, simple: r() < 0.5 });
    s += w + 2 + r() * 8;
  }
  // mostovi preko rijeke i munara na drugoj obali
  const L = level.finish - level.start;
  for (const t of [0.22, 0.55, 0.86]) {
    const ms = Math.round(level.start + L * t);
    if (c.onStreet(ms, 10)) continue;
    const mid = (RIVER.from + RIVER.to) / 2, span = RIVER.to - RIVER.from + 2;
    const y0 = ground(mid, ms), yb = Math.max(ground(RIVER.to + 3, ms), ground(RIVER.from - 3, ms));
    Z.most(c.chunk(ms), c.baseAt(ms, mid, 0), span, y0, yb);
  }
  const ms = Math.round(level.start + L * 0.4);
  Z.munara(placer(c.chunk(ms).lit, c.baseAt(ms, -52, c.maxGround(-52, ms, 3, 3), true)), 0, 0);
  lamps(c, 42, 7.9);
  hills(c, r, { houses: 70, trees: 260, stone: true, minU: (side) => (side < 0 ? 52 : 24) });
}

// ---------------------------------------------------------------- 4 planina

function planina(c: EnvCtx) {
  const { level, TR, Z, ground } = c;
  const r = rng(5055);
  const p = new THREE.Vector3();
  const cabins: number[] = [];
  for (let s = 40 + r() * 60; s < TR.end - 20; s += 70 + r() * 70) cabins.push(s);
  // gusta šuma uz stazu
  for (const side of [-1, 1]) {
    for (let s = S_MIN; s < TR.end - 4; s += 3.5 + r() * 4) {
      if (c.onStreet(s, 3) || cabins.some((x) => Math.abs(x - s) < 9)) continue;
      const u = side * (10.5 + r() * 12);
      c.wpos(s, u, ground(u, s), p);
      Z.cetinar(c.chunk(s), p.x, p.y - 0.3, p.z, 0.75 + r() * 0.6, r);
    }
  }
  cabins.forEach((s, k) => {
    const side = k % 2 ? 1 : -1, u = side * (13 + r() * 3);
    Z.vikendica(c.chunk(s), c.baseAt(s, u, c.maxGround(u, s, 7, 6), side < 0), r);
  });
  // žičara preko staze: dva stuba, uže i kabine
  const L = level.finish - level.start;
  for (const t of [0.3, 0.72]) {
    const s = Math.round(level.start + L * t), H = 16;
    const A = c.wpos(s, -26, ground(-26, s) + H), B = c.wpos(s, 26, ground(26, s) + H);
    for (const u of [-26, 26]) Z.stubZicare(c.chunk(s), c.baseAt(s, u, ground(u, s), u < 0), H);
    const ch = c.chunk(s);
    for (const dz of [-1.8, 1.8]) {
      const a = A.clone(), b = B.clone();
      const f = c.baseAt(s, 0, 0);
      const off = new THREE.Vector3(0, 0, dz).applyMatrix4(f).sub(new THREE.Vector3().setFromMatrixPosition(f));
      a.add(off);
      b.add(off);
      const d = b.clone().sub(a), len = d.length();
      ch.lit.add(c.GEO.box, '#2b2f36', T((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, Math.atan2(d.x, d.z), 0.07, 0.07, len, -Math.asin(d.y / len)));
      for (const k of dz < 0 ? [0.28, 0.7] : [0.5]) {
        const q = a.clone().lerp(b, k);
        ch.lit.add(c.GEO.box, '#2b2f36', T(q.x, q.y - 1.1, q.z, 0, 0.06, 2.2, 0.06));
        ch.lit.add(c.GEO.box, '#7d1f2c', T(q.x, q.y - 3.0, q.z, Math.atan2(d.x, d.z), 1.6, 1.8, 1.6));
        ch.glow.add(c.GEO.box, '#f4cf86', T(q.x, q.y - 2.8, q.z, Math.atan2(d.x, d.z), 1.64, 0.6, 1.2));
        ch.lit.add(c.GEO.box, BIJELO, T(q.x, q.y - 2.06, q.z, Math.atan2(d.x, d.z), 1.7, 0.12, 1.7));
      }
    }
  }
  fence(c, -1, 9.2, (s) => (Math.floor(s / 50) % 4 === 1 ? 'plot' : null), r);
  fence(c, 1, 9.2, (s) => (Math.floor(s / 50) % 4 === 3 ? 'plot' : null), r);
  hills(c, r, { houses: 0, trees: 700, minU: () => 26 });
  snjeskovi(c, 4, 9.8);
}

// ---------------------------------------------------------------- 5 bob-staza

function bobStaza(c: EnvCtx) {
  const { TR, Z, ground } = c;
  const r = rng(6066);
  const p = new THREE.Vector3();
  for (const side of [-1, 1]) fence(c, side, 7.7, () => 'beton', r);
  lamps(c, 26, 8.6, true);
  for (const side of [-1, 1]) {
    for (let s = S_MIN; s < TR.end - 4; s += 4 + r() * 5) {
      if (c.onStreet(s, 3)) continue;
      const u = side * (11 + r() * 14);
      c.wpos(s, u, ground(u, s), p);
      Z.cetinar(c.chunk(s), p.x, p.y - 0.3, p.z, 0.8 + r() * 0.7, r);
    }
  }
  hills(c, r, { houses: 0, trees: 600, minU: () => 28 });
}
