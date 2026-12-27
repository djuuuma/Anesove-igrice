import { K, RUKA } from './kosti';
import { bojaHex, glatko, mat, mix, stegni, talas, zvono, type Bojar, type ImeMat, type Modelar, type Tocka } from './modelar';

/**
 * Trup i odjeća. `Trup.tacka(φ, y)` daje površinu tijela (φ = 0 naprijed, + udesno), pa se jakna,
 * rever, dugmad, džepovi i kravata naslanjaju na isto tijelo i ne lebde.
 */
export interface OpisTrupa {
  ramena?: number;
  sirina?: number;
  dubina?: number;
  stomak?: number;
  grudi?: number;
  pogrbljen?: number;
}

const VISINE = [-5, -3.4, -2, -0.8, 0.3, 1.2, 1.75, 2.1, 2.4, 2.66, 2.95] as const;
const SIRINE = [1.5, 1.52, 1.5, 1.46, 1.42, 1.5, 1.5, 1.32, 0.98, 0.66, 0.5] as const;
const DUBINE = [0.98, 1.0, 0.98, 0.94, 0.94, 1.0, 0.92, 0.8, 0.66, 0.55, 0.48] as const;

function poVisini(l: readonly number[], y: number): number {
  const n = VISINE.length;
  if (y <= VISINE[0]) return l[0]!;
  for (let i = 1; i < n; i++)
    if (y <= VISINE[i]!) {
      const a = Math.max(0, i - 2), b = i - 1, d = Math.min(n - 1, i + 1);
      const f = (y - VISINE[b]!) / (VISINE[i]! - VISINE[b]!);
      const m0 = ((l[i]! - l[a]!) / (VISINE[i]! - VISINE[a]!)) * (VISINE[i]! - VISINE[b]!);
      const m1 = ((l[d]! - l[b]!) / (VISINE[d]! - VISINE[b]!)) * (VISINE[i]! - VISINE[b]!);
      const f2 = f * f, f3 = f2 * f;
      return (2 * f3 - 3 * f2 + 1) * l[b]! + (f3 - 2 * f2 + f) * m0 + (-2 * f3 + 3 * f2) * l[i]! + (f3 - f2) * m1;
    }
  return l[n - 1]!;
}

export class Trup {
  readonly rameX: number;
  constructor(readonly o: OpisTrupa) {
    this.rameX = 1.36 * (o.ramena ?? 1);
  }

  tacka(fi: number, y: number, van: number, q: Tocka) {
    const o = this.o;
    const gore = glatko(0.6, 1.7, y) * glatko(2.6, 2.0, y);
    const W = poVisini(SIRINE, y) * mix(y < 1.2 ? o.sirina ?? 1 : mix(o.sirina ?? 1, o.ramena ?? 1, glatko(1.2, 1.75, y)), o.ramena ?? 1, gore * 0.5) * (y > 2.5 ? mix(1, 1 / (o.ramena ?? 1), glatko(2.5, 2.9, y)) : 1);
    const D = poVisini(DUBINE, y) * (y < 2.4 ? o.dubina ?? 1 : 1);
    const s = Math.sin(fi), c = Math.cos(fi);
    const e = 0.82;
    let x = Math.sign(s) * Math.pow(Math.abs(s), e) * (W + van);
    let z = Math.sign(c) * Math.pow(Math.abs(c), e) * (D + van);
    const nap = Math.max(0, c);
    if (o.stomak) {
      const b = o.stomak * zvono((y + 0.7) / 1.5, 1);
      z += b * Math.pow(nap, 1.2);
      x *= 1 + b * 0.16;
    }
    if (o.grudi) z += o.grudi * 0.34 * (zvono((fi - 0.52) / 0.36, 1) + zvono((fi + 0.52) / 0.36, 1) + 0.5 * zvono(fi / 0.4, 1)) * zvono((y - 1.0) / 0.55, 1);
    if (o.pogrbljen) z += o.pogrbljen * glatko(0.4, 2.8, y) * 0.5 + (c < 0 ? -o.pogrbljen * 0.3 * zvono((y - 2) / 0.7, 1) : 0);
    q.x = x;
    q.y = y;
    q.z = z;
  }

