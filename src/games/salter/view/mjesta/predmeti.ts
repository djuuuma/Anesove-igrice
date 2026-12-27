import * as THREE from 'three';
import { hex, type Gradja } from './gradja';
import { NA_VJETRU } from './napolju';

/** Predmeti koje dijeli više mjesta: drveće, ljudi, vozila, štandovi. Ishodište je uvijek sredina dna. */
type T = [number, number, number];

export const mat = (x: number, y: number, z: number, v = 1, ry = 0, rz = 0) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz)), new THREE.Vector3(v, v, v));
export const tamnije = (h: string, k: number) => `#${hex(h).clone().multiplyScalar(k).getHexString()}`;

export type Krosnja = readonly [string, string, string];

/** Lišćar: stablo i krošnja od nekoliko grudvi. */
export function liscar(g: Gradja, x: number, y: number, z: number, h: number, boje: Krosnja, sjeme = 0, m?: THREE.Matrix4, deblo = '#8d8069') {
  g.obrtno(x, y, z, [[0.075 * h, 0, deblo], [0.045 * h, 0.2 * h, deblo], [0.04 * h, 0.55 * h, deblo]], 6, m, true);
  g.mice(NA_VJETRU, x, y, z, (sjeme * 0.37) % 1, () => {
    for (let k = 0; k < 6; k++) {
      const a = k * 2.4 + sjeme, r = k === 5 ? 0 : 0.2 * h, yy = y + h * (k === 5 ? 0.74 : 0.52 + 0.1 * ((k * 0.61) % 1)), v = h * (k === 5 ? 0.25 : 0.2);
      g.obrtno(x + Math.sin(a) * r, yy, z + Math.cos(a) * r, [[0, -v * 0.8, boje[0]], [v * 0.85, -v * 0.45, boje[0]], [v, v * 0.1, boje[1]], [v * 0.62, v * 0.68, boje[2]], [0, v * 0.92, boje[2]]], 7, m, true, a);
    }
  }, m);
}

/** Čovjek koji stoji i drži motku; visina 1, gleda prema +x. */
export function dajakas(g: Gradja, m: THREE.Matrix4, motka = true) {
  const koza = '#d79f78';
  for (const [z, dx] of [[0.07, 0.09], [-0.07, -0.09]] as const) g.lice([[dx - 0.06, 0, z + 0.05], [dx + 0.06, 0, z + 0.05], [0.07, 0.48, z + 0.05], [-0.07, 0.48, z + 0.05]], '#2f4a6d', m);
  g.kutija(0, 0.22, 0, 0.13, 0.28, 0.22, '#2f4a6d', m);
  g.obrtno(0, 0.46, 0, [[0.115, 0, '#f3efe4'], [0.15, 0.24, '#fbf8f0'], [0.13, 0.34, '#fbf8f0'], [0.045, 0.38, koza], [0.045, 0.41, koza]], 9, m, true);
  g.obrtno(0.01, 0.84, 0, [[0.04, 0, koza], [0.085, 0.05, koza], [0.088, 0.1, '#4a3222'], [0.055, 0.16, '#3c281b'], [0, 0.18, '#3c281b']], 9, m, true);
  const ruka = (z: number, x1: number, y1: number, z1: number) => {
    const d = new THREE.Vector3(x1, y1 - 0.76, z1 - z), l = d.length();
    const q = new THREE.Matrix4().compose(new THREE.Vector3(0, 0.76, z), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1));
    g.obrtno(0, 0, 0, [[0.045, 0, '#fbf8f0'], [0.04, l * 0.45, '#fbf8f0'], [0.032, l * 0.5, koza], [0.034, l, koza]], 6, m.clone().multiply(q), true);
  };
  ruka(0.15, 0.24, 0.66, 0.17);
  ruka(-0.15, 0.2, 0.88, 0.12);
  if (!motka) return;
  const p = m.clone().multiply(new THREE.Matrix4().makeRotationZ(0.13).setPosition(0.27, -0.45, 0.17));
  g.obrtno(0, 0, 0, [[0.017, 0, '#c79a5a'], [0.017, 2.1, '#d9b074']], 5, p, true);
}

