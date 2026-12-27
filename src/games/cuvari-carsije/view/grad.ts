/**
 * Grad iz mape: naslikano tlo (`podloga.ts`), Miljacka, put od kaldrme s ivičnjacima, mostovi, zgrade s
 * krovovima od crijepa, tende, bogomolje, fenjeri, drveće, a oko svega obronak s mahalom koji blijedi u
 * izmaglicu. Sve nepokretno je spojeno u desetak velikih mreža.
 * Preneseno iz pregleda mapa (`scripts/cuvari-carsije/pregled-mapa-dio.js`).
 */
import * as THREE from 'three';
import type { Mapa, Tacka } from '../maps/types';
import { type Drvo, Krosnje, deblo, krosnje } from './drvece';
import { M, MT, T, hsh, kugla, kupa, mesh, sitno, tex, uzDetalj, valjak } from './kit';
import { KANAL, U, zakrpi } from './materijal';
import { BOJA_TRAVE, okvirMape, pripremiSvjetlo, teksturaTla } from './podloga';
import { kaoGrupa, spoji } from './spoji';
import { ukrasSebilj } from './tornjevi';
import { materijalVode } from './voda';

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
const WALLC = ['#f1e8d8', '#ecdcbc', '#e6cb98', '#dcd9d2', '#ecc4a4', '#f6f0e4', '#d8c094', '#cfdad2', '#eed6b0', '#d9b48e'].map((c) => new THREE.Color(c));
const ROOFC = ['#cf7350', '#bd6446', '#d6845c', '#b2634e', '#c57352', '#ba6a4c', '#a86a58'].map((c) => new THREE.Color(c));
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
  /** Vrhovi dimnjaka na vidljivom dijelu (iz njih ide dim). */
  dimnjaci: P3[];
  /** Slike koje pripadaju samo ovoj sceni (oslobode se s njom). */
  slike: THREE.Texture[];
  /** Krošnje na vidljivom dijelu; smanje se kad zaklanjaju toranj. */
  krosnje: Krosnje;
}

/** Obronak iza grada: ravno do kraja kuća, a dalje se diže; uz rijeku ostaje dolina. */
function visinaObronka(m: Mapa, x: number, z: number): number {
  const v = m.vidljivo, d = Math.max(v.minx - 88 - x, x - v.maxx - 88, v.minz - 92 - z, z - v.maxz - 90);
  if (d <= 0) return 0;
  let r = 1e9;
  for (const q of m.rijeka) for (let i = 1; i < q.length; i++) if (Math.abs(q[i][0] - x) < 260 && Math.abs(q[i][1] - z) < 260) r = Math.min(r, segDist(x, z, q[i - 1], q[i]));
  return (Math.min(70, d * 0.16 + d * d * 0.0022) + Math.sin(x * 0.05) * Math.min(2, d * 0.04)) * Math.min(1, Math.max(0, (r - m.sirinaRijeke / 2 - 8) / 60));
}

interface Kuca { p: Tacka[]; h: number; krov: Mapa['zgrade'][number]['krov']; y?: number }

/** Kuće mahale na obronku (izvan podataka mape), da se grad ne završi ravnicom. */
function mahala(m: Mapa): Kuca[] {
  const v = m.vidljivo, o: Kuca[] = [];
  for (let i = 0; i < 260 && o.length < 120; i++) {
    const x = v.minx - 190 + hsh(i * 1.7) * (v.maxx - v.minx + 380), z = v.minz - 270 + hsh(i * 2.9 + 4) * (v.maxz - v.minz + 370), y = visinaObronka(m, x, z);
    if (y < 1.5) continue;
    const a = 3.4 + hsh(i + 8) * 2.6, b = 3 + hsh(i + 9) * 1.4, u = (hsh(i + 11) - 0.5) * 0.7, ux = Math.cos(u), uz = Math.sin(u);
    if (o.some((k) => Math.hypot(k.p[0][0] - x, k.p[0][1] - z) < 13)) continue;
    o.push({ p: [[x, z]], h: 4 + hsh(i + 6) * 3, krov: [x, z, ux, uz, a, b], y: y - 1 });
  }
  return o;
}