  private a: Tocka = { x: 0, y: 0, z: 0 };
  private b: Tocka = { x: 0, y: 0, z: 0 };
  normala(fi: number, y: number, n: Tocka) {
    const { a, b } = this;
    this.tacka(fi + 0.02, y, 0, a);
    this.tacka(fi - 0.02, y, 0, b);
    const ux = a.x - b.x, uy = a.y - b.y, uz = a.z - b.z;
    this.tacka(fi, y + 0.02, 0, a);
    this.tacka(fi, y - 0.02, 0, b);
    const vx = a.x - b.x, vy = a.y - b.y, vz = a.z - b.z;
    n.x = uy * vz - uz * vy;
    n.y = uz * vx - ux * vz;
    n.z = ux * vy - uy * vx;
    const l = Math.hypot(n.x, n.y, n.z) || 1;
    n.x /= l;
    n.y /= l;
    n.z /= l;
  }

  /** Matrica za predmet naslonjen na tijelo (z = van iz tijela). */
  na(fi: number, y: number, van: number, rz = 0) {
    const p: Tocka = { x: 0, y: 0, z: 0 };
    const n: Tocka = { x: 0, y: 0, z: 0 };
    this.tacka(fi, y, 0, p);
    this.normala(fi, y, n);
    return mat(p.x + n.x * van, p.y + n.y * van, p.z + n.z * van, -Math.asin(stegni(n.y, -1, 1)), Math.atan2(n.x, n.z), rz);
  }
}

/** Sjena odjeće: ispod ruku, uz vrat i prema podu. */
const sjenaTrupa = (p: Tocka, c: { multiplyScalar(k: number): unknown }) => {
  const bok = zvono((Math.abs(p.x) - 1.5) / 0.42, 1) * glatko(1.7, 0.9, p.y) * (p.z < 0.7 ? 1 : 0.5);
  c.multiplyScalar((1 - 0.42 * bok) * (1 - 0.3 * glatko(2.2, 2.8, p.y)) * mix(0.45, 1, glatko(-4.2, -0.6, p.y)));
};

/** Nabori: uz struk, od ramena prema sredini i pod rukama. */
const nabor = (fi: number, y: number, j: number) =>
  j * (0.045 * Math.sin(fi * 6 + y * 3.1 + Math.sin(y * 2) * 1.2) * zvono((y + 0.1) / 1.0, 1)
    + 0.05 * Math.sin(y * 7 - Math.abs(fi) * 4.2) * zvono((Math.abs(fi) - 1.05) / 0.45, 1) * zvono((y - 1.05) / 0.75, 1)
    + 0.03 * talas(fi * 2.4, y * 1.7) * glatko(2.3, 1.2, y));

export interface OpisSloja {
  boja: string;
  mat?: ImeMat;
  /** Debljina iznad tijela. */
  van?: number;
  /** Otvor sprijeda: [visina, poluugao]; bez njega je sloj zatvoren. */
  otvor?: readonly (readonly [number, number])[];
  od?: number;
  doo?: number;
  nabori?: number;
  uv?: readonly [number, number];
  mreza?: readonly [number, number];
  bojar?: Bojar;
  /** Poluprečnik ruba na dnu (jakna do struka). */
  rub?: boolean;
  /** Samo prednji dio (poluugao): za slojeve koji su iza pokriveni. */
  luk?: number;
}

const saOtvora = (l: readonly (readonly [number, number])[], y: number) => {
  if (y <= l[0]![0]) return l[0]![1];
  for (let i = 1; i < l.length; i++) if (y <= l[i]![0]) return mix(l[i - 1]![1], l[i]![1], (y - l[i - 1]![0]) / (l[i]![0] - l[i - 1]![0]));
  return l[l.length - 1]![1];
};