/** Dajak: dug i uzan ravan čamac, podignutog pramca i krme; dužina 1, ide prema +x. */
export function dajakCamac(g: Gradja, m: THREE.Matrix4, boja = '#e9e1cb', pruga = '#3f7d4a') {
  const n = 12;
  const y = (t: number) => 0.055 + 0.075 * Math.pow(Math.abs(t * 2 - 1), 3), w = (t: number) => 0.062 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t * 2 - 1), 3.5)), 0.7) + 0.006;
  for (let k = 0; k < n; k++) {
    const a = k / n, b = (k + 1) / n, xa = a - 0.5, xb = b - 0.5;
    for (const s of [1, -1]) {
      const bok: T[] = [[xa, y(a) - 0.055, w(a) * 0.72 * s], [xb, y(b) - 0.055, w(b) * 0.72 * s], [xb, y(b) - 0.012, w(b) * s], [xa, y(a) - 0.012, w(a) * s]];
      g.lice(s > 0 ? bok : bok.reverse(), boja, m);
      const pr: T[] = [[xa, y(a) - 0.012, w(a) * s], [xb, y(b) - 0.012, w(b) * s], [xb, y(b), w(b) * 1.04 * s], [xa, y(a), w(a) * 1.04 * s]];
      g.lice(s > 0 ? pr : pr.reverse(), pruga, m);
      const un: T[] = [[xa, y(a) - 0.035, 0], [xb, y(b) - 0.035, 0], [xb, y(b), w(b) * s], [xa, y(a), w(a) * s]];
      g.lice(s > 0 ? un.reverse() : un, '#b08a58', m);
    }
  }
}


/**
 * Veliko drvo blizu prozora: kvrgave krošnje obložene slikom terena istog mjesta, pa izgledaju kao lišće.
 * `sara` = koliki dio slike pokriva jednu krošnju, `boje` je [gore, dolje] i množi sliku.
 */
export interface OpisDrveta {
  /** Krošnje: [x, y, z, r] za drvo visine 1. */
  krosnje?: readonly (readonly [number, number, number, number])[];
  boje?: readonly [string, string];
  sara?: number;
  deblo?: string;
  debljina?: number;
  sjeme?: number;
  /** Grubo drvo za sredinu kadra. */
  daleko?: boolean;
  bezDebla?: boolean;
}
const KROSNJE: NonNullable<OpisDrveta['krosnje']> = [[0, 0.76, -0.02, 0.24], [-0.2, 0.6, 0.02, 0.2], [0.21, 0.62, 0.03, 0.19], [0.02, 0.54, 0.12, 0.17]];

export function drvo(g: Gradja, m: THREE.Matrix4, o: OpisDrveta = {}) {
  const s = o.sjeme ?? 0, w = o.debljina ?? 0.045, deblo = o.deblo ?? '#77695a', gore = hex(o.boje?.[0] ?? '#ffffff'), dolje = hex(o.boje?.[1] ?? '#7f8f78');
  if (!o.bezDebla) g.obrtno(0, 0, 0, [[w * 1.7, 0, tamnije(deblo, 0.75)], [w * 1.05, 0.1, deblo], [w * 0.85, 0.42, deblo], [w * 0.5, 0.62, tamnije(deblo, 0.7)]], o.daleko ? 5 : 9, m, true);
  const nu = o.daleko ? 7 : 14, nv = o.daleko ? 4 : 8, sara = o.sara ?? 0.2;
  (o.krosnje ?? KROSNJE).forEach(([x, y, z, r], i) => {
    const N = m.clone().multiply(mat(x, y, z));
    g.mice(NA_VJETRU, 0, -y * 0.6, 0, (s * 0.37 + i * 0.11) % 1, () => {
      g.polje(nu, nv, (u, v, q) => {
        // Šav je iza, a polovi su malo otvoreni, da normale budu ispravne.
        const a = (u + 0.5) * Math.PI * 2, b = (0.03 + 0.94 * v) * Math.PI;
        const k = r * (1 + 0.17 * Math.sin(a * 3 + s + i) * Math.sin(b * 4 + i) + 0.1 * Math.sin(a * 5 + b * 7 + s) * Math.sin(b));
        q.set(Math.sin(a) * Math.sin(b) * k, Math.cos(b) * k * 0.86, Math.cos(a) * Math.sin(b) * k).applyMatrix4(N);
      }, (u, v, _p, c) => c.copy(gore).lerp(dolje, Math.min(1, Math.max(0, v * 1.35 - 0.25 + 0.12 * Math.sin(u * 25 + i)))), (u, v) => [u * sara * 2 + i * 0.23 + s * 0.31, 0.92 - v * sara - (i % 3) * 0.2]);
    }, N);
  });
}

