/**
 * Grad iz mape: tlo, ulice, Miljacka, put od kaldrme s ivičnjacima, mostovi, zgrade s krovovima
 * od crijepa, bogomolje, fenjeri i drveće. Sve nepokretno je spojeno u malo velikih mreža.
 * Preneseno iz pregleda mapa (`scripts/cuvari-carsije/pregled-mapa-dio.js`).
 */
import * as THREE from 'three';
import type { Mapa, Tacka } from '../maps/types';
import { M, T, hsh, mesh, rnd } from './kit';
import { kaoGrupa, spoji } from './spoji';
import { ukrasSebilj } from './tornjevi';

type P3 = [number, number, number];
interface Buf { p: number[]; n: number[]; uv: number[]; c: number[] }

const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const nrm = (a: P3): P3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const buf = (): Buf => ({ p: [], n: [], uv: [], c: [] });
type UV = [number, number];

function tri(B: Buf, a: P3, b: P3, c: P3, ua: UV, ub: UV, uc: UV, col: THREE.Color, nExp?: P3) {
  let n = cross(sub(b, a), sub(c, a));
  if (nExp && dot(n, nExp) < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; n = cross(sub(b, a), sub(c, a)); }
  n = nrm(n);
  B.p.push(...a, ...b, ...c); B.n.push(...n, ...n, ...n); B.uv.push(...ua, ...ub, ...uc);
  B.c.push(col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b);
}
function quad(B: Buf, a: P3, b: P3, c: P3, d: P3, uva: UV, uvb: UV, uvc: UV, uvd: UV, col: THREE.Color, nExp?: P3) {
  tri(B, a, b, c, uva, uvb, uvc, col, nExp); tri(B, a, c, d, uva, uvc, uvd, col, nExp);
}
function toGeo(B: Buf) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3));
  return g;
}
const WALLC = ['#efe7da', '#e9dcc4', '#e2cfab', '#dcd7cf', '#e6c9b0', '#f3eee6', '#d9c7a5', '#e8d8bd'].map((c) => new THREE.Color(c));
const ROOFC = ['#bb5730', '#a94a2b', '#c4683d', '#9c4a33', '#b25b39', '#b04e2c'].map((c) => new THREE.Color(c));
const FLATC = new THREE.Color('#b9b3a8'), CHIMC = new THREE.Color('#9a5a42'), CHIMT = new THREE.Color('#6d4030');