function zgrade(scene: THREE.Scene, staticno: THREE.Object3D, m: Mapa, grad: Grad) {
  const BG = buf(), BU = buf(), BR = buf(), BF = buf(), BT = buf();
  const v = m.vidljivo, PW = m.sirinaPuta;
  const doPuta = (x: number, z: number) => { let d = 1e9; for (const p of m.putevi) for (let i = 1; i < p.tacke.length; i++) d = Math.min(d, segDist(x, z, p.tacke[i - 1], p.tacke[i])); return d - PW / 2; };
  const SLJEME = new THREE.Color('#d99a78');
  /** Sljeme: uska traka crijepa duž grebena krova. */
  const sljeme = (a: P3, b: P3) => {
    const d = sub(b, a), l = Math.hypot(d[0], d[2]) || 1, w = 0.2, nx = (-d[2] / l) * w, nz = (d[0] / l) * w, u = 0.16;
    const A: P3 = [a[0], a[1] + u, a[2]], B: P3 = [b[0], b[1] + u, b[2]];
    for (const q of [-1, 1]) quad(BF, [a[0] + nx * q, a[1] - 0.05, a[2] + nz * q], [b[0] + nx * q, b[1] - 0.05, b[2] + nz * q], B, A, [0, 0], [0, 0], [0, 0], [0, 0], SLJEME, [nx * q, 0.3, nz * q]);
  };
  const boja = new THREE.Color();
  ([...m.zgrade, ...mahala(m)] as Kuca[]).forEach((b, i) => {
    const poc = [BG, BU, BR, BF].map((B) => B.p.length);
    const wc = WALLC[Math.floor(hsh(i) * WALLC.length)], rc = ROOFC[Math.floor(hsh(i + 50) * ROOFC.length)].clone().multiplyScalar(1.22 + hsh(i + 70) * 0.26);
    const pu = Math.floor(hsh(i + 21) * 4), pv = Math.floor(hsh(i + 23) * 2);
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
      const polja = Math.max(1, Math.round(len / 3)), u0 = pu + acc, u1 = u0 + (len < 1.4 ? len / 3 : polja);
      quad(BG, [x1, 0, z1], [x2, 0, z2], [x2, gh, z2], [x1, gh, z1], [u0, 0], [u1, 0], [u1, 1], [u0, 1], wc, n);
      if (h > gh + 0.2) { const vt = (h - gh) / 3.1; quad(BU, [x1, gh, z1], [x2, gh, z2], [x2, h, z2], [x1, h, z1], [u0, pv], [u1, pv], [u1, pv + vt], [u0, pv + vt], wc, n); }
      acc += Math.ceil(u1 - u0);
      // tenda iznad dućana koji gledaju na put ili sokak
      const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      if (b.y === undefined && len > 3.4 && mx > v.minx - 12 && mx < v.maxx + 12 && mz > v.minz - 30 && mz < v.maxz + 12 && hsh(i * 3.3 + k) > 0.45) {
        const dp = doPuta(mx + n[0], mz + n[2]);
        if (dp > 1.4 && dp < 11) {
          const w = Math.min(len - 0.6, 5.5) / 2, tx = (x2 - x1) / len, tz = (z2 - z1) / len, d = 1.35, y1 = 3.35, y0 = 2.7;
          const P = (s: number, q: number, y: number): P3 => [mx + tx * w * s + n[0] * q, y, mz + tz * w * s + n[2] * q];
          boja.set(['#ffffff', '#ffffff', '#cfe3c4', '#ffe2b0'][Math.floor(hsh(i + k) * 4)]);
          quad(BT, P(-1, 0.05, y1), P(1, 0.05, y1), P(1, d, y0), P(-1, d, y0), [0, 1], [1, 1], [1, 0.15], [0, 0.15], boja, [n[0], 2, n[2]]);
          quad(BT, P(-1, d, y0), P(1, d, y0), P(1, d + 0.02, y0 - 0.32), P(-1, d + 0.02, y0 - 0.32), [0, 0.15], [1, 0.15], [1, 0], [0, 0], boja, [n[0], 0, n[2]]);
        }
      }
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
      if (b.y === undefined) { sljeme(R1, R2); for (const [p, q] of [[A, R1], [Dq, R1], [Bq, R2], [Cq, R2]]) sljeme(p, q); }
      if (a0 * b0 > 18 && hsh(i + 9) > 0.35) { // dimnjak
        const s0 = (hsh(i + 3) - 0.5) * a0, t0 = b0 * 0.35, w = 0.35, y0 = h + rh * 0.35, y1 = ry + 0.7;
        const c4 = [[-w, -w], [w, -w], [w, w], [-w, w]].map(([s, t]): Tacka => [cx + (s0 + s) * ux + (t0 + t) * vx, cz + (s0 + s) * uz + (t0 + t) * vz]);
        for (let k = 0; k < 4; k++) { const [x1, z1] = c4[k], [x2, z2] = c4[(k + 1) % 4]; const ln = Math.hypot(x2 - x1, z2 - z1); quad(BF, [x1, y0, z1], [x2, y0, z2], [x2, y1, z2], [x1, y1, z1], [0, 0], [1, 0], [1, 1], [0, 1], CHIMC, [(z2 - z1) / ln, 0, -(x2 - x1) / ln]); }
        quad(BF, [c4[0][0], y1, c4[0][1]], [c4[1][0], y1, c4[1][1]], [c4[2][0], y1, c4[2][1]], [c4[3][0], y1, c4[3][1]], [0, 0], [1, 0], [1, 1], [0, 1], CHIMT, [0, 1, 0]);
        if (b.y === undefined && cx > v.minx && cx < v.maxx && cz > v.minz && cz < v.maxz) grad.dimnjaci.push([cx + s0 * ux + t0 * vx, y1, cz + s0 * uz + t0 * vz]);
      }
    } else if (!hipPoly(poly, h, rc, BR)) {
      const tris = THREE.ShapeUtils.triangulateShape(poly.map(([x, z]) => new THREE.Vector2(x, z)), []);
      for (const [i0, i1, i2] of tris) tri(BF, [poly[i0][0], h, poly[i0][1]], [poly[i1][0], h, poly[i1][1]], [poly[i2][0], h, poly[i2][1]], [0, 0], [0, 0], [0, 0], FLATC, [0, 1, 0]);
      for (let k = 0; k < poly.length; k++) { const [x1, z1] = poly[k], [x2, z2] = poly[(k + 1) % poly.length]; const len = Math.hypot(x2 - x1, z2 - z1); if (len < 0.05) continue; quad(BF, [x1, h, z1], [x2, h, z2], [x2, h + 0.5, z2], [x1, h + 0.5, z1], [0, 0], [0, 0], [0, 0], [0, 0], wc, [(z2 - z1) / len, 0, -(x2 - x1) / len]); }
    }
    if (b.y) [BG, BU, BR, BF].forEach((B, q) => { for (let k = poc[q] + 1; k < B.p.length; k += 3) B.p[k] += b.y!; });
  });
  const add = (B: Buf, mat: THREE.MeshStandardMaterial) => {
    if (!B.p.length) return;
    const ms = new THREE.Mesh(toGeo(B), mat); ms.castShadow = true; ms.receiveShadow = true; scene.add(ms);
  };
  add(BG, zakrpi(new THREE.MeshStandardMaterial({ map: T.shop, vertexColors: true, roughness: 0.9, emissive: '#ffffff', emissiveMap: T.shopGlow }), 'zid'));
  add(BU, zakrpi(new THREE.MeshStandardMaterial({ map: T.wall, vertexColors: true, roughness: 0.9, emissive: '#ffffff', emissiveMap: T.wallGlow }), 'zid'));
  add(BR, zakrpi(new THREE.MeshStandardMaterial({ map: T.krov, bumpMap: T.krovReljef, bumpScale: 3, vertexColors: true, roughness: 0.82 }), 'krov'));
  // sitno u spojeni grad: boja po trouglu, pa jedna mreža po boji nije potrebna
  if (BF.p.length) sitnoUGrad(staticno, BF, null);
  if (BT.p.length) sitnoUGrad(staticno, BT, T.awning);
}