/** Prozor ili otvor s lukom na prednjoj ravni `z`; (x, y) je sredina dna. */
export function otvor(g: Gradja, x: number, y: number, w: number, h: number, zz: number, boja: string, m: THREE.Matrix4, n = 6) {
  const r = w / 2, t: T[] = [[x - r, y, zz], [x + r, y, zz]];
  for (let k = 0; k <= n; k++) t.push([x + Math.cos((k / n) * Math.PI) * r, y + h - r + Math.sin((k / n) * Math.PI) * r, zz]);
  g.lice(t, boja, m);
}

/** Deblo platana: visoko, blago krivo, s mrljama svijetle i maslinaste kore. Visina 1. */
export function platan(g: Gradja, m: THREE.Matrix4, r: number, sjeme: number) {
  const mrlje = ['#e6dfc6', '#b9b08c', '#d6ceb0', '#8f8a68', '#efe9d4'].map(hex);
  g.polje(11, 18, (u, v, q) => {
    const a = (u + 0.5) * Math.PI * 2, h = 1 - v, k = r * (1 + 0.9 * Math.pow(Math.max(0, 1 - h * 9), 2) - 0.32 * h + 0.06 * Math.sin(a * 3 + h * 9 + sjeme));
    q.set(Math.sin(a) * k + 0.03 * Math.sin(h * 5 + sjeme), h, Math.cos(a) * k).applyMatrix4(m);
  }, (u, v, _p, c) => c.copy(mrlje[Math.floor(Math.abs(Math.sin(Math.floor(u * 7 + v * 5) * 12.9 + Math.floor(v * 13 + u * 3) * 7.7 + sjeme) * 43.7)) % 5]!));
}

/** Kanta, korpa ili gajba s voćem: `boje` su [tamna, svijetla] voćke. */
export function gajba(g: Gradja, m: THREE.Matrix4, boje: readonly (readonly [string, string])[]) {
  g.kutija(0, 0, 0, 1, 0.34, 0.7, '#b98a52', m, { bez: 'dz', vrh: '#5a3d20' });
  g.kutija(0, 0.14, 0.352, 0.98, 0.05, 0.004, '#8a6030', m, { bez: 'dgzlr' });
  for (let i = 0; i < 12; i++) {
    const [t, s] = boje[i % boje.length]!;
    g.obrtno(-0.38 + (i % 4) * 0.255, 0.3, 0.22 - Math.floor(i / 4) * 0.22, [[0.1, 0, t], [0.13, 0.1, s], [0, 0.22, s]], 6, m, true);
  }
}

/** Sebilj na Baščaršiji (prema fotografijama): visina oko 0,85, poluprečnik stepenica 0,36. */
export function sebilj(g: Gradja, M: THREE.Matrix4) {
  // Kamene stepenice, kamena česma i drveni kiosk sa rešetkama i kupolom (prema fotografijama).
  g.obrtno(0, 0, 0, [[0.36, 0, '#d5cbb8'], [0.36, 0.045, '#d5cbb8'], [0.3, 0.046, '#e6dfcf'], [0.3, 0.09, '#d5cbb8'], [0.24, 0.091, '#e6dfcf']], 8, M);
  g.obrtno(0, 0.09, 0, [[0.2, 0, '#c8bca4'], [0.2, 0.17, '#e3dac6'], [0.225, 0.175, '#efe8d8'], [0.225, 0.2, '#efe8d8']], 8, M);
  g.obrtno(0, 0.29, 0, [[0.195, 0, '#7a4a28'], [0.195, 0.2, '#8f5a32'], [0.2, 0.2, '#6a3f22']], 8, M);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2, F = M.clone().multiply(mat(0, 0, 0, 1, a + Math.PI / 8));
    const z = 0.195 * Math.cos(Math.PI / 8);
    // Luk česme.
    g.lice([[-0.04, 0.1, z + 0.007], [0.04, 0.1, z + 0.007], [0.04, 0.19, z + 0.007], [0, 0.23, z + 0.007], [-0.04, 0.19, z + 0.007]], '#8b8069', F);
    // Rešetka u drvetu.
    g.sjaj = 0.9;
    g.lice([[-0.055, 0.32, z + 0.004], [0.055, 0.32, z + 0.004], [0.055, 0.46, z + 0.004], [-0.055, 0.46, z + 0.004]], '#3f2413', F);
    g.sjaj = 0;
    for (const q of [-0.055, -0.018, 0.018, 0.055]) g.kutija(q, 0.32, z + 0.006, 0.008, 0.14, 0.008, '#b67c48', F, { bez: 'dzg' });
    for (const q of [0.32, 0.365, 0.41, 0.455]) g.kutija(0, q, z + 0.006, 0.12, 0.008, 0.008, '#b67c48', F, { bez: 'dz' });
  }
  // Široka streha, pa kupola boje starog olova.
  g.obrtno(0, 0.47, 0, [[0.31, -0.02, '#5a3820'], [0.32, 0.005, '#8a5a34'], [0.2, 0.075, '#59615c'], [0.185, 0.08, '#6a736d'], [0.175, 0.15, '#6a736d'], [0.13, 0.22, '#7d8780'], [0.06, 0.265, '#929c94'], [0.018, 0.285, '#929c94']], 16, M, true);
  g.obrtno(0, 0.47, 0, [[0.2, 0, '#6a3f22'], [0.31, -0.02, '#7a4a28']], 16, M);
  g.obrtno(0, 0.75, 0, [[0.016, 0, '#d8b25a'], [0.022, 0.03, '#ecc86e'], [0.008, 0.055, '#d8b25a'], [0, 0.1, '#d8b25a']], 6, M, true);
}