function polyArea(p: Tacka[]) { let a = 0; for (let i = 0; i < p.length; i++) { const [x1, z1] = p[i], [x2, z2] = p[(i + 1) % p.length]; a += x1 * z2 - x2 * z1; } return a / 2; }
function cleanPoly(p: Tacka[]): Tacka[] {
  let q = p.slice();
  for (let pass = 0; pass < 3; pass++) {
    const o: Tacka[] = [];
    for (let i = 0; i < q.length; i++) {
      const a = o.length ? o[o.length - 1] : q[q.length - 1], b = q[i], c = q[(i + 1) % q.length];
      const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
      const crs = ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) / ((l1 * l2) || 1);
      if (l1 < 0.9 || Math.abs(crs) < 0.12) continue;
      o.push(b);
    }
    if (o.length < 3) return p;
    q = o;
  }
  return q;
}
function inset(p: Tacka[], d: number): Tacka[] {
  const n = p.length, o: Tacka[] = [];
  for (let i = 0; i < n; i++) {
    const a = p[(i - 1 + n) % n], b = p[i], c = p[(i + 1) % n];
    const e1 = nrm([b[0] - a[0], 0, b[1] - a[1]]), e2 = nrm([c[0] - b[0], 0, c[1] - b[1]]);
    const n1 = [-e1[2], e1[0]], n2 = [-e2[2], e2[0]];
    let mx = n1[0] + n2[0], mz = n1[1] + n2[1]; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
    const k = Math.min(3, 1 / Math.max(0.2, mx * n1[0] + mz * n1[1]));
    o.push([b[0] + mx * d * k, b[1] + mz * d * k]);
  }
  return o;
}
const inP = (x: number, z: number, p: Tacka[]) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
function insetOk(p: Tacka[], q: Tacka[]) {
  if (polyArea(q) <= 0.5) return false;
  for (let i = 0; i < p.length; i++) {
    const j = (i + 1) % p.length;
    if ((p[j][0] - p[i][0]) * (q[j][0] - q[i][0]) + (p[j][1] - p[i][1]) * (q[j][1] - q[i][1]) <= 0) return false;
    if (!inP(q[i][0], q[i][1], p)) return false;
  }
  return true;
}
/** Krov na četiri vode za nepravilan tlocrt: niz uvučenih prstenova s istim nagibom. */
function hipPoly(poly0: Tacka[], h: number, rc: THREE.Color, BR: Buf): boolean {
  const poly = cleanPoly(poly0);
  if (poly.length < 3 || polyArea(poly) <= 0) return false;
  const slope = 0.72, step = 1.2, ov = 0.45;
  const rings = [{ p: inset(poly, -ov), dist: -ov }];
  if (!insetOk(rings[0].p, poly)) return false;
  let cur = poly, dist = 0;
  for (let k = 0; k < 24; k++) {
    let st = step, q = inset(cur, st);
    if (!insetOk(cur, q)) { st = step / 2; q = inset(cur, st); if (!insetOk(cur, q)) { st = step / 4; q = inset(cur, st); if (!insetOk(cur, q)) break; } }
    cur = q; dist += st; rings.push({ p: q, dist });
  }
  if (rings.length < 2) return false;
  const y0 = h - 0.15, Y = (dd: number) => y0 + (dd + ov) * slope, Vv = (dd: number) => ((dd + ov) * 1.25) / 1.6;
  for (let r = 0; r + 1 < rings.length; r++) {
    const A = rings[r], Bn = rings[r + 1];
    for (let i = 0; i < poly.length; i++) {
      const j = (i + 1) % poly.length;
      const ex = poly[j][0] - poly[i][0], ez = poly[j][1] - poly[i][1], el = Math.hypot(ex, ez) || 1;
      const ux = ex / el, uz = ez / el, U = (pt: Tacka) => (pt[0] * ux + pt[1] * uz) / 1.6;
      const a1: P3 = [A.p[i][0], Y(A.dist), A.p[i][1]], a2: P3 = [A.p[j][0], Y(A.dist), A.p[j][1]], b2: P3 = [Bn.p[j][0], Y(Bn.dist), Bn.p[j][1]], b1: P3 = [Bn.p[i][0], Y(Bn.dist), Bn.p[i][1]];
      quad(BR, a1, a2, b2, b1, [U(A.p[i]), Vv(A.dist)], [U(A.p[j]), Vv(A.dist)], [U(Bn.p[j]), Vv(Bn.dist)], [U(Bn.p[i]), Vv(Bn.dist)], rc, [uz, 1.2, -ux]);
    }
  }
  const top = rings[rings.length - 1], yt = Y(top.dist);
  const tris = THREE.ShapeUtils.triangulateShape(top.p.map(([x, z]) => new THREE.Vector2(x, z)), []);
  for (const [i0, i1, i2] of tris) {
    const P = (k: number): P3 => [top.p[k][0], yt, top.p[k][1]];
    const U = (k: number): UV => [top.p[k][0] / 1.6, top.p[k][1] / 1.6];
    tri(BR, P(i0), P(i1), P(i2), U(i0), U(i1), U(i2), rc, [0, 1, 0]);
  }
  return true;
}

export interface Grad {
  /** Materijali koji svijetle noću (prozori, dućani, fenjeri) i svjetla fenjera. */
  prozori: THREE.MeshStandardMaterial[];
  fenjeri: THREE.MeshStandardMaterial[];
  svjetla: THREE.PointLight[];
}