/** Bufer s bojama u tjemenima kao mreže za `spoji` (po jedna za svaku boju). */
function sitnoUGrad(staticno: THREE.Object3D, B: Buf, map: THREE.Texture | null) {
  const poBoji = new Map<string, Buf>();
  for (let t = 0; t < B.p.length / 9; t++) {
    const k = `${B.c[t * 9]},${B.c[t * 9 + 1]},${B.c[t * 9 + 2]}`;
    let D = poBoji.get(k);
    if (!D) { D = buf(); D.c.push(B.c[t * 9], B.c[t * 9 + 1], B.c[t * 9 + 2]); poBoji.set(k, D); }
    for (let q = 0; q < 9; q++) { D.p.push(B.p[t * 9 + q]); D.n.push(B.n[t * 9 + q]); }
    for (let q = 0; q < 6; q++) D.uv.push(B.uv[t * 6 + q]);
  }
  for (const D of poBoji.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(D.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(D.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(D.uv, 2));
    const mt = new THREE.MeshStandardMaterial({ map, roughness: 0.9, side: map ? THREE.DoubleSide : THREE.FrontSide }); mt.color.setRGB(D.c[0], D.c[1], D.c[2]);
    mesh(g, mt, 0, 0, 0, staticno);
  }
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
  scene.add(new THREE.Mesh(ribbon(pts, w + 1.4, y, 0, 3, 3), deckM));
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
    // kupola na tamburu, iznad krova na četiri vode
    const R = Math.max(2.5, r * 0.62), y = b.h + Math.min(r * 0.5, 4);
    mesh(valjak(R * 1.06, R * 1.12, y - b.h + 1.6, 8), white, cx, b.h + (y - b.h + 1.6) / 2, cz, parent);
    for (let k = 0; k < 8; k++) { const u = (k * Math.PI) / 4 + Math.PI / 8; sitno(mesh(new THREE.BoxGeometry(R * 0.34, 1.1, 0.12), svijetlo('#2b3a48', '#ffb35c', KANAL.prozor), cx + Math.sin(u) * R * 1.03, y + 0.6, cz + Math.cos(u) * R * 1.03, parent)).rotation.y = u; }
    mesh(kugla(R, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), lead, cx, y + 1.5, cz, parent).scale.y = 0.85;
    mesh(valjak(0.05, 0.12, 1.6, 6), M('#d9b04a', { metalness: 0.7, roughness: 0.3 }), cx, y + 1.5 + R * 0.85 + 0.7, cz, parent);
    const far = p.reduce((a, q) => (Math.hypot(q[0] - cx, q[1] - cz) > Math.hypot(a[0] - cx, a[1] - cz) ? q : a));
    const mx = far[0] + (cx - far[0]) * 0.12, mz = far[1] + (cz - far[1]) * 0.12, mh = b.h + 15;
    mesh(valjak(0.85, 1, mh, 12), white, mx, mh / 2, mz, parent);
    mesh(valjak(1.4, 1.0, 0.8, 12), white, mx, mh - 4, mz, parent);
    sitno(mesh(valjak(1.42, 1.42, 0.7, 12, 1, true), M('#cfc6b4', { roughness: 0.85, side: THREE.DoubleSide }), mx, mh - 3.3, mz, parent));
    sitno(mesh(valjak(0.9, 0.9, 0.35, 12), svijetlo('#e8dcc0', '#ffd28a', KANAL.fenjer), mx, mh - 2.2, mz, parent));
    mesh(kupa(1.05, 4.6, 12), lead, mx, mh + 2.3, mz, parent);
    mesh(kugla(0.22, 8, 6), M('#d9b04a', { metalness: 0.7, roughness: 0.3 }), mx, mh + 4.8, mz, parent);
  } else if (b.vrsta === 'cathedral' || b.vrsta === 'church') {
    const west = [-sjever[1], sjever[0]];
    const order = p.slice().sort((a, q) => (q[0] * west[0] + q[1] * west[1]) - (a[0] * west[0] + a[1] * west[1]));
    for (const q of order.slice(0, 2)) {
      const tx = q[0] + (cx - q[0]) * 0.14, tz = q[1] + (cz - q[1]) * 0.14, th = b.h + 13;
      mesh(new THREE.BoxGeometry(3.6, th, 3.6), stone, tx, th / 2, tz, parent);
      mesh(kupa(2.9, 6, 4), M('#5f6b6e', { roughness: 0.6 }), tx, th + 3, tz, parent).rotation.y = Math.PI / 4;
      mesh(new THREE.BoxGeometry(4.1, 0.5, 4.1), M('#ded0b4', { roughness: 0.85 }), tx, th, tz, parent);
      mesh(new THREE.BoxGeometry(0.16, 1.6, 0.16), M('#d9b04a', { metalness: 0.7, roughness: 0.3 }), tx, th + 6.7, tz, parent); mesh(new THREE.BoxGeometry(0.8, 0.16, 0.16), M('#d9b04a', { metalness: 0.7, roughness: 0.3 }), tx, th + 6.9, tz, parent);
      for (let k = 0; k < 4; k++) { const u = (k * Math.PI) / 2; sitno(mesh(new THREE.BoxGeometry(1.1, 2.4, 0.1), svijetlo('#2b3a48', '#ffb35c', KANAL.prozor), tx + Math.sin(u) * 1.82, th - 2.6, tz + Math.cos(u) * 1.82, parent)).rotation.y = u; }
    }
  } else {
    const R = Math.max(2, r * 0.6), y = b.h + Math.min(r * 0.45, 3.4);
    mesh(valjak(R * 1.05, R * 1.05, y - b.h + 1, 12), white, cx, b.h + (y - b.h + 1) / 2, cz, parent);
    mesh(kugla(R, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), lead, cx, y + 1, cz, parent);
  }
}