export function golub(g: Gradja, P: THREE.Matrix4) {
  g.obrtno(0, 0, 0, [[0, 0, '#6b7480'], [0.018, 0.012, '#7d8793'], [0.014, 0.034, '#9aa4b0'], [0, 0.044, '#9aa4b0']], 6, P, true);
  g.obrtno(0.016, 0.03, 0, [[0, 0, '#4d5863'], [0.01, 0.012, '#4d5863'], [0, 0.024, '#5d6873']], 5, P, true);
}

/** Suncobran visine 1; `boje` se smjenjuju. */
export function suncobran(g: Gradja, m: THREE.Matrix4, boje: readonly [string, string], r = 0.52) {
  g.obrtno(0, 0, 0, [[0.018, 0, '#d8d3c6'], [0.018, 0.95, '#f4f1e8']], 5, m, true);
  const n = 10;
  const q = (i: number, f: number, y: number): T => [Math.sin((i / n) * Math.PI * 2) * r * f, y, Math.cos((i / n) * Math.PI * 2) * r * f];
  for (let k = 0; k < n; k++) {
    const c = boje[k % 2]!;
    g.lice([q(k, 1, 0.72), q(k + 1, 1, 0.72), q(k + 1, 0.6, 0.88), q(k, 0.6, 0.88)], c, m);
    g.lice([q(k, 0.6, 0.88), q(k + 1, 0.6, 0.88), [0, 0.97, 0]], c, m);
    // Resa i sjenovita unutrašnjost.
    g.lice([q(k, 1.01, 0.65), q(k + 1, 1.01, 0.65), q(k + 1, 1, 0.72), q(k, 1, 0.72)], tamnije(c, 0.9), m);
    g.lice([q(k + 1, 0.98, 0.7), q(k, 0.98, 0.7), [0, 0.8, 0]], tamnije(c, 0.42), m);
  }
  g.obrtno(0, 0.96, 0, [[0.02, 0, '#f4f1e8'], [0, 0.05, '#f4f1e8']], 5, m);
}

/** Ležaljka s podignutim naslonom, dužina 1 po x. */
export function lezaljka(g: Gradja, m: THREE.Matrix4, boja: string) {
  g.kutija(0.12, 0.17, 0, 0.72, 0.05, 0.36, boja, m, { bez: 'z' });
  for (const z of [0.16, -0.16]) for (const x of [-0.15, 0.4]) g.kutija(x, 0, z, 0.04, 0.18, 0.04, '#f2efe6', m, { bez: 'dgz' });
  g.lice([[-0.24, 0.2, 0.18], [-0.24, 0.2, -0.18], [-0.46, 0.5, -0.18], [-0.46, 0.5, 0.18]].reverse() as T[], boja, m);
  g.lice([[-0.24, 0.2, 0.18], [-0.24, 0.16, 0.18], [-0.48, 0.48, 0.18], [-0.46, 0.5, 0.18]].reverse() as T[], tamnije(boja, 0.7), m);
}