function zgrade(scene: THREE.Scene, m: Mapa, grad: Grad) {
  const BG = buf(), BU = buf(), BR = buf(), BF = buf();
  m.zgrade.forEach((b, i) => {
    const wc = WALLC[Math.floor(hsh(i) * WALLC.length)], rc = ROOFC[Math.floor(hsh(i + 50) * ROOFC.length)];
    let poly: Tacka[];
    if (b.krov) {
      const [cx, cz, ux, uz, a, bb] = b.krov; const vx = -uz, vz = ux;
      poly = [[cx - a * ux - bb * vx, cz - a * uz - bb * vz], [cx + a * ux - bb * vx, cz + a * uz - bb * vz], [cx + a * ux + bb * vx, cz + a * uz + bb * vz], [cx - a * ux + bb * vx, cz - a * uz + bb * vz]];
    } else poly = b.p.slice();
    if (polyArea(poly) < 0) poly.reverse();
    const h = b.h, gh = Math.min(4.2, h);
    let acc = 0;
    for (let k = 0; k < poly.length; k++) {
      const [x1, z1] = poly[k], [x2, z2] = poly[(k + 1) % poly.length]; const len = Math.hypot(x2 - x1, z2 - z1); if (len < 0.05) continue;
      const n: P3 = [(z2 - z1) / len, 0, -(x2 - x1) / len];
      const u0 = acc / 3, u1 = (acc + len) / 3;
      quad(BG, [x1, 0, z1], [x2, 0, z2], [x2, gh, z2], [x1, gh, z1], [u0, 0], [u1, 0], [u1, 1], [u0, 1], wc, n);
      if (h > gh + 0.2) { const vt = (h - gh) / 3.1; quad(BU, [x1, gh, z1], [x2, gh, z2], [x2, h, z2], [x1, h, z1], [u0, 0], [u1, 0], [u1, vt], [u0, vt], wc, n); }
      acc += len;
    }
    if (b.krov) {
      const [cx, cz, ux, uz, a0, b0] = b.krov; const vx = -uz, vz = ux, o = 0.55, a = a0 + o, bb = b0 + o;
      const rh = Math.min(b0 * 0.85, 3.6), ry = h + rh, e = Math.max(0, a - bb);
      const P = (s: number, t: number, y: number): P3 => [cx + s * ux + t * vx, y, cz + s * uz + t * vz];
      const A = P(-a, -bb, h - 0.15), Bq = P(a, -bb, h - 0.15), Cq = P(a, bb, h - 0.15), Dq = P(-a, bb, h - 0.15), R1 = P(-e, 0, ry), R2 = P(e, 0, ry);
      const center: P3 = [cx, h, cz];
      const face = (vs: P3[]) => {
        const e0 = nrm(sub(vs[1], vs[0]));
        const uvs = vs.map((p): UV => { const d = sub(p, vs[0]); const u = dot(d, e0); const pp: P3 = [d[0] - e0[0] * u, d[1] - e0[1] * u, d[2] - e0[2] * u]; return [u / 1.6, Math.hypot(...pp) / 1.6]; });
        const c = vs.reduce((s, p) => [s[0] + p[0] / vs.length, s[1] + p[1] / vs.length, s[2] + p[2] / vs.length] as P3, [0, 0, 0] as P3);
        const nExp: P3 = [c[0] - center[0], 2.5, c[2] - center[2]];
        for (let k = 1; k + 1 < vs.length; k++) tri(BR, vs[0], vs[k], vs[k + 1], uvs[0], uvs[k], uvs[k + 1], rc, nExp);
      };
      face([A, Bq, R2, R1]); face([Cq, Dq, R1, R2]); face([Bq, Cq, R2]); face([Dq, A, R1]);
      if (a0 * b0 > 18 && hsh(i + 9) > 0.35) { // dimnjak
        const s0 = (hsh(i + 3) - 0.5) * a0, t0 = b0 * 0.35, w = 0.35, y0 = h + rh * 0.35, y1 = ry + 0.7;
        const c4 = [[-w, -w], [w, -w], [w, w], [-w, w]].map(([s, t]): Tacka => [cx + (s0 + s) * ux + (t0 + t) * vx, cz + (s0 + s) * uz + (t0 + t) * vz]);
        for (let k = 0; k < 4; k++) { const [x1, z1] = c4[k], [x2, z2] = c4[(k + 1) % 4]; const ln = Math.hypot(x2 - x1, z2 - z1); quad(BF, [x1, y0, z1], [x2, y0, z2], [x2, y1, z2], [x1, y1, z1], [0, 0], [1, 0], [1, 1], [0, 1], CHIMC, [(z2 - z1) / ln, 0, -(x2 - x1) / ln]); }
        quad(BF, [c4[0][0], y1, c4[0][1]], [c4[1][0], y1, c4[1][1]], [c4[2][0], y1, c4[2][1]], [c4[3][0], y1, c4[3][1]], [0, 0], [1, 0], [1, 1], [0, 1], CHIMT, [0, 1, 0]);
      }
    } else if (!hipPoly(poly, h, rc, BR)) {
      const tris = THREE.ShapeUtils.triangulateShape(poly.map(([x, z]) => new THREE.Vector2(x, z)), []);
      for (const [i0, i1, i2] of tris) tri(BF, [poly[i0][0], h, poly[i0][1]], [poly[i1][0], h, poly[i1][1]], [poly[i2][0], h, poly[i2][1]], [0, 0], [0, 0], [0, 0], FLATC, [0, 1, 0]);
      for (let k = 0; k < poly.length; k++) { const [x1, z1] = poly[k], [x2, z2] = poly[(k + 1) % poly.length]; const len = Math.hypot(x2 - x1, z2 - z1); if (len < 0.05) continue; quad(BF, [x1, h, z1], [x2, h, z2], [x2, h + 0.5, z2], [x1, h + 0.5, z1], [0, 0], [0, 0], [0, 0], [0, 0], wc, [(z2 - z1) / len, 0, -(x2 - x1) / len]); }
    }
  });
  const add = (B: Buf, mat: THREE.MeshStandardMaterial, svijetli = false) => {
    if (svijetli) grad.prozori.push(mat);
    if (!B.p.length) return;
    const ms = new THREE.Mesh(toGeo(B), mat); ms.castShadow = true; ms.receiveShadow = true; scene.add(ms);
  };
  add(BG, new THREE.MeshStandardMaterial({ map: T.shop, vertexColors: true, roughness: 0.9, emissive: '#ffffff', emissiveMap: T.shopGlow, emissiveIntensity: 0 }), true);
  add(BU, new THREE.MeshStandardMaterial({ map: T.wall, vertexColors: true, roughness: 0.9, emissive: '#ffffff', emissiveMap: T.wallGlow, emissiveIntensity: 0 }), true);
  add(BR, new THREE.MeshStandardMaterial({ map: T.roof, vertexColors: true, roughness: 0.75 }));
  add(BF, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
}

/** Traka duž linije (put, ulica, rijeka), okrenuta prema gore. */
export function ribbon(pts: Tacka[], w: number, y: number, off = 0, uS = 3, vS = 3): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = []; let L = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    const nx = -tz, nz = tx; let m = 1;
    if (i > 0 && i < pts.length - 1) { const sx = p[0] - a[0], sz = p[1] - a[1], sl = Math.hypot(sx, sz) || 1; m = 1 / Math.max(0.55, nx * (-sz / sl) + nz * (sx / sl)); }
    if (i) L += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
    const o1 = (off - w / 2) * m, o2 = (off + w / 2) * m;
    pos.push(p[0] + nx * o1, y, p[1] + nz * o1, p[0] + nx * o2, y, p[1] + nz * o2);
    uv.push((off - w / 2) / uS, L / vS, (off + w / 2) / uS, L / vS);
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  let sy = 0; for (let k = 0; k < g.attributes.normal.count; k++) sy += g.attributes.normal.getY(k);
  if (sy < 0) { for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2], idx[k + 1]]; g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}