/** Jedan sloj odjeće oko trupa (košulja, jakna, prsluk, kaput). */
export function sloj(m: Modelar, t: Trup, o: OpisSloja) {
  const [nu, nv] = o.mreza ?? (o.otvor ? [24, 13] : [22, 12]);
  const van = o.van ?? 0;
  const y1 = o.doo ?? 2.95, y0 = o.od ?? -5;
  const luk = o.luk;
  // Košulja je samo sprijeda; iza vrata je kratak pojas, da se odozgo ne vidi kroz jaknu.
  if (luk)
    m.ploha(o.mat ?? 'tkanina', 8, 2, (u, v, q) => {
      t.tacka(mix(luk - 0.1, 2 * Math.PI - luk + 0.1, u), mix(y1, 2.1, v), van, q);
    }, { boja: o.boja, kost: K.grudi, okreni: true, uv: o.uv ?? [1.6, 0.2], bojar: (_p, _n, c) => c.multiplyScalar(0.62) });
  m.ploha(o.mat ?? 'tkanina', nu, nv, (u, v, q) => {
    // Gušće pri vrhu, gdje su ramena.
    const y = mix(y1, y0, v * 0.45 + 0.55 * v * v * (0.6 + 0.4 * v));
    if (!o.otvor) {
      const k = u * 2 - 1;
      const fi = o.luk ? k * o.luk : Math.PI * (0.72 * k + 0.28 * k * k * k);
      t.tacka(fi, y, van + nabor(fi, y, o.nabori ?? 1), q);
      return;
    }
    const f0 = saOtvora(o.otvor, y);
    const i = Math.round(u * nu);
    const rub = i === 0 || i === nu;
    const k = stegni((i - 1) / (nu - 2));
    const kk = k + 0.045 * Math.sin(2 * Math.PI * k) * -1;
    const fi = f0 + (2 * Math.PI - 2 * f0) * kk;
    const f = fi > Math.PI ? fi - 2 * Math.PI : fi;
    // Desna strana ide preko lijeve.
    const preko = 0.035 * glatko(0.12, 0, k) * (f0 < 0.1 ? 1 : 0);
    t.tacka(f, y, rub ? van - 0.09 : van + preko + nabor(f, y, o.nabori ?? 1) * glatko(0, 0.12, Math.min(k, 1 - k)), q);
    if (rub) q.x *= 0.99;
  }, {
    boja: o.boja, zatvoren: !o.otvor && !o.luk, kost: K.grudi, okreni: true, uv: o.uv ?? [1.6, 1.3], lako: 1.9,
    bojar: (p, n, c, u, v) => {
      sjenaTrupa(p, c);
      o.bojar?.(p, n, c, u, v);
    },
  });
}

/** Vrat, od kragne do vilice. */
export function vrat(m: Modelar, mk: ImeMat, koza: string, r = 1) {
  const tamna = bojaHex(koza).clone().multiplyScalar(0.42).lerp(bojaHex('#5a1f18'), 0.3);
  m.ploha(mk, 14, 4, (u, v, q) => {
    const a = u * Math.PI * 2;
    const R = (0.47 + 0.05 * Math.pow(v - 0.4, 2) * 4) * r;
    q.x = Math.cos(a) * R;
    q.z = Math.sin(a) * R * 0.95 + 0.05 + (1 - v) * 0.06;
    q.y = 1.0 - v * 1.25;
  }, {
    boja: koza, zatvoren: true, kost: K.vrat, uv: [0, 0],
    bojar: (p, _n, c) => c.lerp(tamna, 0.15 + 0.6 * glatko(0.25, 0.85, p.y)),
  });
}

/** Kragna košulje s krajevima; `raskop` = otkopčana. */
export function kragna(m: Modelar, boja: string, o: { raskop?: number; duga?: number; r?: number; mat?: ImeMat; y?: number; stoji?: number } = {}) {
  const g0 = o.raskop ?? 0.15;
  const R = 0.5 * (o.r ?? 1);
  const y0 = 3.0 + (o.y ?? 0);
  const L = o.duga ?? 1;
  const nv = 6;
  m.ploha(o.mat ?? 'tkanina', 26, nv, (u, v, q) => {
    // Gušće uz krajeve, gdje su šiljci.
    const a = mix(g0, 2 * Math.PI - g0, u + 0.07 * Math.sin(2 * Math.PI * u) * -1);
    const s = Math.sin(a), c = Math.cos(a);
    const od = Math.min(a, 2 * Math.PI - a) - g0;
    const vrh = y0 - 0.17 * Math.max(0, c) + 0.04 * Math.max(0, -c) + (o.stoji ?? 0);
    const pad = 0.34 + 0.36 * L * zvono((od - 0.16) / 0.34, 1) * glatko(-0.12, 0.14, od);
    const red = Math.round(v * nv);
    const r = [0, 0.03, 0.07, 0.12, 0.13 + pad * 0.24, 0.15 + pad * 0.4, 0.1 + pad * 0.4][red]!;
    const dy = [-0.36, -0.02, 0.02, -0.05, -0.52 * pad, -pad, -pad + 0.02][red]!;
    q.x = s * (R + r);
    q.z = c * (R + r) * 0.98 + 0.06 + Math.max(0, c) * 0.06;
    q.y = vrh + dy;
  }, {
    boja, kost: K.grudi, okreni: true, uv: [2, 0.4],
    bojar: (_p, _n, c, _u, v) => c.multiplyScalar(v < 0.1 ? 0.5 : v > 0.95 ? 0.6 : 1),
  });
}