/** Palma visine 1: krivo deblo i lepeza perastih listova koji se njišu. */
export function palma(g: Gradja, m: THREE.Matrix4, sjeme = 0, nagib = 0.08) {
  const n = 7, kx = (t: number) => nagib * t * t, D = 0.72;
  for (let k = 0; k < n; k++) {
    const a = k / n, b = (k + 1) / n;
    g.obrtno(kx((a + b) / 2), a * D, 0, [[0.03 - 0.008 * a, 0, '#6d5639'], [0.035 - 0.008 * a, D / n, '#a3845a']], 7, m, true);
  }
  const vx = kx(1);
  g.obrtno(vx, D - 0.02, 0, [[0, 0, '#5d4a30'], [0.045, 0.03, '#6b5a35'], [0.03, 0.09, '#6d8a3f'], [0, 0.11, '#6d8a3f']], 7, m, true);
  const L = 13;
  g.mice(NA_VJETRU, vx, D * 0.4, 0, (sjeme * 0.37) % 1, () => {
    for (let i = 0; i < L; i++) {
      const a = (i / L) * Math.PI * 2 + sjeme, gore = i % 3 === 0 ? 0.26 : i % 3 === 1 ? 0.15 : 0.06, l = 0.36 + 0.05 * Math.sin(i * 5);
      const s = Math.sin(a), c = Math.cos(a), P = 7;
      // Luk lista: prvo gore, pa se savije dolje.
      const q = (t: number, sir: number): T => {
        const r = l * Math.sin(t * 1.35) / 0.976, y = D + 0.05 + gore * 2.1 * t - (0.24 + gore * 1.35) * t * t * 1.35;
        return [vx + s * r + c * sir, y - Math.abs(sir) * 0.75, c * r - s * sir];
      };
      // Srednje rebro i perca koja se sužavaju prema vrhu.
      for (let k = 0; k < P; k++) {
        const t0 = 0.06 + (k / P) * 0.94, t1 = 0.06 + ((k + 1.25) / P) * 0.94, w = 0.1 * Math.sin(Math.PI * Math.min(1, t0 * 0.8 + 0.18));
        const b0 = ['#4a7432', '#5d8a3a', '#527f36'][(i + k) % 3]!, b1 = '#93b554';
        for (const st of [1, -1]) {
          const f: T[] = [q(t0, 0), q((t0 + t1) / 2, w * 0.7 * st), q(Math.min(1, t1 + 0.05), w * st), q(Math.min(1, t1), 0)];
          g.lice(st > 0 ? f : [...f].reverse(), [b1, b0, b0, b1], m);
          g.lice(st > 0 ? [...f].reverse() : f, '#3a5a2a', m);
        }
      }
    }
  }, m);
}

export interface OpisCovjeka {
  gore: string;
  dolje: string;
  kosa?: string;
  koza?: string;
  sesir?: string;
  suknja?: boolean;
  sjedi?: boolean;
}

/** Jednostavan čovjek za sredinu kadra, visina 1, gleda prema +z. */
export function covjek(g: Gradja, m: THREE.Matrix4, o: OpisCovjeka) {
  const koza = o.koza ?? '#e0ac88', kosa = o.kosa ?? '#3c281b';
  const s = o.sjedi ? 0.24 : 0;
  if (o.sjedi) {
    g.kutija(0, 0.24, 0.12, 0.2, 0.1, 0.32, o.dolje, m, { bez: 'z' });
    for (const x of [-0.055, 0.055]) g.kutija(x, 0, 0.25, 0.075, 0.26, 0.08, o.dolje, m, { bez: 'dz' });
  } else if (o.suknja) {
    for (const x of [-0.05, 0.05]) g.kutija(x, 0, 0, 0.06, 0.28, 0.07, koza, m, { bez: 'dgz' });
    g.obrtno(0, 0.24, 0, [[0.16, 0, tamnije(o.dolje, 0.7)], [0.1, 0.3, o.dolje]], 7, m, true);
  } else for (const x of [-0.055, 0.055]) g.kutija(x, 0, 0, 0.085, 0.5, 0.1, o.dolje, m, { bez: 'dgz' });
  g.obrtno(0, 0.46 - s, 0, [[0.095, 0, o.gore], [0.125, 0.22, o.gore], [0.1, 0.32, o.gore], [0.035, 0.38, koza]], 7, m, true);
  for (const x of [-0.14, 0.14]) g.obrtno(x, 0.44 - s, 0.02, [[0.03, 0, koza], [0.036, 0.14, koza], [0.05, 0.16, o.gore], [0.045, 0.34, o.gore]], 4, m, true);
  g.obrtno(0, 0.82 - s, 0, [[0.05, 0, koza], [0.078, 0.07, koza], [0.076, 0.11, kosa], [0, 0.18, kosa]], 7, m, true);
  if (o.sesir) g.obrtno(0, 0.93 - s, 0, [[0.16, 0, tamnije(o.sesir, 0.8)], [0.08, 0.02, o.sesir], [0.065, 0.085, o.sesir], [0, 0.095, o.sesir]], 9, m, true);
}