const segDist = (px: number, pz: number, a: Tacka, b: Tacka) => { const vx = b[0] - a[0], vz = b[1] - a[1]; const l2 = vx * vx + vz * vz || 1; let u = ((px - a[0]) * vx + (pz - a[1]) * vz) / l2; u = Math.max(0, Math.min(1, u)); return Math.hypot(px - (a[0] + u * vx), pz - (a[1] + u * vz)); };
const cumOf = (pts: Tacka[]) => { const c = [0]; for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return c; };
function tackaNa(pts: Tacka[], c: number[], s: number) {
  const L = c[c.length - 1]; s = Math.max(0, Math.min(L - 0.001, s)); let i = 1; while (i < pts.length - 1 && c[i] < s) i++;
  const sl = c[i] - c[i - 1] || 1, u = (s - c[i - 1]) / sl;
  return { x: pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, z: pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u };
}

function wallStrip(pts: Tacka[], off: number, y0: number, y1: number) {
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    const x = pts[i][0] - tz * off, z = pts[i][1] + tx * off; pos.push(x, y0, z, x, y1, z);
    if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Visina palube mosta: protivnici i put su na njoj. */
export const MOST_Y = 0.66;
function bridge(scene: THREE.Object3D, pts: Tacka[], w: number, deckM: THREE.Material, stoneM: THREE.Material) {
  const y = 0.62;
  const deck = new THREE.Mesh(ribbon(pts, w + 1.4, y, 0, 3, 3), deckM); deck.receiveShadow = true; scene.add(deck);
  for (const sd of [-1, 1]) {
    const side = new THREE.Mesh(wallStrip(pts, sd * (w / 2 + 0.7), -0.2, y), stoneM); side.castShadow = true; scene.add(side);
    const rail = new THREE.Mesh(ribbon(pts, 0.6, y + 0.85, sd * (w / 2 + 0.4), 1, 1), stoneM); rail.castShadow = true; scene.add(rail);
    scene.add(new THREE.Mesh(wallStrip(pts, sd * (w / 2 + 0.1), y, y + 0.85), stoneM));
    scene.add(new THREE.Mesh(wallStrip(pts, sd * (w / 2 + 0.7), y, y + 0.85), stoneM));
  }
}

/** Bogomolje dobiju kupolu i munaru ili zvonike, da se prepoznaju. */
function landmark(parent: THREE.Object3D, b: Mapa['zgrade'][number], sjever: Tacka) {
  const p = b.p, n = p.length; const cx = p.reduce((s, q) => s + q[0], 0) / n, cz = p.reduce((s, q) => s + q[1], 0) / n;
  const r = Math.min(...p.map((q, i) => segDist(cx, cz, p[(i + n - 1) % n], q)));
  const lead = M('#8b9096', { roughness: 0.5, metalness: 0.3 }), white = M('#efe9dc', { roughness: 0.8 }), stone = M('#c9b48f', { roughness: 0.85 });
  if (b.vrsta === 'mosque') {
    mesh(new THREE.SphereGeometry(Math.max(2.5, r * 0.8), 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), lead, cx, b.h + 0.4, cz, parent);
    mesh(new THREE.CylinderGeometry(Math.max(2.6, r * 0.82), Math.max(2.6, r * 0.82), 0.8, 24), white, cx, b.h + 0.2, cz, parent);
    const far = p.reduce((a, q) => (Math.hypot(q[0] - cx, q[1] - cz) > Math.hypot(a[0] - cx, a[1] - cz) ? q : a));
    const mx = far[0] + (cx - far[0]) * 0.12, mz = far[1] + (cz - far[1]) * 0.12, mh = b.h + 15;
    mesh(new THREE.CylinderGeometry(0.85, 1, mh, 12), white, mx, mh / 2, mz, parent);
    mesh(new THREE.CylinderGeometry(1.35, 1.1, 0.6, 12), white, mx, mh - 4, mz, parent);
    mesh(new THREE.ConeGeometry(1, 4.2, 12), lead, mx, mh + 2.1, mz, parent);
  } else if (b.vrsta === 'cathedral' || b.vrsta === 'church') {
    const west = [-sjever[1], sjever[0]];
    const order = p.slice().sort((a, q) => (q[0] * west[0] + q[1] * west[1]) - (a[0] * west[0] + a[1] * west[1]));
    for (const q of order.slice(0, 2)) {
      const tx = q[0] + (cx - q[0]) * 0.14, tz = q[1] + (cz - q[1]) * 0.14, th = b.h + 13;
      mesh(new THREE.BoxGeometry(3.6, th, 3.6), stone, tx, th / 2, tz, parent);
      mesh(new THREE.ConeGeometry(2.9, 6, 4), M('#5f6b6e', { roughness: 0.6 }), tx, th + 3, tz, parent).rotation.y = Math.PI / 4;
    }
  } else {
    mesh(new THREE.SphereGeometry(Math.max(2, r * 0.6), 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), lead, cx, b.h, cz, parent);
  }
}

function lampPost(): THREE.Group {
  const g = new THREE.Group(); const iron = M('#22352b', { metalness: 0.5, roughness: 0.45 });
  mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.5, 12), iron, 0, 0.25, 0, g);
  mesh(new THREE.CylinderGeometry(0.08, 0.11, 4.4, 10), iron, 0, 2.6, 0, g);
  mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.18, 6), iron, 0, 4.85, 0, g);
  const glassM = new THREE.MeshStandardMaterial({ color: '#fff3d0', emissive: '#ffc566', emissiveIntensity: 0.2, roughness: 0.2 });
  glassM.userData.oznaka = 'fenjer';
  mesh(new THREE.CylinderGeometry(0.34, 0.22, 0.8, 6), glassM, 0, 5.35, 0, g);
  mesh(new THREE.ConeGeometry(0.5, 0.45, 6), iron, 0, 5.98, 0, g);
  mesh(new THREE.SphereGeometry(0.08, 8, 6), iron, 0, 6.25, 0, g);
  return g;
}
function tree(sc: number): THREE.Group {
  const g = new THREE.Group();
  mesh(new THREE.CylinderGeometry(0.28, 0.4, 3.2, 10), M('#6b4a2f', { roughness: 0.9 }), 0, 1.6, 0, g);
  const greens = ['#5f8f3e', '#6c9c47', '#527f35'];
  for (let i = 0; i < 4; i++) { const r = 1.9 + rnd() * 0.8; const b = mesh(new THREE.IcosahedronGeometry(r, 2), M(greens[i % 3], { roughness: 0.8 }), (rnd() - 0.5) * 2.2, 4.3 + rnd() * 1.5, (rnd() - 0.5) * 2.2, g); b.scale.y = 0.85; }
  g.scale.setScalar(sc * 1.15);
  return g;
}