/** Rever i kragna sakoa: dvije preklopljene plohe uz otvor. */
export function rever(
  m: Modelar, t: Trup, otvor: readonly (readonly [number, number])[], boja: string,
  o: { dno: number; sirina?: number; van?: number; mat?: ImeMat; okrugao?: boolean; bezKragne?: boolean } = { dno: 0.6 },
) {
  const van = o.van ?? 0.12;
  const w = o.sirina ?? 1;
  const vrh = 2.36;
  const q2: Tocka = { x: 0, y: 0, z: 0 };
  for (const s of [-1, 1]) {
    m.ploha(o.mat ?? 'tkanina', 3, 9, (u, v, q) => {
      const y = mix(o.dno, vrh, v);
      const f0 = saOtvora(otvor, y);
      // Zarez između revera i kragne je pri vrhu.
      const sir = (o.okrugao ? 0.34 * Math.sin(Math.PI * Math.min(1, v * 0.62 + 0.04)) + 0.06 : v < 0.86 ? mix(0.03, 0.46, Math.pow(v / 0.86, 0.8)) : mix(0.46, 0.2, (v - 0.86) / 0.14)) * w;
      const fi = f0 - 0.015 + sir * u;
      t.tacka(s * fi, y + u * 0.12 * v, van + 0.05 + 0.055 * Math.sin(Math.PI * Math.min(1, u * 0.8 + 0.2)) - (u > 0.99 ? 0.035 : 0), q2);
      q.x = q2.x;
      q.y = q2.y;
      q.z = q2.z;
    }, { boja, kost: K.grudi, okreni: s < 0, uv: [0.3, 0.8], bojar: (_p, _n, c, u) => c.multiplyScalar(u > 0.95 ? 0.66 : u < 0.05 ? 0.82 : 1.06) });
  }
  if (o.bezKragne) return;
  const f1 = saOtvora(otvor, vrh);
  m.ploha(o.mat ?? 'tkanina', 20, 5, (u, v, q) => {
    const fi = mix(f1 - 0.05, 2 * Math.PI - f1 + 0.05, u);
    const nazad = glatko(0.0, 0.32, Math.min(u, 1 - u));
    const y = mix(vrh - 0.06, 2.78, nazad);
    const red = Math.round(v * 5);
    const van2 = [-0.12, 0.1, 0.17, 0.2, 0.19, 0.12][red]!;
    const dy = [-0.24, 0.12, 0.13, 0.0, -0.2, -0.26][red]! * mix(0.75, 1.15, nazad);
    t.tacka(fi, Math.min(2.93, y + dy), van + van2 * mix(0.7, 1.2, nazad), q);
    q.y = y + dy;
  }, { boja, kost: K.grudi, okreni: true, uv: [2, 0.3], bojar: (_p, _n, c, _u, v) => c.multiplyScalar(v > 0.9 ? 0.6 : v < 0.1 ? 0.6 : 1.05) });
}

export function dugme(m: Modelar, t: Trup, fi: number, y: number, van: number, boja: string, r = 0.075) {
  const M = t.na(fi, y, van).multiply(mat(0, 0, 0, Math.PI / 2, 0, 0));
  m.tokareno('sjaj', [[0, 0.018], [r * 0.6, 0.02], [r * 0.75, 0.045], [r, 0.035], [r, 0]], 8, {
    boja, kost: K.grudi, m: M, bojar: (_p, _n, c, _u, v) => c.multiplyScalar(v < 0.4 ? 0.62 : 1),
  });
}

/** Našiven džep s poklopcem. */
export function dzep(m: Modelar, t: Trup, fi: number, y: number, van: number, w: number, h: number, boja: string, o: { poklopac?: boolean; mat?: ImeMat } = {}) {
  const komad = (y0: number, y1: number, deb: number, sirina: number) =>
    m.ploha(o.mat ?? 'tkanina', 4, 4, (u, v, q) => {
      const rub = u === 0 || u === 1 || v === 0 || v === 1;
      const k = 1.45;
      t.tacka(fi + ((u - 0.5) * sirina) / k, mix(y1, y0, v), van + (rub ? -0.01 : deb), q);
    }, { boja, kost: K.grudi, okreni: true, uv: [0.3, 0.3], lako: 1.5, bojar: (_p, _n, c, u, v) => c.multiplyScalar(u === 0 || u === 1 || v === 0 || v === 1 ? 0.55 : v > 0.7 ? 0.95 : 1.04) });
  komad(y - h, y, 0.05, w);
  if (o.poklopac) komad(y - h * 0.32, y + 0.06, 0.085, w * 1.06);
}