/** Materijal koji svijetli po dobu dana (`KANAL`). */
const svijetlo = (boja: string, sjaj: string, kanal: number, jacina = 1) => { const m = new THREE.MeshStandardMaterial({ color: boja, emissive: sjaj, emissiveIntensity: jacina, roughness: 0.3 }); m.userData.kanal = kanal; return m; };

function lampPost(): THREE.Group {
  const g = new THREE.Group(), iron = M('#2c4136', { metalness: 0.5, roughness: 0.45 });
  mesh(valjak(0.2, 0.3, 0.5, 8), iron, 0, 0.25, 0, g);
  mesh(valjak(0.08, 0.11, 4.4, 6), iron, 0, 2.6, 0, g);
  mesh(valjak(0.22, 0.14, 0.18, 6), iron, 0, 4.85, 0, g);
  sitno(mesh(valjak(0.34, 0.22, 0.8, 6), svijetlo('#fff3d0', '#ffc566', KANAL.fenjer), 0, 5.35, 0, g));
  mesh(kupa(0.5, 0.45, 6), iron, 0, 5.98, 0, g);
  sitno(mesh(kugla(0.08, 6, 4), iron, 0, 6.25, 0, g));
  return g;
}

/** Sjaj oko fenjera: sličice okrenute kameri, jedna mreža. */
function sjajFenjera(m: Mapa): THREE.Mesh {
  const t = tex(64, 64, (g) => { const s = g.createRadialGradient(32, 32, 0, 32, 32, 32); s.addColorStop(0, 'rgba(255,232,176,1)'); s.addColorStop(0.2, 'rgba(255,190,100,.5)'); s.addColorStop(0.55, 'rgba(255,160,70,.13)'); s.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = s; g.fillRect(0, 0, 64, 64); }, false);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('mjesto', new THREE.InstancedBufferAttribute(new Float32Array(m.fenjeri.flatMap(([x, z]) => [x, 5.4, z])), 3));
  g.instanceCount = m.fenjeri.length;
  const ms = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...U, map: { value: t } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec3 mjesto; varying vec2 vU; varying float vJ; uniform float uT; void main() { vU = position.xy * .5 + .5; vJ = .92 + .08 * sin(uT * 7. + mjesto.x * 3.) * sin(uT * 3.1 + mjesto.z); vec4 p = viewMatrix * vec4(mjesto, 1.); p.xy += position.xy * 6.5; p.z += 1.; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec2 vU; varying float vJ; uniform sampler2D map; uniform float uNoc; void main() { vec4 c = texture2D(map, vU); gl_FragColor = vec4(c.rgb * c.a * min(uNoc, 1.) * .85 * vJ, 1.); }',
  }));
  ms.frustumCulled = false; ms.renderOrder = 4;
  return ms;
}