/** Najviše toliko svjetala fenjera (svako svjetlo košta na svakom pikselu). */
const MAX_SVJETALA = 6;

export function napraviGrad(scene: THREE.Scene, m: Mapa): Grad {
  const grad: Grad = { prozori: [], fenjeri: [], svjetla: [] };
  const PW = m.sirinaPuta;

  const gt = T.ground.clone(); gt.repeat.set(160, 160); gt.needsUpdate = true;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshStandardMaterial({ map: gt, roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.name = 'tlo'; scene.add(ground);

  // ulice, rijeka, mostovi ulica (sve to je nepokretno; spaja se na kraju)
  const staticno = new THREE.Group();
  const pv = new THREE.MeshStandardMaterial({ map: T.paving, roughness: 0.9, color: '#f6efe2' });
  const stoneM = M('#cbbfa9', { roughness: 0.85, side: THREE.DoubleSide }), deckM = new THREE.MeshStandardMaterial({ map: T.paving, roughness: 0.9, color: '#e9dcc6' });
  const rw = m.sirinaRijeke;
  for (const r of m.rijeka) {
    if (r.length < 2) continue;
    const wm = new THREE.Mesh(ribbon(r, rw + 2, 0.12, 0, 26, 30), new THREE.MeshStandardMaterial({ color: '#2f6f73', roughness: 0.15, metalness: 0.2 })); wm.receiveShadow = true; scene.add(wm);
    for (const sd of [-1, 1]) staticno.add(new THREE.Mesh(ribbon(r, 1.6, 0.3, sd * (rw / 2 + 1.4)), M('#b9b0a0', { roughness: 0.9 })));
  }
  const nearRiver = (x: number, z: number) => m.rijeka.some((r) => r.some((q, i) => i > 0 && segDist(x, z, r[i - 1], q) < rw / 2 + 1.5));
  const onPath = (x: number, z: number) => m.putevi.some((p) => p.tacke.some((q, i) => i > 0 && segDist(x, z, p.tacke[i - 1], q) < PW / 2));
  m.ulice.forEach((u, i) => {
    if (u.p.length < 2) return;
    const ms = new THREE.Mesh(ribbon(u.p, u.w, 0.02 + (i % 60) * 0.0003, 0, 4, 4), pv); ms.receiveShadow = true; scene.add(ms);
    if (u.most && u.p.some(([x, z]) => nearRiver(x, z)) && !u.p.filter(([x, z]) => nearRiver(x, z)).every(([x, z]) => onPath(x, z))) bridge(staticno, u.p, u.w, deckM, stoneM);
  });

  // putevi: kaldrma, ivičnjaci (bez dijelova koji bi presjekli drugi put), mostovi
  const cm = new THREE.MeshStandardMaterial({ map: T.cobble, roughness: 0.85, color: '#e6d7bf' });
  const ao = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.16, depthWrite: false });
  const curbM = M('#d8d0c2', { roughness: 0.8 });
  const paths = m.putevi.map((pt) => ({ pt, c: cumOf(pt.tacke) }));
  const hiddenCurb = (x: number, z: number, k: number, s: number) => paths.some((q, j) => q.pt.tacke.some((pp, i) => i > 0 && (j !== k || Math.abs(q.c[i] - s) > 18) && segDist(x, z, q.pt.tacke[i - 1], pp) < PW / 2 - 0.15));
  paths.forEach(({ pt, c }, k) => {
    const R = pt.tacke;
    const path = new THREE.Mesh(ribbon(R, PW, 0.07 + k * 0.003, 0, 3, 3), cm); path.receiveShadow = true; scene.add(path);
    for (const sd of [-1, 1]) {
      let run: Tacka[] = [];
      const flush = () => {
        if (run.length > 1) {
          scene.add(new THREE.Mesh(ribbon(run, 1.1, 0.08 + k * 0.003, sd * (PW / 2 - 0.55)), ao));
          staticno.add(new THREE.Mesh(ribbon(run, 0.55, 0.22, sd * (PW / 2 + 0.27), 1, 1.2), curbM));
        }
        run = [];
      };
      R.forEach((p, i) => {
        const a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)]; let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
        const x = p[0] - tz * sd * (PW / 2 + 0.27), z = p[1] + tx * sd * (PW / 2 + 0.27);
        const onBridge = pt.mostovi.some(([a0, b0]) => c[i] > a0 - 2 && c[i] < b0 + 2);
        if (hiddenCurb(x, z, k, c[i]) || onBridge) flush(); else run.push(p);
      });
      flush();
    }
    for (const [a0, b0] of pt.mostovi) {
      const pa = tackaNa(R, c, a0), pb = tackaNa(R, c, b0); const bl = Math.hypot(pb.x - pa.x, pb.z - pa.z) || 1, ux = (pb.x - pa.x) / bl, uz = (pb.z - pa.z) / bl;
      const bp: Tacka[] = []; for (let q = 0; q <= Math.ceil(bl + 3); q++) { const d = Math.min(q, bl + 3) - 1.5; bp.push([pa.x + ux * d, pa.z + uz * d]); }
      bridge(staticno, bp, PW, deckM, stoneM);
      const top = new THREE.Mesh(ribbon(bp, PW - 0.4, MOST_Y, 0, 3, 3), cm); top.receiveShadow = true; scene.add(top);
    }
  });

  zgrade(scene, m, grad);
  for (const b of m.zgrade) if (b.vrsta) landmark(staticno, b, m.sjever);
  for (const zn of m.znamenitosti) if (zn.k === 'sebilj') { const s = ukrasSebilj(); s.position.set(zn.x, 0, zn.z); scene.add(s); }

  // fenjeri i drveće
  const v = m.vidljivo;
  m.fenjeri.forEach(([x, z]) => { const l = lampPost(); l.position.set(x, 0, z); staticno.add(l); });
  m.drvece.forEach(([x, z, s]) => { const t = tree(s); t.position.set(x, 0, z); staticno.add(t); });
  const vid = m.fenjeri.filter(([x, z]) => x > v.minx && x < v.maxx && z > v.minz && z < v.maxz);
  const korak = Math.max(1, Math.ceil(vid.length / MAX_SVJETALA));
  for (let i = 0; i < vid.length && grad.svjetla.length < MAX_SVJETALA; i += korak) {
    const l = new THREE.PointLight('#ffc47a', 0, 22, 1.6); l.position.set(vid[i][0], 5.2, vid[i][1]); scene.add(l); grad.svjetla.push(l);
  }
  while (grad.svjetla.length < MAX_SVJETALA) { const l = new THREE.PointLight('#ffc47a', 0, 1, 2); l.position.set(0, -50, 0); scene.add(l); grad.svjetla.push(l); }

  const spojeno = kaoGrupa(spoji(staticno));
  for (const ms of spojeno.children as THREE.Mesh[]) {
    const mat = ms.material as THREE.MeshStandardMaterial;
    if (mat.userData.oznaka === 'fenjer') { grad.fenjeri.push(mat); ms.castShadow = false; }
  }
  scene.add(spojeno);
  return grad;
}
