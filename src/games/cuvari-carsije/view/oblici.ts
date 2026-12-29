/**
 * Oblici od kojih se gradi grad: skupljač trouglova (`Buf`), poligoni zgrada, krov na četiri vode i mjere
 * duž puta. Bez materijala i bez scene, pa se mogu koristiti za svaki model grada.
 */
import * as THREE from 'three';
import type { Tacka } from '../maps/types';

export type P3 = [number, number, number];
export interface Buf { p: number[]; n: number[]; uv: number[]; c: number[] }

export const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const nrm = (a: P3): P3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const buf = (): Buf => ({ p: [], n: [], uv: [], c: [] });
export type UV = [number, number];

export function tri(B: Buf, a: P3, b: P3, c: P3, ua: UV, ub: UV, uc: UV, col: THREE.Color, nExp?: P3) {
  let n = cross(sub(b, a), sub(c, a));
  if (nExp && dot(n, nExp) < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; n = cross(sub(b, a), sub(c, a)); }
  n = nrm(n);
  B.p.push(...a, ...b, ...c); B.n.push(...n, ...n, ...n); B.uv.push(...ua, ...ub, ...uc);
  B.c.push(col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b);
}
export function quad(B: Buf, a: P3, b: P3, c: P3, d: P3, uva: UV, uvb: UV, uvc: UV, uvd: UV, col: THREE.Color, nExp?: P3) {
  tri(B, a, b, c, uva, uvb, uvc, col, nExp); tri(B, a, c, d, uva, uvc, uvd, col, nExp);
}
export function toGeo(B: Buf) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3));
  return g;
}

export function polyArea(p: Tacka[]) { let a = 0; for (let i = 0; i < p.length; i++) { const [x1, z1] = p[i], [x2, z2] = p[(i + 1) % p.length]; a += x1 * z2 - x2 * z1; } return a / 2; }
export function cleanPoly(p: Tacka[]): Tacka[] {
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
export function inset(p: Tacka[], d: number): Tacka[] {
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
export const inP = (x: number, z: number, p: Tacka[]) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
export function insetOk(p: Tacka[], q: Tacka[]) {
  if (polyArea(q) <= 0.5) return false;
  for (let i = 0; i < p.length; i++) {
    const j = (i + 1) % p.length;
    if ((p[j][0] - p[i][0]) * (q[j][0] - q[i][0]) + (p[j][1] - p[i][1]) * (q[j][1] - q[i][1]) <= 0) return false;
    if (!inP(q[i][0], q[i][1], p)) return false;
  }
  return true;
}
/** Krov na četiri vode za nepravilan tlocrt: niz uvučenih prstenova s istim nagibom, najviše `doKraja` m od zida. */
export function hipPoly(poly0: Tacka[], h: number, rc: THREE.Color, BR: Buf, slope = 0.72, doKraja = Infinity): boolean {
  const poly = cleanPoly(poly0);
  if (poly.length < 3 || polyArea(poly) <= 0) return false;
  const step = 1.2, ov = 0.45;
  const rings = [{ p: inset(poly, -ov), dist: -ov }];
  if (!insetOk(rings[0].p, poly)) return false;
  let cur = poly, dist = 0;
  for (let k = 0; k < 24 && dist < doKraja; k++) {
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

export const segDist = (px: number, pz: number, a: Tacka, b: Tacka) => { const vx = b[0] - a[0], vz = b[1] - a[1]; const l2 = vx * vx + vz * vz || 1; let u = ((px - a[0]) * vx + (pz - a[1]) * vz) / l2; u = Math.max(0, Math.min(1, u)); return Math.hypot(px - (a[0] + u * vx), pz - (a[1] + u * vz)); };
export const cumOf = (pts: Tacka[]) => { const c = [0]; for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return c; };
export function tackaNa(pts: Tacka[], c: number[], s: number) {
  const L = c[c.length - 1]; s = Math.max(0, Math.min(L - 0.001, s)); let i = 1; while (i < pts.length - 1 && c[i] < s) i++;
  const sl = c[i] - c[i - 1] || 1, u = (s - c[i - 1]) / sl;
  return { x: pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, z: pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u };
}