/** Put: kaldrma, prema ivičnjacima tamnija (kao da upija sjenu). */
function trakaPuta(pts: Tacka[], w: number, y: number, tamniRub = true): THREE.BufferGeometry {
  const kol = [-w / 2, -w / 2 + 1.5, 0, w / 2 - 1.5, w / 2], sv = [0.7, 0.98, 1, 0.98, 0.7];
  const dio = ribbon(pts, w, y, 0, 3, 3), P = dio.getAttribute('position'), Q = dio.getAttribute('uv'), n = pts.length;
  const poz: number[] = [], uv: number[] = [], boja: number[] = [], idx: number[] = [];
  for (let i = 0; i < n; i++) kol.forEach((o, k) => {
    const u = (o + w / 2) / w, a = i * 2, b = a + 1;
    poz.push(P.getX(a) + (P.getX(b) - P.getX(a)) * u, y, P.getZ(a) + (P.getZ(b) - P.getZ(a)) * u);
    uv.push(Q.getX(a) + (Q.getX(b) - Q.getX(a)) * u, Q.getY(a));
    const c = tamniRub ? sv[k] : 1; boja.push(c, c * (c < 0.9 ? 0.96 : 1), c * (c < 0.9 ? 0.94 : 1));
  });
  const K = kol.length;
  for (let i = 1; i < n; i++) for (let k = 0; k + 1 < K; k++) { const a = (i - 1) * K + k, b = i * K + k; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(boja, 3)); g.setIndex(idx);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(poz.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  // trouglovi moraju gledati gore
  const A = new THREE.Vector3().fromArray(poz, idx[0] * 3), B = new THREE.Vector3().fromArray(poz, idx[1] * 3), C = new THREE.Vector3().fromArray(poz, idx[2] * 3);
  if (B.sub(A).cross(C.sub(A)).y < 0) { for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2], idx[k + 1]]; g.setIndex(idx); }
  return g;
}