/** Kravata: čvor i krilo koje prati prsa. `labavo` je spušta. */
export function kravata(m: Modelar, t: Trup, boja: string, van: number, o: { labavo?: number; dno?: number; pruge?: string; sirina?: number } = {}) {
  const l = o.labavo ?? 0;
  const c2 = o.pruge ? bojaHex(o.pruge) : null;
  const w = o.sirina ?? 1;
  const y1 = 2.62 - l;
  const dno = o.dno ?? 0.1;
  m.ploha('tkanina', 4, 11, (u, v, q) => {
    const y = mix(y1 - 0.12, dno, v);
    const sir = (0.11 + 0.13 * glatko(0, 0.75, v)) * (v > 0.93 ? (1 - v) / 0.07 * 0.98 + 0.02 : 1) * w;
    const k = u * 2 - 1;
    t.tacka(0, y, van, q);
    q.x = k * sir + l * 0.12 * Math.sin(v * 3);
    q.z += 0.05 * (1 - k * k) - 0.02 * Math.abs(k) + (Math.abs(k) > 0.99 ? -0.03 : 0);
  }, {
    boja, kost: K.grudi, okreni: true, uv: [0.35, 1.6],
    bojar: (p, _n, c) => {
      if (c2 && Math.sin((p.y + p.x * 0.8) * 15) > 0.55) c.lerp(c2, 0.85);
      c.multiplyScalar(1 - 0.3 * glatko(0.12, 0.24, Math.abs(p.x)));
    },
  });
  const q: Tocka = { x: 0, y: 0, z: 0 };
  t.tacka(0, y1, van, q);
  m.ploha('tkanina', 10, 5, (u, v, r) => {
    const a = u * Math.PI * 2;
    const R = [0.02, 0.19, 0.185, 0.14, 0.115, 0.02][Math.round(v * 5)]!;
    r.x = Math.cos(a) * R * w;
    r.y = 0.14 - [0, 0.02, 0.1, 0.25, 0.3, 0.3][Math.round(v * 5)]!;
    r.z = Math.sin(a) * R * 0.62 + 0.05;
  }, { boja, zatvoren: true, kost: K.grudi, uv: [0.4, 0.3], m: mat(q.x + l * 0.02, q.y, q.z, 0.35, 0, 0), bojar: (_p, _n, c, _u, v) => c.multiplyScalar(v > 0.7 ? 0.7 : 0.98) });
}

/** Šal, rolka ili krzneni okovratnik: debeo prsten oko vrata. */
export function okoVrata(
  m: Modelar, boja: string,
  o: { mat?: ImeMat; r?: number; deb?: number; y?: number; nabori?: number; krzno?: number; visina?: number; boja2?: string; otvor?: number; uv?: readonly [number, number] } = {},
) {
  const R = o.r ?? 0.6, d = o.deb ?? 0.2, y0 = o.y ?? 2.86, n = o.nabori ?? 0.03, vis = o.visina ?? 1;
  const c2 = o.boja2 ? bojaHex(o.boja2) : null;
  const g0 = o.otvor ?? 0;
  m.ploha(o.mat ?? 'tkanina', 8, 24, (u, v, q) => {
    const a = g0 + v * (2 * Math.PI - 2 * g0);
    const b = u * Math.PI * 2;
    const kraj = g0 ? glatko(0, 0.06, v) * glatko(1, 0.94, v) : 1;
    const r = d * mix(0.25, 1, kraj) * (1 + (n / d) * Math.sin(b * 3 + a * 2 + Math.sin(a * 3)) + (o.krzno ?? 0) * (Math.sin(a * 21 + b * 4) * Math.sin(b * 7 - a * 5) + 0.6 * talas(a * 9, b * 5)));
    const RR = R + Math.cos(b) * r;
    q.x = Math.sin(a) * RR;
    q.z = Math.cos(a) * RR * 0.98 + 0.05 + 0.08 * Math.max(0, Math.cos(a));
    q.y = y0 + Math.sin(b) * r * vis - 0.16 * Math.max(0, Math.cos(a)) + 0.06 * Math.max(0, -Math.cos(a));
  }, {
    boja, zatvoren: true, kost: K.grudi, uv: o.uv ?? [0.8, 3], okreni: true, lako: 2,
    bojar: (_p, no, c, _u, v) => {
      if (c2 && Math.sin(v * Math.PI * 2 * 9) > 0.35) c.copy(c2);
      c.multiplyScalar(0.72 + 0.32 * glatko(-0.7, 0.8, no.y));
    },
  });
}

