import * as THREE from 'three';
import { BIJELO, K, T, TAMNO_DRVO, UGALJ, placer, type Batch, type Put, type Shapes } from './util3d';

/**
 * Zgrade i ukrasi okoline (low-poly, spajaju se u mreže po dijelovima staze). Lokalne koordinate:
 * +x je prema stazi okrenuta strana zgrade (`baseAt` s `flip` za lijevu stranu), naprijed je −z.
 */

export interface Chunk { lit: Batch; glow: Batch }

export const ZIDOVI = ['#f1ede4', '#ece4d4', '#e9dcc0', '#f3efe7', '#e4d6bd'];
export const KROVOVI = ['#5b3a26', '#6a412a', '#4e3324', '#8d4b2c'];
export const KAMEN_ZID = ['#d3c6b1', '#c8baa3', '#dccfbb', '#bfb39f'];
export const KAMEN_KROV = ['#6d6a66', '#5f5c59', '#77726b'];
const PROZOR = '#2a3444';
const SVJETLO = '#f4cf86';
const OLOVO = '#7d8992';

/** Napravi crtače zgrada za oblike `GEO`; `win` = koliki dio prozora svijetli. */
export function makeZgrade(GEO: Shapes, win: number) {
  const prozor = (lit: Put, glow: Put, r: () => number, x: number, y: number, z: number, w = 0.8, h = 0.95) => {
    lit(GEO.box, TAMNO_DRVO, x, y, z, 0.1, h, w);
    if (r() < win) glow(GEO.box, SVJETLO, x - 0.03, y, z, 0.1, h - 0.16, w - 0.16);
    else lit(GEO.box, PROZOR, x - 0.03, y, z, 0.1, h - 0.16, w - 0.16);
    lit(GEO.box, TAMNO_DRVO, x - 0.07, y, z, 0.04, h - 0.1, 0.06);
    lit(GEO.box, TAMNO_DRVO, x - 0.07, y, z, 0.04, 0.06, w - 0.1);
  };

  /** Bosanska kuća: kameni temelj, prizemlje, često sprat izbačen prema ulici i doksat, strm krov. */
  const kuca = (
    B: Chunk, base: THREE.Matrix4, r: () => number,
    opt: { w?: number; d?: number; two?: boolean; simple?: boolean; walls?: string[]; roofs?: string[] } = {},
  ) => {
    const lit = placer(B.lit, base), glow = placer(B.glow, base);
    const w = opt.w ?? 6 + r() * 3, d = opt.d ?? 5 + r() * 2, two = opt.two ?? r() < 0.72, simple = !!opt.simple;
    const walls = opt.walls ?? ZIDOVI, roofs = opt.roofs ?? KROVOVI;
    const wall = walls[(r() * walls.length) | 0], roofC = roofs[(r() * roofs.length) | 0];
    const h1 = 2.7, h2 = two ? 2.6 : 0;
    lit(GEO.box, '#a59f94', d / 2, -1.5, 0, d + 0.3, 4, w + 0.3);
    lit(GEO.box, wall, d / 2, 0.5 + h1 / 2, 0, d, h1, w);
    let top = 0.5 + h1, cx = d / 2, D = d, W = w;
    if (!simple) {
      lit(GEO.box, TAMNO_DRVO, -0.06, 1.5, (r() - 0.5) * (w - 2.4), 0.14, 2.0, 1.0);
      for (const z of [-w * 0.3, w * 0.3]) prozor(lit, glow, r, -0.06, 2.0, z);
    } else prozor(lit, glow, r, -0.06, 2.0, 0);
    if (two) {
      lit(GEO.box, TAMNO_DRVO, d / 2 - 0.3, top + 0.1, 0, d + 0.9, 0.2, w + 0.5);
      lit(GEO.box, wall, d / 2 - 0.3, top + 0.2 + h2 / 2, 0, d + 0.6, h2, w + 0.3);
      const yU = top + 0.2 + h2 / 2;
      if (!simple) {
        for (let z = -w / 2; z <= w / 2 + 0.01; z += w / 4) lit(GEO.box, TAMNO_DRVO, -0.62, yU, z, 0.06, h2, 0.14);
        if (r() < 0.6) {
          const dz = (r() - 0.5) * (w - 3.4), dw = 2.4;
          lit(GEO.box, wall, -0.98, yU + 0.1, dz, 0.76, h2 * 0.72, dw);
          lit(GEO.roof, roofC, -0.98, yU + 0.1 + h2 * 0.36, dz, 1.1, 0.5, dw + 0.4);
          lit(GEO.roof, BIJELO, -0.98, yU + 0.16 + h2 * 0.36, dz, 0.85, 0.44, dw + 0.1);
          for (const k of [-1, 0, 1]) prozor(lit, glow, r, -1.38, yU + 0.2, dz + k * 0.72, 0.55, 0.8);
          for (const k of [-1, 1]) lit(GEO.box, TAMNO_DRVO, -0.9, yU - h2 * 0.36 - 0.25, dz + k * 0.9, 0.1, 0.7, 0.12, 0, 0, -0.6);
          for (const z of [-w * 0.36, w * 0.36]) if (Math.abs(z - dz) > 2) prozor(lit, glow, r, -0.66, yU + 0.1, z);
        } else for (const z of [-w * 0.3, 0, w * 0.3]) prozor(lit, glow, r, -0.66, yU + 0.1, z);
      }
      top += 0.2 + h2;
      cx = d / 2 - 0.3;
      D = d + 0.6;
      W = w + 0.3;
    }
    const H = 2.6 + r() * 1.5;
    lit(GEO.roof, roofC, cx, top, 0, D + 1.5, H, W + 1.5);
    lit(GEO.roof, BIJELO, cx, top + 0.16, 0, D + 0.95, H - 0.12, W + 0.95);
    if (!simple) {
      const chx = cx + D * 0.18, chz = W * 0.2, chy = top + H * 0.42;
      lit(GEO.box, wall, chx, chy, chz, 0.5, 1.7, 0.5);
      lit(GEO.box, BIJELO, chx, chy + 0.9, chz, 0.72, 0.16, 0.72);
      lit(GEO.ball0, BIJELO, -0.5, 0.55, (r() - 0.5) * w, 1.3, 0.55, 2.4);
    }
  };

  const kapija = (B: Chunk, base: THREE.Matrix4, roofC: string) => {
    const lit = placer(B.lit, base);
    for (const z of [-1.35, 1.35]) {
      lit(GEO.box, TAMNO_DRVO, 0, 1.15, z, 0.3, 2.3, 0.3);
      lit(GEO.box, BIJELO, 0, 2.34, z, 0.36, 0.1, 0.36);
    }
    lit(GEO.box, '#6a4630', 0.05, 1.0, -0.6, 0.1, 1.9, 1.18);
    lit(GEO.box, '#6a4630', 0.05, 1.0, 0.6, 0.1, 1.9, 1.18);
    lit(GEO.box, TAMNO_DRVO, -0.02, 1.0, 0, 0.12, 1.9, 0.06);
    lit(GEO.roof, roofC, 0, 2.3, 0, 1.2, 0.9, 3.6);
    lit(GEO.roof, BIJELO, 0, 2.4, 0, 0.9, 0.8, 3.3);
  };

  /** Četinar u svjetskim koordinatama (x, y, z). */
  const cetinar = (B: Chunk, x: number, y: number, z: number, sc: number, r: () => number) => {
    B.lit.add(GEO.cyl5, '#4a3324', T(x, y + 0.6 * sc, z, 0, 0.35 * sc, 1.2 * sc, 0.35 * sc));
    const g = ['#2f5d4a', '#2a5443', '#356650'][(r() * 3) | 0], ry = r() * 3;
    for (let k = 0; k < 3; k++) {
      const yy = y + (1 + k * 1.2) * sc, rr = (2.1 - k * 0.55) * sc, hh = 2.3 * sc;
      B.lit.add(GEO.cone6, g, T(x, yy + hh / 2, z, ry + k, rr * 2, hh, rr * 2));
      B.lit.add(GEO.cone6, BIJELO, T(x, yy + hh / 2 + 0.38 * sc, z, ry + k, rr * 1.5, hh * 0.72, rr * 1.5));
    }
  };

  const vocka = (B: Chunk, base: THREE.Matrix4, r: () => number) => {
    const lit = placer(B.lit, base), c = '#4b3527';
    lit(GEO.cyl5, c, 0, 1.1, 0, 0.26, 2.2, 0.26);
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + r() * 0.6, lx = Math.cos(a) * 0.55, lz = Math.sin(a) * 0.55;
      lit(GEO.cyl5, c, lx, 2.6, lz, 0.12, 1.6, 0.12, -a, 0, 0.7);
      lit(GEO.ball0, BIJELO, lx * 2.1, 3.25, lz * 2.1, 0.55, 0.3, 0.55);
    }
    lit(GEO.ball0, BIJELO, 0, 2.3, 0, 0.6, 0.3, 0.6);
  };

  /** Ulična svjetiljka; `lantern` = stari lampion na drvenom stubu (bob-staza). */
  const lampa = (B: Chunk, base: THREE.Matrix4, lantern = false) => {
    const lit = placer(B.lit, base), glow = placer(B.glow, base), c = lantern ? TAMNO_DRVO : '#2c3440';
    lit(GEO.box, c, 0, 0.2, 0, 0.32, 0.4, 0.32);
    lit(GEO.cyl, c, 0, 1.9, 0, 0.13, 3.4, 0.13);
    lit(GEO.box, c, 0, 3.78, 0, 0.36, 0.5, 0.36);
    glow(GEO.box, lantern ? '#ffb45c' : SVJETLO, 0, 3.78, 0, 0.4, 0.36, 0.28);
    lit(GEO.roof, c, 0, 4.03, 0, 0.56, 0.34, 0.56);
    lit(GEO.roof, BIJELO, 0, 4.09, 0, 0.44, 0.26, 0.44);
    if (lantern) glow(GEO.ball0, '#f08c46', 0, 3.78, 0, 1.0, 0.8, 1.0);
  };

  /** Munara (džamija ima i kubetastu zgradu; samo munara stoji iza drugih kuća). */
  const munara = (lit: Put, mx: number, mz: number, zid = '#f3efe8') => {
    lit(GEO.box, '#cfc8bb', mx, 1.0, mz, 2.2, 3, 2.2);
    lit(GEO.cyl, zid, mx, 11, mz, 1.6, 18, 1.6);
    lit(GEO.cyl, zid, mx, 17.0, mz, 2.6, 0.5, 2.6);
    lit(GEO.cyl, '#cfc8bb', mx, 17.55, mz, 2.4, 0.6, 2.4);
    lit(GEO.cyl, zid, mx, 19.4, mz, 1.3, 3.2, 1.3);
    lit(GEO.cone, OLOVO, mx, 23.6, mz, 1.6, 5.2, 1.6);
    lit(GEO.ball, K.oker, mx, 26.4, mz, 0.35, 0.35, 0.35);
  };

  const dzamija = (B: Chunk, base: THREE.Matrix4) => {
    const lit = placer(B.lit, base), glow = placer(B.glow, base), zid = '#f3efe8';
    lit(GEO.box, '#a59f94', 5, -1, 0, 10.6, 4, 12.6);
    lit(GEO.box, zid, 5, 3.5, 0, 10, 7, 12);
    lit(GEO.roof, OLOVO, 5, 7, 0, 11.6, 4.2, 13.6);
    lit(GEO.roof, BIJELO, 5, 7.15, 0, 10.9, 4.0, 12.9);
    for (const z of [-3.6, 0, 3.6]) {
      lit(GEO.box, TAMNO_DRVO, -0.06, 4.4, z, 0.12, 2.2, 1.1);
      glow(GEO.box, SVJETLO, -0.1, 4.35, z, 0.1, 1.8, 0.8);
    }
    lit(GEO.box, zid, -1.2, 1.9, 0, 2.4, 0.25, 6.4);
    for (const z of [-2.9, -1, 1, 2.9]) lit(GEO.cyl, zid, -2.2, 1.4, z, 0.35, 2.8, 0.35);
    lit(GEO.roof, OLOVO, -1.2, 2.0, 0, 2.8, 1.1, 7.0);
    lit(GEO.roof, BIJELO, -1.2, 2.1, 0, 2.4, 1.0, 6.6);
    munara(lit, 1.4, 7.4, zid);
  };

  /** Čaršijski dućan: niska radnja s drvenim kapcima (gornji podignut kao strešica) i krovom od ćeramide. */
  const ducan = (B: Chunk, base: THREE.Matrix4, r: () => number, w: number) => {
    const lit = placer(B.lit, base), glow = placer(B.glow, base);
    const wall = ZIDOVI[(r() * ZIDOVI.length) | 0], d = 4.2, h = 3.0;
    lit(GEO.box, '#a59f94', d / 2, -1.2, 0, d + 0.2, 3, w + 0.2);
    lit(GEO.box, wall, d / 2, h / 2, 0, d, h, w);
    const drvo = r() < 0.5 ? '#6a4630' : '#7a5236';
    lit(GEO.box, TAMNO_DRVO, -0.05, 1.35, 0, 0.1, 2.3, w - 0.5);
    if (r() < 0.75) {
      // otvoren dućan: donji kapak spušten kao tezga, gornji podignut, unutra svjetlo
      glow(GEO.box, '#e9c98d', -0.08, 1.5, 0, 0.08, 1.4, w - 0.9);
      lit(GEO.box, drvo, -0.55, 0.85, 0, 1.0, 0.1, w - 0.6);
      lit(GEO.box, drvo, -0.6, 2.55, 0, 1.2, 0.08, w - 0.5, 0, 0, -0.35);
      lit(GEO.box, BIJELO, -0.6, 2.62, 0, 1.15, 0.06, w - 0.6, 0, 0, -0.35);
      for (let z = -w / 2 + 0.7; z < w / 2 - 0.5; z += 0.6) lit(GEO.box, ['#c06b2c', '#d3a23a', '#7d1f2c', '#8a8f96'][(r() * 4) | 0], -0.62, 1.0, z, 0.3, 0.2, 0.3);
    } else {
      for (let y = 0.45; y < 2.4; y += 0.32) lit(GEO.box, drvo, -0.1, y, 0, 0.08, 0.26, w - 0.6);
    }
    const roofC = KROVOVI[3];
    lit(GEO.roof, roofC, d / 2, h, 0, d + 1.6, 1.3, w + 1.0);
    lit(GEO.roof, BIJELO, d / 2, h + 0.12, 0, d + 1.1, 1.2, w + 0.5);
    if (r() < 0.3) prozor(lit, glow, r, d + 0.06, 2.0, 0);
  };

  /** Zgrada s olovnim kubetom (han, bezistan) iza dućana. */
  const kubeta = (B: Chunk, base: THREE.Matrix4, r: () => number) => {
    const lit = placer(B.lit, base), glow = placer(B.glow, base);
    const n = 1 + ((r() * 3) | 0), w = 6 * n;
    lit(GEO.box, '#a59f94', 3, -1.5, 0, 6.4, 4, w + 0.4);
    lit(GEO.box, '#e8dfcf', 3, 2.2, 0, 6, 4.4, w);
    for (let k = 0; k < n; k++) {
      const z = -w / 2 + 3 + k * 6;
      lit(GEO.cyl, '#e8dfcf', 3, 4.7, z, 4.6, 0.8, 4.6);
      lit(GEO.ball, OLOVO, 3, 5.1, z, 4.6, 3.2, 4.6);
      lit(GEO.ball, BIJELO, 3, 5.35, z, 3.4, 2.6, 3.4);
      lit(GEO.ball, K.oker, 3, 6.8, z, 0.3, 0.5, 0.3);
      prozor(lit, glow, r, -0.06, 2.2, z, 0.9, 1.3);
    }
  };

  /** Sahat-kula: visoka kamena kula sa satom i piramidalnim krovom. */
  const kula = (B: Chunk, base: THREE.Matrix4) => {
    const lit = placer(B.lit, base), glow = placer(B.glow, base), kamen = '#cdbfa8';
    lit(GEO.box, kamen, 0, 7, 0, 3.4, 18, 3.4);
    lit(GEO.box, '#bfb29d', 0, 15.4, 0, 3.8, 0.4, 3.8);
    lit(GEO.box, kamen, 0, 17.2, 0, 3.2, 3.2, 3.2);
    // sat prema stazi (−x) i prema Pahuljku koji dolazi (+z)
    for (const [x, z] of [[-1.62, 0], [0, 1.62]]) {
      glow(GEO.cyl, '#f3ead2', x, 17.2, z, 1.9, 0.08, 1.9, 0, x ? 0 : Math.PI / 2, x ? Math.PI / 2 : 0);
      lit(GEO.box, UGALJ, x - (x ? 0.06 : 0), 17.4, z + (z ? 0.06 : 0), x ? 0.04 : 0.1, 0.7, x ? 0.1 : 0.04);
    }
    lit(GEO.roof, OLOVO, 0, 18.8, 0, 4.4, 3.6, 4.4);
    lit(GEO.roof, BIJELO, 0, 18.95, 0, 3.6, 3.2, 3.6);
  };

  /** Česma: kamena ograda oko korita, stub s lulama i malim krovom. */
  const cesma = (B: Chunk, base: THREE.Matrix4) => {
    const lit = placer(B.lit, base), kamen = '#d6cbb8';
    lit(GEO.box, kamen, 0, 0.35, 0, 2.2, 0.7, 2.6);
    lit(GEO.box, '#9fc3d3', 0, 0.66, 0, 1.8, 0.06, 2.2);
    lit(GEO.box, kamen, 0.9, 1.4, 0, 0.5, 2.8, 1.0);
    for (const z of [-0.25, 0.25]) lit(GEO.cyl5, K.bakar, 0.55, 1.2, z, 0.08, 0.5, 0.08, 0, 0, Math.PI / 2);
    lit(GEO.roof, OLOVO, 0.9, 2.8, 0, 1.0, 0.7, 1.4);
    lit(GEO.roof, BIJELO, 0.9, 2.86, 0, 0.8, 0.62, 1.2);
  };

  /** Jato golubova na snijegu. */
  const golubovi = (B: Chunk, base: THREE.Matrix4, r: () => number) => {
    const lit = placer(B.lit, base);
    const n = 4 + ((r() * 5) | 0);
    for (let k = 0; k < n; k++) {
      const x = (r() - 0.5) * 2.4, z = (r() - 0.5) * 2.4, ry = r() * 6;
      lit(GEO.ball0, r() < 0.3 ? '#9aa0a6' : '#7d848c', x, 0.17, z, 0.26, 0.22, 0.38, ry);
      lit(GEO.ball0, '#5f666e', x + Math.sin(ry) * -0.16, 0.32, z + Math.cos(ry) * -0.16, 0.14, 0.14, 0.14, ry);
    }
  };

  /** Kamena kuća (Hercegovina): kameni zidovi, krov od kamenih ploča. */
  const kamenaKuca = (B: Chunk, base: THREE.Matrix4, r: () => number, opt: { simple?: boolean; w?: number } = {}) =>
    kuca(B, base, r, { ...opt, walls: KAMEN_ZID, roofs: KAMEN_KROV, two: r() < 0.55 });

  /**
   * Kameni most s jednim visokim lukom preko rijeke; `span` = raspon (m, uz lokalnu x os), `y0` = visina
   * leda rijeke, `yb` = visina obala.
   */
  const most = (B: Chunk, base: THREE.Matrix4, span: number, y0: number, yb: number) => {
    const lit = placer(B.lit, base), kamen = '#cdbfa8', tamni = '#b4a690';
    const n = 18, rise = 7.5;
    const yAt = (x: number) => yb + 1.2 + rise * (1 - (x / (span / 2)) ** 2) * 0.55;
    for (let k = 0; k < n; k++) {
      const x0 = -span / 2 + (k * span) / n, x1 = x0 + span / n, xm = (x0 + x1) / 2;
      const ya = yAt(x0), yb2 = yAt(x1), ym = (ya + yb2) / 2, slope = Math.atan2(yb2 - ya, x1 - x0);
      const L = Math.hypot(x1 - x0, yb2 - ya) + 0.05;
      lit(GEO.box, kamen, xm, ym, 0, L, 0.7, 4.2, 0, 0, slope);
      lit(GEO.box, BIJELO, xm, ym + 0.38, 0, L, 0.08, 3.4, 0, 0, slope);
      for (const z of [-2.0, 2.0]) lit(GEO.box, tamni, xm, ym + 0.75, z, L, 0.8, 0.3, 0, 0, slope);
      // luk ispod: od leda rijeke se penje do tjemena
      const t = Math.abs(xm) / (span / 2);
      const ya2 = y0 + (ym - 1.2 - y0) * Math.sqrt(Math.max(0, 1 - t * t));
      lit(GEO.box, tamni, xm, ya2, 0, span / n + 0.05, 0.6, 3.9);
    }
    for (const sx of [-1, 1]) {
      lit(GEO.box, kamen, sx * (span / 2 + 1.5), (y0 + yb) / 2 + 0.5, 0, 3.4, yb - y0 + 3.2, 5.2);
      // kula na kraju mosta
      lit(GEO.box, kamen, sx * (span / 2 + 4.2), yb + 3.6, 3.6, 3.6, 7.2, 3.6);
      lit(GEO.roof, KAMEN_KROV[0], sx * (span / 2 + 4.2), yb + 7.2, 3.6, 4.4, 2.0, 4.4);
      lit(GEO.roof, BIJELO, sx * (span / 2 + 4.2), yb + 7.32, 3.6, 3.7, 1.8, 3.7);
    }
  };

  /** Vikendica: drvena kuća na „A“ s krovom do zemlje. */
  const vikendica = (B: Chunk, base: THREE.Matrix4, r: () => number) => {
    const lit = placer(B.lit, base), glow = placer(B.glow, base);
    const drvo = ['#7a4e2d', '#6a412a', '#8a5a36'][(r() * 3) | 0], w = 5 + r() * 2;
    lit(GEO.box, '#8a8f96', 2.5, -0.8, 0, 5.4, 2, w + 0.4);
    lit(GEO.box, drvo, 2.5, 0.9, 0, 4.6, 1.8, w);
    lit(GEO.roof, '#3a2a20', 2.5, 0.4, 0, 6.6, 5.4, w + 1.2);
    lit(GEO.roof, BIJELO, 2.5, 0.55, 0, 6.0, 5.2, w + 0.7);
    lit(GEO.box, drvo, -0.2, 2.2, 0, 0.1, 2.6, 2.2);
    glow(GEO.box, SVJETLO, -0.26, 2.0, 0, 0.08, 1.4, 1.2);
    lit(GEO.box, TAMNO_DRVO, -0.3, 2.0, 0, 0.06, 1.5, 0.08);
    lit(GEO.box, '#8a8f96', 3.4, 4.6, w * 0.25, 0.5, 1.4, 0.5);
  };

  /** Stub žičare (čelična rešetka kao stub s prečkom). */
  const stubZicare = (B: Chunk, base: THREE.Matrix4, h: number) => {
    const lit = placer(B.lit, base), c = '#5b6470';
    lit(GEO.box, '#8a8f96', 0, 0.3, 0, 2, 0.6, 2);
    for (const [x, z] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) lit(GEO.box, c, x, h / 2, z, 0.16, h, 0.16);
    for (let y = 2; y < h; y += 2.5) lit(GEO.box, c, 0, y, 0, 0.95, 0.1, 0.95);
    lit(GEO.box, c, 0, h, 0, 0.3, 0.3, 4.2);
    lit(GEO.box, K.bordo, 0, h + 0.4, 0, 0.5, 0.5, 0.5);
  };

  return {
    prozor, kuca, kapija, cetinar, vocka, lampa, munara, dzamija, ducan, kubeta, kula, cesma, golubovi,
    kamenaKuca, most, vikendica, stubZicare,
  };
}
export type Zgrade = ReturnType<typeof makeZgrade>;