/** Turistički autobus sa strane, ide prema +x; dužina 1. */
export function autobusMali(g: Gradja, m: THREE.Matrix4, boja: string, pruga: string) {
  const h = 0.29, s = 0.11;
  g.kutija(0, 0.05, 0, 1, h - 0.05, s * 2, boja, m, { bez: 'dz', vrh: tamnije(boja, 1.15) });
  g.kutija(0, 0.05, s + 0.002, 0.996, 0.05, 0.004, pruga, m, { bez: 'dgz' });
  g.lice([[-0.49, 0.1, s + 0.003], [-0.2, 0.1, s + 0.003], [-0.05, 0.145, s + 0.003], [-0.49, 0.145, s + 0.003]], pruga, m);
  g.sjaj = 0.7;
  for (let i = 0; i < 7; i++) {
    const x = -0.42 + i * 0.125;
    g.lice([[x - 0.055, 0.165, s + 0.004], [x + 0.055, 0.165, s + 0.004], [x + 0.055, 0.262, s + 0.004], [x - 0.055, 0.262, s + 0.004]], ['#2f3d4a', '#2f3d4a', '#6b8194', '#6b8194'], m);
  }
  // Vrata, čelo i farovi.
  g.lice([[0.455, 0.07, s + 0.004], [0.49, 0.07, s + 0.004], [0.49, 0.262, s + 0.004], [0.455, 0.262, s + 0.004]], '#3c4c5a', m);
  g.lice([[0.502, 0.13, s - 0.01], [0.502, 0.13, -s + 0.01], [0.502, 0.272, -s + 0.01], [0.502, 0.272, s - 0.01]], '#4c6072', m);
  g.sjaj = 3;
  g.kutija(0.5, 0.075, s - 0.03, 0.012, 0.022, 0.04, '#fff3cf', m, { bez: 'dzl' });
  g.kutija(-0.5, 0.075, s - 0.03, 0.012, 0.03, 0.03, '#b3160f', m, { bez: 'dzr' });
  g.sjaj = 0;
  for (const x of [-0.29, 0.3]) {
    const t = m.clone().multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, 0.045, s - 0.025));
    g.obrtno(0, 0, 0, [[0.046, 0, '#16181a'], [0.046, 0.032, '#16181a'], [0.026, 0.033, '#aeb5ba'], [0, 0.034, '#aeb5ba']], 10, t, true);
  }
}

/** Štand s prugastom tendom: širina 1, visina oko 1,25. `roba` slaže ono što se prodaje na tezgi (y = 0,46). */
export function stand(g: Gradja, m: THREE.Matrix4, tenda: readonly [string, string], roba?: () => void) {
  g.kutija(0, 0, 0, 0.94, 0.44, 0.42, '#8a5f38', m, { bez: 'dz', vrh: '#c99a62' });
  for (let i = 0; i < 6; i++) g.kutija(-0.4 + i * 0.16, 0.02, 0.212, 0.012, 0.4, 0.004, '#5f3f24', m, { bez: 'dgzlr' });
  for (const x of [-0.46, 0.46]) for (const z of [-0.2, 0.24]) g.kutija(x, 0, z, 0.03, 1.02, 0.03, '#6d4a2c', m, { bez: 'dgz' });
  const n = 8;
  g.mice(NA_VJETRU, 0, 0.7, 0, 0.3, () => {
    for (let i = 0; i < n; i++) {
      const a = -0.54 + (i / n) * 1.08, b = a + 1.08 / n, c = tenda[i % 2]!;
      g.lice([[a, 0.98, 0.36], [b, 0.98, 0.36], [b, 1.24, -0.06], [a, 1.24, -0.06]], c, m);
      // Resa tende.
      const s = (a + b) / 2;
      g.lice([[a, 0.98, 0.361], [a, 0.9, 0.365], [s, 0.865, 0.365], [b, 0.9, 0.365], [b, 0.98, 0.361]], tamnije(c, 0.93), m);
    }
  }, m);
  roba?.();
}