/** Kraj šala koji visi niz prsa. */
export function krajSala(m: Modelar, t: Trup, fi: number, y1: number, y0: number, sir: number, van: number, boja: string, o: { boja2?: string; mat?: ImeMat; rese?: boolean } = {}) {
  const c2 = o.boja2 ? bojaHex(o.boja2) : null;
  m.ploha(o.mat ?? 'tkanina', 6, 9, (u, v, q) => {
    const k = u * 2 - 1;
    const y = mix(y1, y0, v);
    t.tacka(fi + k * sir * mix(0.55, 1, glatko(0, 0.4, v)), y, van + 0.09 * (1 - Math.pow(Math.abs(k), 4)) + 0.03 * Math.sin(k * 7 + v * 2), q);
  }, {
    boja, kost: K.grudi, okreni: true, uv: [0.5, 1.4],
    bojar: (_p, _n, c, u, v) => {
      if (c2 && (Math.sin(v * 34) > 0.45 || v > 0.93)) c.copy(c2);
      c.multiplyScalar(0.86 + 0.18 * Math.cos((u * 2 - 1) * 7 + v * 2));
    },
  });
  if (o.rese)
    for (let i = 0; i < 7; i++) {
      const M = t.na(fi + ((i / 6) * 2 - 1) * sir * 0.92, y0 - 0.08, van + 0.05);
      m.kvadar('tkanina', 0.05, 0.22, 0.03, 0.01, { boja: o.boja2 ?? boja, kost: K.grudi, m: M });
    }
}

/* ───────────── ruke ───────────── */

export interface OpisRukava {
  boja: string;
  mat?: ImeMat;
  r?: number;
  /** Dokle ide: 1 = do zgloba, 0,45 = podvrnut. */
  duzina?: number;
  /** Manžeta košulje koja viri. */
  manzeta?: string;
  rub?: string;
  /** Dvostruki rub (pletivo). */
  podvrnut?: boolean;
  nabori?: number;
  bojar?: Bojar;
}

const tezineRuke = (L: boolean) => (p: Tocka, _u: number, _v: number, w: number[]) => {
  const k = glatko(RUKA.nad - 0.42, RUKA.nad + 0.42, -p.y);
  w[0] = L ? K.nadlakticaL : K.nadlakticaD;
  w[1] = 1 - k;
  w[2] = L ? K.podlakticaL : K.podlakticaD;
  w[3] = k;
};

export function rukavi(m: Modelar, mk: ImeMat, koza: string, o: OpisRukava) {
  const L0 = RUKA.nad + RUKA.pod;
  const duz = o.duzina ?? 0.97;
  const R = o.r ?? 1;
  const kraj = duz < 0.9 ? RUKA.nad + RUKA.pod * (duz - 0.5) * 2 : L0 * duz;
  for (const s of [-1, 1]) {
    const L = s < 0;
    const kost = tezineRuke(L);
    const nv = 15;
    m.ploha(o.mat ?? 'tkanina', 10, nv, (u, v, q) => {
      const a = u * Math.PI * 2;
      const red = Math.round(v * nv);
      let y: number, r: number;
      if (red <= 4) {
        const b = (red / 4) * Math.PI * 0.5;
        r = Math.sin(b) * 0.47;
        y = 0.42 * Math.cos(b);
      } else {
        // Gušće oko lakta.
        const k0 = (red - 4) / (nv - 4);
        const k = k0 + 0.055 * Math.sin(2 * Math.PI * k0);
        y = -k * kraj;
        r = mix(0.47, 0.33, Math.pow(k, 0.75));
        if (red === nv) r -= 0.07;
      }
      r *= R;
      const d = -y;
      const lakat = zvono((d - RUKA.nad) / 0.55, 1);
      const c = Math.cos(a), si = Math.sin(a);
      const n = o.nabori ?? 1;
      r += n * (0.05 * Math.sin(d * 11 + si * 1.4) * lakat * (0.5 + 0.5 * si) + 0.03 * Math.sin(d * 6 + a * 2) * glatko(0.1, 0.8, d) + 0.035 * Math.sin(d * 13 + c) * zvono((d - kraj + 0.28) / 0.3, 1));
      q.x = c * r;
      q.z = si * r;
      q.y = y;
    }, {
      boja: o.boja, zatvoren: true, kost, uv: [1.1, 1], lako: 1.4,
      bojar: (p, n, c, u, v) => {
        // Unutrašnja strana i lakat su tamniji.
        c.multiplyScalar(1 - 0.34 * glatko(0.1, -1, n.x * -s) * glatko(0.2, 1.2, -p.y) - (v > 0.97 ? 0.4 : 0));
        c.multiplyScalar(1 - 0.16 * zvono((-p.y - RUKA.nad) / 0.4, 1) * (0.5 + 0.5 * n.z));
        o.bojar?.(p, n, c, u, v);
      },
    });
    const prsten = (y: number, r: number, h: number, boja: string, mt: ImeMat, deb = 0.03) =>
      m.ploha(mt, 11, 4, (u, v, q) => {
        const a = u * Math.PI * 2;
        const red = Math.round(v * 4);
        const rr = (r + [-0.07, deb, deb, 0, -0.07][red]!) * (red === 0 ? 1 : 1);
        q.x = Math.cos(a) * rr;
        q.z = Math.sin(a) * rr;
        q.y = -y - h * [0, 0.02, 0.5, 0.98, 0.94][red]!;
      }, { boja, zatvoren: true, kost, uv: [1.6, 0.25], bojar: (_p, _n, c, _u, v) => c.multiplyScalar(v > 0.9 ? 0.5 : 1) });
    if (o.podvrnut) prsten(kraj - 0.26, 0.345 * R, 0.3, o.rub ?? o.boja, o.mat ?? 'tkanina', 0.06);
    if (o.manzeta) prsten(kraj - 0.1, 0.275, 0.24, o.manzeta, 'tkanina', 0.01);
    if (duz < 0.9)
      m.ploha(mk, 10, 5, (u, v, q) => {
        const a = u * Math.PI * 2;
        const d = mix(kraj - 0.25, L0 + 0.05, v);
        const r = mix(0.3, 0.2, glatko(RUKA.nad, L0, d));
        q.x = Math.cos(a) * r * 1.05;
        q.z = Math.sin(a) * r;
        q.y = -d;
      }, { boja: koza, zatvoren: true, kost, uv: [0, 0], bojar: (_p, _n, c, _u, v) => c.multiplyScalar(0.62 + 0.38 * glatko(0, 0.35, v)) });
  }
}