export const napraviGrad = (scene: THREE.Scene, m: Mapa): Grad => uzDetalj(0.6, () => gradi(scene, m));

function gradi(scene: THREE.Scene, m: Mapa): Grad {
  const grad: Grad = { dimnjaci: [], slike: pripremiSvjetlo(m), krosnje: new Krosnje(m.drvece, 74) };
  const PW = m.sirinaPuta, O = okvirMape(m), v = m.vidljivo;

  // tlo: naslikana ploča; ispod i oko nje obronak
  const slikaTla = teksturaTla(m); grad.slike.push(slikaTla);
  const tg = new THREE.PlaneGeometry(O.w, O.h); tg.rotateX(-Math.PI / 2); tg.translate(O.x + O.w / 2, 0, O.z + O.h / 2);
  { const u = tg.getAttribute('uv'); for (let i = 0; i < u.count; i++) u.setY(i, 1 - u.getY(i)); }
  const ground = new THREE.Mesh(tg, zakrpi(new THREE.MeshStandardMaterial({ map: slikaTla, roughness: 0.95 }), 'tlo'));
  ground.receiveShadow = true; ground.name = 'tlo'; scene.add(ground);
  const bg = new THREE.PlaneGeometry(1000, 1000, 72, 72); bg.rotateX(-Math.PI / 2);
  { const p = bg.getAttribute('position'); for (let i = 0; i < p.count; i++) p.setY(i, visinaObronka(m, p.getX(i), p.getZ(i)) - 0.08); bg.computeVertexNormals(); }
  scene.add(new THREE.Mesh(bg, zakrpi(new THREE.MeshStandardMaterial({ color: BOJA_TRAVE, roughness: 0.95 }), 'tlo')));

  // rijeka i mostovi (nepokretno se spaja na kraju)
  const staticno = new THREE.Group();
  const stoneM = M('#cbbfa9', { roughness: 0.85, side: THREE.DoubleSide }), deckM = MT(T.paving, { roughness: 0.9, color: '#e9dcc6' });
  const rw = m.sirinaRijeke, mv = m.rijeka.length ? materijalVode() : null;
  for (const cijela of m.rijeka) {
    // samo dio toka oko mape (podaci idu kilometrima dalje)
    const blizu = cijela.map(([x, z]) => Math.abs(x) < 420 && Math.abs(z) < 460);
    const od = Math.max(0, blizu.indexOf(true) - 1), do_ = blizu.lastIndexOf(true) + 2, r = cijela.slice(od, do_);
    if (r.length < 2) continue;
    scene.add(new THREE.Mesh(ribbon(r, rw + 2, 0.12, 0, 26, 30), mv!));
    for (const sd of [-1, 1]) {
      staticno.add(new THREE.Mesh(ribbon(r, 1.6, 0.3, sd * (rw / 2 + 1.4)), M('#c2b8a5', { roughness: 0.9 })));
      staticno.add(new THREE.Mesh(wallStrip(r, sd * (rw / 2 + 0.6), 0.02, 0.3), stoneM));
    }
  }
  const nearRiver = (x: number, z: number) => m.rijeka.some((r) => r.some((q, i) => i > 0 && segDist(x, z, r[i - 1], q) < rw / 2 + 1.5));
  const onPath = (x: number, z: number) => m.putevi.some((p) => p.tacke.some((q, i) => i > 0 && segDist(x, z, p.tacke[i - 1], q) < PW / 2));
  for (const u of m.ulice) {
    if (u.p.length > 1 && u.most && u.p.some(([x, z]) => nearRiver(x, z)) && !u.p.filter(([x, z]) => nearRiver(x, z)).every(([x, z]) => onPath(x, z))) bridge(staticno, u.p, u.w, deckM, stoneM);
  }

  // putevi: kaldrma, ivičnjaci (bez dijelova koji bi presjekli drugi put), mostovi
  const cm = zakrpi(new THREE.MeshStandardMaterial({ map: T.cobble, bumpMap: T.cobbleReljef, bumpScale: 2.2, roughness: 0.8, color: '#f7ecda', vertexColors: true }), 'put');
  const curbM = M('#e6ddcb', { roughness: 0.8 });
  const paths = m.putevi.map((pt) => ({ pt, c: cumOf(pt.tacke) }));
  const hiddenCurb = (x: number, z: number, k: number, s: number) => paths.some((q, j) => q.pt.tacke.some((pp, i) => i > 0 && (j !== k || Math.abs(q.c[i] - s) > 18) && segDist(x, z, q.pt.tacke[i - 1], pp) < PW / 2 - 0.15));
  paths.forEach(({ pt, c }, k) => {
    const R = pt.tacke;
    const path = new THREE.Mesh(trakaPuta(R, PW, 0.07 + k * 0.01, paths.length === 1), cm); path.receiveShadow = true; scene.add(path);
    for (const sd of [-1, 1]) {
      let run: Tacka[] = [];
      const flush = () => {
        if (run.length > 1) {
          staticno.add(new THREE.Mesh(ribbon(run, 0.6, 0.24, sd * (PW / 2 + 0.3), 1, 1.2), curbM));
          staticno.add(new THREE.Mesh(wallStrip(run, sd * PW / 2, 0.02, 0.24), stoneM));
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
      const top = new THREE.Mesh(trakaPuta(bp, PW - 0.4, MOST_Y), cm); top.receiveShadow = true; scene.add(top);
    }
  });

  zgrade(scene, staticno, m, grad);
  for (const b of m.zgrade) if (b.vrsta) landmark(staticno, b, m.sjever);
  for (const zn of m.znamenitosti) if (zn.k === 'sebilj') { const s = ukrasSebilj(); s.position.set(zn.x, 0, zn.z); staticno.add(s); }

  // fenjeri i drveće
  m.fenjeri.forEach(([x, z]) => { const l = lampPost(); l.position.set(x, 0, z); staticno.add(l); });
  m.drvece.forEach(([x, z, s]) => { const t = deblo(s); t.position.set(x, 0, z); staticno.add(t); });
  scene.add(grad.krosnje.mreza);
  const daleko: Drvo[] = [];
  for (let i = 0; i < 520 && daleko.length < 190; i++) {
    const x = v.minx - 210 + hsh(i * 1.31 + 3) * (v.maxx - v.minx + 420), z = v.minz - 280 + hsh(i * 2.17 + 5) * (v.maxz - v.minz + 390), y = visinaObronka(m, x, z);
    if (y > 0.6) daleko.push([x, z, 1.1 + hsh(i) * 0.9, y - 1.6]);
  }
  // šumarci na praznom tlu izvan vidljivog dijela
  const kuce = m.zgrade.map((b) => { const xs = b.p.map((q) => q[0]), zs = b.p.map((q) => q[1]); return [Math.min(...xs) - 6, Math.max(...xs) + 6, Math.min(...zs) - 6, Math.max(...zs) + 6]; });
  for (let i = 0, n = 0; i < 1500 && n < 260; i++) {
    const x = O.x + 6 + hsh(i * 1.93 + 8) * (O.w - 12), z = O.z + 6 + hsh(i * 2.71 + 2) * (O.h - 12);
    if ((x > v.minx - 7 && x < v.maxx + 7 && z > v.minz - 9 && z < v.maxz + 7) || Math.sin(x * 0.06 + 1) + Math.cos(z * 0.055) < -0.35) continue;
    if (kuce.some((k) => x > k[0] && x < k[1] && z > k[2] && z < k[3]) || nearRiver(x, z) || onPath(x, z)) continue;
    if (m.ulice.some((u) => u.p.some((q, k) => k > 0 && segDist(x, z, u.p[k - 1], q) < u.w / 2 + 3))) continue;
    daleko.push([x, z, 0.95 + hsh(i) * 0.7, 0]); n++;
  }
  scene.add(krosnje(daleko, 20, false));
  scene.add(sjajFenjera(m));

  staticno.traverse((o) => { if ((o as THREE.Mesh).isMesh && !(o as THREE.Mesh).geometry.getAttribute('normal')) (o as THREE.Mesh).geometry.computeVertexNormals(); });
  const spojeno = kaoGrupa(spoji(staticno));
  staticno.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose(); });
  scene.add(spojeno);
  return grad;
}