/** Zglob prsta u koordinatama šake (zglob ruke u ishodištu, prsti prema −y, nadlanica prema +z). */
export const ZGLOB = { y: -0.55, kazX: 0.215 } as const;

export function sake(m: Modelar, mk: ImeMat, koza: string, o: { v?: number; nokti?: string; prsten?: string; sat?: [string, string] | null; rumen?: number } = {}) {
  const tamna = bojaHex(koza).clone().multiplyScalar(0.5).lerp(bojaHex('#7a2a1c'), 0.4);
  const crvena = bojaHex('#d0533c');
  const nokat = o.nokti ?? null;
  const V = o.v ?? 1;
  for (const s of [-1, 1]) {
    const L = s < 0;
    // Palac je prema sredini tijela: za lijevu (x < 0) na +x.
    const M = mat(0, 0, 0, 0, 0, 0, L ? V : -V, V, V);
    const saka = L ? K.sakaL : K.sakaD;
    m.ploha(mk, 11, 9, (u, v, q) => {
      const a = u * Math.PI * 2;
      const w = [0.17, 0.19, 0.2, 0.25, 0.3, 0.325, 0.33, 0.315, 0.24, 0][Math.round(v * 9)]!;
      const d = [0.15, 0.155, 0.15, 0.15, 0.155, 0.15, 0.14, 0.12, 0.08, 0][Math.round(v * 9)]!;
      const y = [0.12, 0.02, -0.08, -0.18, -0.3, -0.42, -0.53, -0.62, -0.67, -0.68][Math.round(v * 9)]!;
      const c = Math.cos(a), si = Math.sin(a);
      q.x = Math.sign(c) * Math.pow(Math.abs(c), 0.8) * w + (v > 0.3 && v < 0.75 && c > 0 ? 0.02 : 0);
      q.z = Math.sign(si) * Math.pow(Math.abs(si), 0.85) * d + (si > 0 ? 0.02 : 0);
      q.y = y;
    }, {
      boja: koza, zatvoren: true, kost: saka, m: M, uv: [0, 0],
      bojar: (p, n, c) => {
        c.lerp(tamna, 0.22 * glatko(0.2, -0.8, n.z) + 0.4 * glatko(-0.02, 0.1, p.y / V));
        c.lerp(crvena, (o.rumen ?? 0.2) * 0.45 * zvono((p.y / V + 0.6) / 0.1, 1) * glatko(0, 0.7, n.z));
      },
    });
    const prst = (x: number, duz: number, r: number, sav: number, kost: number, sir = 1) => {
      const t: [number, number, number][] = [
        [x * 0.94, -0.46, 0.02], [x, -0.6, 0.04], [x * sir, -0.6 - duz * 0.42, 0.045 - sav * 0.1],
        [x * sir, -0.6 - duz * 0.78, -0.02 - sav * 0.3], [x * sir * 0.98, -0.6 - duz, -0.1 - sav * 0.5],
      ];
      m.cijev(mk, t, (k) => r * (1 + 0.1 * zvono((k - 0.52) / 0.08, 1) + 0.07 * zvono((k - 0.77) / 0.06, 1)) * mix(1.04, 0.86, k), 7, 6, {
        boja: koza, kost, m: M, uv: [0, 0], lako: 1.7,
        bojar: (p, n, c, _u, v) => {
          c.lerp(tamna, 0.5 * glatko(0.3, 1, Math.abs(n.x)) * glatko(0.75, 0.2, v) + 0.16 * glatko(0.1, -0.8, n.z));
          c.lerp(crvena, (o.rumen ?? 0.2) * (0.6 * zvono((v - 0.52) / 0.07, 1) + 0.45 * glatko(0.8, 1, v)) * glatko(-0.2, 0.7, n.z));
          void p;
        },
      }, [1, 0.94], [0, 0, 1], true);
      const nx = x * sir * 0.98, ny = -0.6 - duz * 0.93, nz = -0.075 - sav * 0.44 + r * 0.86;
      m.elipsoid(nokat ? 'sjaj' : mk, 0, 0, 0, r * 0.66, r * 0.9, r * 0.3, 6, 3, {
        boja: nokat ?? koza, kost, uv: [0, 0], lako: nokat ? 1 : 0, m: M.clone().multiply(mat(nx, ny, nz, 0.42 + sav * 0.5, 0, 0)),
        bojar: nokat ? undefined : (_p, _n, c) => c.lerp(bojaHex('#ffe9dc'), 0.5),
      }, 0, 1);
    };
    const kz = L ? K.kaziprstL : K.kaziprstD, pr = L ? K.prstiL : K.prstiD;
    prst(0.215, 0.5, 0.088, 0.12, kz, 1.07);
    prst(0.07, 0.56, 0.092, 0.16, pr);
    prst(-0.075, 0.52, 0.088, 0.2, pr);
    prst(-0.215, 0.41, 0.076, 0.22, pr, 1.05);
    m.cijev(mk, [[0.14, -0.1, -0.02], [0.3, -0.24, -0.04], [0.43, -0.42, -0.03], [0.46, -0.6, -0.05], [0.45, -0.72, -0.09]],
      (k) => 0.112 * mix(1.15, 0.84, k) * (1 + 0.1 * zvono((k - 0.6) / 0.09, 1)), 7, 6, {
        boja: koza, kost: saka, m: M, uv: [0, 0],
        bojar: (_p, n, c, _u, v) => {
          c.lerp(tamna, 0.3 * glatko(0.4, 0, v) + 0.14 * glatko(0.1, -0.8, n.z));
          c.lerp(crvena, (o.rumen ?? 0.2) * 0.7 * glatko(0.8, 1, v));
        },
      }, [1, 0.95], [0, 0, 1], true);
    m.elipsoid(nokat ? 'sjaj' : mk, 0, 0, 0, 0.068, 0.09, 0.034, 6, 3, {
      boja: nokat ?? koza, kost: saka, uv: [0, 0], lako: nokat ? 1 : 0, m: M.clone().multiply(mat(0.455, -0.665, 0.034, 0.3, 0.2, 0)),
      bojar: nokat ? undefined : (_p, _n, c) => c.lerp(bojaHex('#ffe9dc'), 0.5),
    });
    if (o.prsten && !L)
      m.prsten('metal', 0.094, 0.02, 14, 5, { boja: o.prsten, kost: pr, m: M.clone().multiply(mat(-0.075, -0.74, 0.03, Math.PI / 2 + 0.15, 0, 0)) });
    if (o.sat && L) {
      m.prsten('sjaj', 0.2, 0.045, 18, 6, { boja: o.sat[0], kost: saka, m: M.clone().multiply(mat(0, 0.02, 0.0, Math.PI / 2, 0, 0, 1, 0.82, 1.2)) });
      m.tokareno('metal', [[0, 0.02], [0.1, 0.02], [0.105, 0.03], [0.13, 0.03], [0.14, 0], [0.13, -0.04]], 18, {
        boja: o.sat[1], kost: saka, m: M.clone().multiply(mat(0, 0.02, 0.185, Math.PI / 2, 0, 0)),
      });
      m.tokareno('sjaj', [[0, 0.034], [0.1, 0.034], [0.1, 0.02]], 14, { boja: '#f4ecd8', kost: saka, m: M.clone().multiply(mat(0, 0.02, 0.185, Math.PI / 2, 0, 0)) });
      m.kvadar('sjaj', 0.014, 0.075, 0.008, 0.002, { boja: '#1c1714', kost: saka, m: M.clone().multiply(mat(0, 0.052, 0.226)) });
      m.kvadar('sjaj', 0.055, 0.014, 0.008, 0.002, { boja: '#1c1714', kost: saka, m: M.clone().multiply(mat(0.026, 0.02, 0.226)) });
    }
  }
}
