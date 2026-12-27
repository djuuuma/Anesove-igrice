import * as THREE from 'three';
import type { Posao } from '../likovi/posao';
import { Gradja, hex } from './gradja';
import { OBALA, OBRIS, OTOCI, RIJEKE, visina } from './mapa-podaci';
import { VODA } from './napolju';

/**
 * Reljef BiH: maketa isječena tačno po obrisu države i položena na drvenu ploču, s pet rijeka i
 * Jadranom u uglu. Visine su uvećane oko dvanaest puta, da se planine vide s malog ekrana.
 */
export const X = (lo: number) => (lo - 17.68) * 2;
export const Z = (la: number) => (43.9 - la) * 2.78;
type Tacka = readonly [number, number];
type P2 = [number, number];

/** Ploča na kojoj leži maketa: pola širine i pola dubine. */
export const PLOCA = { x: 4.24, z: 4.3, rub: 0.15 } as const;
/** Debljina makete ispod najniže tačke. */
const DNO = 0.16;
const PO_KM = 0.36;

const KORAK = 0.0665;
const X0 = X(15.7), Z0 = Z(45.3);
const NX = Math.ceil((X(19.63) - X0) / KORAK), NZ = Math.ceil((Z(42.55) - Z0) / KORAK);

const slucaj = (i: number, j: number) => {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** Glatki šum 0–1. */
const sum = (x: number, z: number) => {
  const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g);
  return (slucaj(i, j) * (1 - a) + slucaj(i + 1, j) * a) * (1 - b) + (slucaj(i, j + 1) * (1 - a) + slucaj(i + 1, j + 1) * a) * b;
};

/** Mnogougao isječen poluravni `a·x + b·z ≤ c` (Sutherland–Hodgman). */
function isijeci(p: readonly Tacka[], a: number, b: number, c: number): Tacka[] {
  const o: Tacka[] = [];
  for (let k = 0; k < p.length; k++) {
    const q = p[k]!, r = p[(k + 1) % p.length]!;
    const d = a * q[0] + b * q[1] - c, e = a * r[0] + b * r[1] - c;
    if (d <= 0) o.push(q);
    if (d <= 0 !== e <= 0) {
      const t = d / (d - e);
      o.push([q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]);
    }
  }
  return o;
}

const gore = new THREE.Vector3(0, 1, 0);
const N = new THREE.Vector3();
const C = new THREE.Color();

/** Ravna ploha po mnogouglu, u poljima od `korak`, s bočnom stranom do `dno`. */
function* ploha(g: Gradja, obris: readonly Tacka[], y: number, korak: number, boji: (x: number, z: number, c: THREE.Color) => void, dno?: { y: number; boja: string }): Posao<void> {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const [x, z] of obris) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
  }
  const nx = Math.max(1, Math.ceil((x1 - x0) / korak)), nz = Math.max(1, Math.ceil((z1 - z0) / korak));
  for (let j = 0; j < nz; j++) {
    const traka = isijeci(isijeci(obris, 0, -1, -(z0 + j * korak)), 0, 1, z0 + (j + 1) * korak);
    if (traka.length > 2)
      for (let i = 0; i < nx; i++) {
        const p = isijeci(isijeci(traka, -1, 0, -(x0 + i * korak)), 1, 0, x0 + (i + 1) * korak);
        if (p.length > 2) pokrij(g, p, () => y, () => gore, boji);
      }
    if (j % 6 === 5) yield;
  }
  if (dno) for (let k = 0; k < obris.length; k++) strana(g, obris[k]!, obris[(k + 1) % obris.length]!, y, y, dno.y, dno.boja, dno.boja);
}

/** Trouglovi preko (i udubljenog) mnogougla, okrenuti prema gore. */
function pokrij(g: Gradja, p: readonly Tacka[], y: (x: number, z: number) => number, n: (x: number, z: number) => THREE.Vector3, boji: (x: number, z: number, c: THREE.Color) => void) {
  const tri = p.length === 3 ? [[0, 1, 2]] : THREE.ShapeUtils.triangulateShape(p.map(([x, z]) => new THREE.Vector2(x, z)), []);
  const od = p.map(([x, z]) => {
    boji(x, z, C);
    return g.tacka(x, y(x, z), z, n(x, z), C);
  });
  for (const [a, b, c] of tri as [number, number, number][]) {
    const A = p[a]!, B = p[b]!, D = p[c]!;
    const s = (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]);
    if (Math.abs(s) < 1e-9) continue;
    if (s < 0) g.trougao(od[a]!, od[b]!, od[c]!);
    else g.trougao(od[a]!, od[c]!, od[b]!);
  }
}

/** Uspravna strana isječka od a do b; obris ide u smjeru kazaljke, pa je vanjska strana lijevo. */
function strana(g: Gradja, a: Tacka, b: Tacka, ya: number, yb: number, dno: number, vrh: string, dolje: string) {
  g.lice([[b[0], dno, b[1]], [a[0], dno, a[1]], [a[0], ya, a[1]], [b[0], yb, b[1]]], [dolje, dolje, vrh, vrh]);
}

/** Smjer obrisa: pozitivno = kazaljka (gledano odozgo, z prema dolje). */
const smjer = (p: readonly Tacka[]) => p.reduce((s, a, k) => {
  const b = p[(k + 1) % p.length]!;
  return s + a[0] * b[1] - b[0] * a[1];
}, 0);
const uKrug = (p: readonly Tacka[]) => (smjer(p) > 0 ? p : [...p].reverse());

/** Nešto što stoji na reljefu, pa ispod sebe baca sjenu i oko sebe nema drveća. */
export interface Stoji {
  x: number;
  z: number;
  r: number;
}

export interface Reljef {
  /** Visina tla u svijetu; na ploči izvan države je 0. */
  tlo(x: number, z: number): number;
}

/** Boje po visini (km): dolina, brda, šuma, pašnjak, kamen, snijeg. */
const VISINSKE: readonly (readonly [number, string])[] = [[0, '#a3a765'], [0.12, '#8fa055'], [0.35, '#71904a'], [0.7, '#4f7a3f'], [1.05, '#3f6839'], [1.3, '#5d7442'], [1.5, '#8c8762'], [1.7, '#b3aa96'], [1.86, '#eef2f4'], [3, '#ffffff']];
const poVisini = (km: number, c: THREE.Color) => {
  let i = 1;
  while (i < VISINSKE.length - 1 && km > VISINSKE[i]![0]) i++;
  const [h0, a] = VISINSKE[i - 1]!, [h1, b] = VISINSKE[i]!;
  return c.copy(hex(a)).lerp(hex(b), Math.min(1, Math.max(0, (km - h0) / (h1 - h0))));
};

export function* napraviReljef(g: Gradja, stoji: readonly Stoji[]): Posao<Reljef> {
  const s = NX + 1;
  const H = new Float32Array(s * (NZ + 1));
  for (let j = 0; j <= NZ; j++) {
    for (let i = 0; i <= NX; i++) {
      const x = X0 + i * KORAK, z = Z0 + j * KORAK;
      const lo = x / 2 + 17.68, la = 43.9 - z / 2.78;
      // Podaci su rijetki, pa se između polja ublaže i dobiju sitne grebene.
      const d = 0.026, e = 0.019;
      const km = (visina(lo, la) * 2 + visina(lo - d, la) + visina(lo + d, la) + visina(lo, la - e) + visina(lo, la + e)) / 6;
      const greben = 1 - Math.abs(2 * sum(x * 2.6 + z * 1.1, z * 2.6 - x * 1.1) - 1);
      const sitno = sum(x * 7.5, z * 7.5) - 0.5;
      H[j * s + i] = km * PO_KM * (0.86 + 0.26 * greben + 0.22 * sitno);
    }
    if (j % 5 === 4) yield;
  }
  const naTlu = (x: number, z: number) => {
    const u = Math.min(NX - 1e-4, Math.max(0, (x - X0) / KORAK)), w = Math.min(NZ - 1e-4, Math.max(0, (z - Z0) / KORAK));
    const i = Math.floor(u), j = Math.floor(w), f = u - i, q = w - j, k = j * s + i;
    return (H[k]! * (1 - f) + H[k + 1]! * f) * (1 - q) + (H[k + s]! * (1 - f) + H[k + s + 1]! * f) * q;
  };

  // Rijeke: glatke krive po kojima se u reljef ureže korito, uvijek nizbrdo.
  const uz = new Float32Array(H.length).fill(1);
  const korita: { t: P2[]; y: number[]; w: number[] }[] = [];
  for (const [ime, put] of Object.entries(RIJEKE)) {
    const kriva = new THREE.CatmullRomCurve3(put.map(([lo, la]) => new THREE.Vector3(X(lo), 0, Z(la))), false, 'centripetal');
    const n = Math.round(kriva.getLength() / 0.045);
    const t: P2[] = [], y: number[] = [], w: number[] = [];
    let naj = 9;
    for (let k = 0; k <= n; k++) {
      const p = kriva.getPoint(k / n);
      // Sitni zavoji, kao na pravoj rijeci.
      const m = 0.02 * Math.sin(k * 0.55 + ime.length) + 0.014 * Math.sin(k * 1.3);
      t.push([p.x + m, p.z + m * 0.6]);
      naj = Math.min(naj, naTlu(p.x, p.z) * 0.72);
      y.push(naj);
      w.push(0.017 + 0.022 * Math.min(1, (k / n) * 1.6));
    }
    t.forEach(([x, z], k) => {
      const R = 3;
      const ci = Math.round((x - X0) / KORAK), cj = Math.round((z - Z0) / KORAK);
      for (let j = Math.max(0, cj - R); j <= Math.min(NZ, cj + R); j++)
        for (let i = Math.max(0, ci - R); i <= Math.min(NX, ci + R); i++) {
          const d = Math.hypot(X0 + i * KORAK - x, Z0 + j * KORAK - z) / 0.19;
          if (d >= 1) continue;
          const q = j * s + i, f = d < 0.35 ? 0 : (d - 0.35) / 0.65;
          uz[q] = Math.min(uz[q]!, f);
          H[q] = Math.min(H[q]!, y[k]! + (H[q]! - y[k]!) * f * f);
        }
    });
    korita.push({ t, y, w });
    yield;
  }

  const obris = uKrug(OBRIS.map(([lo, la]): Tacka => [X(lo), Z(la)]));
  // Polja kroz koja prolazi granica se režu, ostala su cijela ili prazna.
  const rez = new Uint8Array(NX * NZ);
  for (let k = 0; k < obris.length; k++) {
    const a = obris[k]!, b = obris[(k + 1) % obris.length]!;
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (KORAK * 0.2));
    for (let q = 0; q <= n; q++) {
      const i = Math.floor((a[0] + ((b[0] - a[0]) * q) / n - X0) / KORAK), j = Math.floor((a[1] + ((b[1] - a[1]) * q) / n - Z0) / KORAK);
      if (i >= 0 && j >= 0 && i < NX && j < NZ) rez[j * NX + i] = 1;
    }
  }
  const n3 = (x: number, z: number) => {
    const d = KORAK;
    return N.set((naTlu(x - d, z) - naTlu(x + d, z)) / (2 * d), 1, (naTlu(x, z - d) - naTlu(x, z + d)) / (2 * d)).normalize();
  };
  const sjena = (x: number, z: number) => {
    let f = 1;
    for (const m of stoji) {
      const d = Math.hypot(x - m.x - 0.13, z - m.z - 0.05) / m.r;
      if (d < 1.35) f *= 0.42 + 0.58 * Math.max(0, (d - 0.8) / 0.55);
    }
    return f;
  };
  const boji = (x: number, z: number, c: THREE.Color) => {
    const y = naTlu(x, z), km = y / PO_KM;
    const lo = x / 2 + 17.68, la = 43.9 - z / 2.78;
    poVisini(km * (0.94 + 0.2 * sum(x * 5, z * 5)), c);
    // Hercegovina i zapadna polja su krš: svijetao kamen i suha trava.
    const krs = Math.min(1, Math.max(0, (43.62 - la) * 1.5 - (lo - 17.6) * 0.12 + 0.1)) * (km < 1.75 ? 1 : 0);
    if (krs > 0) c.lerp(hex(sum(x * 13, z * 13) > 0.55 ? '#c6bb98' : '#938f5d'), krs * (0.32 + 0.36 * sum(x * 9 + 4, z * 9)));
    c.lerp(hex(sum(x * 17, z * 17) > 0.5 ? '#dfe3a0' : '#2c4a28'), 0.13);
    // Udoline su tamnije, grebeni svjetliji.
    const d = 0.2;
    const oko = (naTlu(x - d, z) + naTlu(x + d, z) + naTlu(x, z - d) + naTlu(x, z + d)) / 4;
    c.multiplyScalar(Math.min(1.32, Math.max(0.5, 1 + (y - oko) * 5.2)) * sjena(x, z));
  };
  const yT = (x: number, z: number) => DNO + naTlu(x, z);
  const uglovi = new Int32Array(H.length).fill(-1);
  const ugao = (i: number, j: number) => {
    const q = j * s + i;
    if (uglovi[q]! < 0) {
      const x = X0 + i * KORAK, z = Z0 + j * KORAK;
      boji(x, z, C);
      uglovi[q] = g.tacka(x, yT(x, z), z, n3(x, z), C);
    }
    return uglovi[q]!;
  };
  for (let j = 0; j < NZ; j++) {
    const z0 = Z0 + j * KORAK, z1 = z0 + KORAK;
    const traka = isijeci(isijeci(obris, 0, -1, -z0), 0, 1, z1);
    // Unutra je polje čija je sredina između neparnog i parnog presjeka obrisa.
    const zs = (z0 + z1) / 2;
    const presjeci: number[] = [];
    for (let k = 0; k < obris.length; k++) {
      const a = obris[k]!, b = obris[(k + 1) % obris.length]!;
      if (a[1] <= zs !== b[1] <= zs) presjeci.push(a[0] + ((b[0] - a[0]) * (zs - a[1])) / (b[1] - a[1]));
    }
    presjeci.sort((a, b) => a - b);
    for (let i = 0; i < NX; i++) {
      const x0 = X0 + i * KORAK, x1 = x0 + KORAK;
      if (!rez[j * NX + i]) {
        const xs = (x0 + x1) / 2;
        if (presjeci.filter((x) => x < xs).length % 2 === 0) continue;
        const a = ugao(i, j), b = ugao(i + 1, j), c = ugao(i + 1, j + 1), d = ugao(i, j + 1);
        // Dijagonala po kraćoj visinskoj razlici, da grebeni ne budu nazubljeni.
        if (Math.abs(H[j * s + i]! - H[(j + 1) * s + i + 1]!) < Math.abs(H[j * s + i + 1]! - H[(j + 1) * s + i]!)) {
          g.trougao(a, d, c);
          g.trougao(a, c, b);
        } else {
          g.trougao(a, d, b);
          g.trougao(b, d, c);
        }
        continue;
      }
      const p = isijeci(isijeci(traka, -1, 0, -x0), 1, 0, x1);
      if (p.length < 3) continue;
      pokrij(g, p, yT, n3, boji);
      // Rubovi koji nisu na ivici polja su granica: tu ide bočna strana.
      const na = (v: number, w: number) => Math.abs(v - w) < 1e-7;
      for (let k = 0; k < p.length; k++) {
        const a = p[k]!, b = p[(k + 1) % p.length]!;
        if ((na(a[0], x0) && na(b[0], x0)) || (na(a[0], x1) && na(b[0], x1)) || (na(a[1], z0) && na(b[1], z0)) || (na(a[1], z1) && na(b[1], z1))) continue;
        strana(g, a, b, yT(a[0], a[1]), yT(b[0], b[1]), 0, '#a07a4e', '#5f4228');
      }
    }
    if (j % 3 === 2) yield;
  }

  // Voda u koritima.
  g.sjaj = VODA * 1.1;
  for (const { t, y, w } of korita) {
    const od: number[] = [];
    t.forEach(([x, z], k) => {
      const a = t[Math.max(0, k - 1)]!, b = t[Math.min(t.length - 1, k + 1)]!;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const nx = (-(b[1] - a[1]) / l) * w[k]!, nz = ((b[0] - a[0]) / l) * w[k]!;
      const yy = DNO + y[k]! + 0.02;
      C.copy(hex('#2f86a8'));
      od.push(g.tacka(x - nx, yy, z - nz, gore, C), g.tacka(x + nx, yy, z + nz, gore, C));
    });
    for (let k = 0; k < t.length - 1; k++) {
      const a = od[k * 2]!, b = od[k * 2 + 1]!, c = od[k * 2 + 3]!, d = od[k * 2 + 2]!;
      g.trougao(a, b, c);
      g.trougao(a, c, d);
    }
  }
  g.sjaj = 0;
  yield;

  // Šuma: sitne smreke tamo gdje ih i ima, dalje od vode i od maketa.
  const tamna = ['#24492f', '#2f5a37', '#3c6a3e'];
  let kom = 0;
  for (let k = 0; k < 5200 && kom < 1250; k++) {
    const x = X0 + slucaj(k, 3) * NX * KORAK, z = Z0 + slucaj(k, 8) * NZ * KORAK;
    const i = Math.floor((x - X0) / KORAK), j = Math.floor((z - Z0) / KORAK);
    if (rez[j * NX + i] || uglovi[j * s + i]! < 0 || uglovi[(j + 1) * s + i + 1]! < 0 || uz[j * s + i]! < 0.9) continue;
    const km = naTlu(x, z) / PO_KM, la = 43.9 - z / 2.78;
    if (km < 0.3 || km > 1.62 || sum(x * 1.7 + 9, z * 1.7) < (la < 43.5 ? 0.62 : 0.4)) continue;
    if (stoji.some((m) => Math.hypot(x - m.x, z - m.z) < m.r * 1.05)) continue;
    const v = 0.055 + 0.04 * slucaj(k, 5);
    g.obrtno(x, yT(x, z) - 0.01, z, [[v * 0.42, 0, tamna[k % 3]!], [0, v * 1.5, '#6d9456']], 4, undefined, false, k);
    kom++;
    if (kom % 160 === 0) yield;
  }
  yield;
  yield* okolina(g, stoji);
  return { tlo: (x, z) => (obrisSadrzi(obris, x, z) ? yT(x, z) : 0) };
}

const obrisSadrzi = (p: readonly Tacka[], x: number, z: number) => {
  let u = false;
  for (let k = 0; k < p.length; k++) {
    const a = p[k]!, b = p[(k + 1) % p.length]!;
    if (a[1] <= z !== b[1] <= z && x < a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1])) u = !u;
  }
  return u;
};

/** Jadran kao plavi umetak u drvenoj ploči, s poluostrvom i otocima. */
function* okolina(g: Gradja, stoji: readonly Stoji[]): Posao<void> {
  const { x: PX, z: PZ, rub } = PLOCA;
  const ux = PX - rub, uz = PZ - rub, r = 0.3;
  let more: Tacka[] = OBALA.map(([lo, la]) => [X(lo), Z(la)]);
  more = [[-9, Z(43.9)], ...more, [X(18.9), 9], [-9, 9]];
  more = isijeci(isijeci(isijeci(more, -1, 0, ux), 0, 1, uz), -1, 1, ux + uz - r);
  const obala = OBALA.map(([lo, la]): Tacka => [X(lo), Z(la)]);
  const odObale = (x: number, z: number) => {
    let d = 9;
    for (const [a, b] of obala) d = Math.min(d, Math.hypot(x - a, z - b));
    return d;
  };
  g.sjaj = VODA * 0.75;
  yield* ploha(g, uKrug(more), 0.03, 0.16, (x, z, c) => {
    c.copy(hex('#4fb3b5')).lerp(hex('#1f6b95'), Math.min(1, odObale(x, z) / 0.75)).multiplyScalar(stoji.some((m) => Math.hypot(x - m.x - 0.12, z - m.z - 0.05) < m.r * 1.12) ? 0.5 : 1);
  });
  g.sjaj = 0;
  for (const o of OTOCI) {
    const p = uKrug(o.map(([lo, la]): Tacka => [X(lo), Z(la)]));
    yield* ploha(g, p, 0.1, 1, (x, z, c) => c.copy(hex(sum(x * 9, z * 9) > 0.5 ? '#b9a878' : '#8c965a')), { y: 0, boja: '#8a6a44' });
  }
}

/** Drvena ploča i sto; `uv` je iz slike drveta, pa imaju svoju mrežu. */
export function ploca(g: Gradja) {
  const { x: PX, z: PZ, rub } = PLOCA;
  // Zaobljeni uglovi.
  const krug: P2[] = [];
  const R = 0.42;
  for (const [cx, cz, a0] of [[PX - R, PZ - R, 0], [-PX + R, PZ - R, 1], [-PX + R, -PZ + R, 2], [PX - R, -PZ + R, 3]] as const)
    for (let k = 0; k <= 5; k++) {
      const a = (a0 + k / 5) * (Math.PI / 2);
      krug.push([cx + Math.cos(a) * R, cz + Math.sin(a) * R]);
    }
  const uvuci = (f: number): P2[] => krug.map(([x, z]) => [x * (1 - f / PX), z * (1 - f / PZ)]);
  const van = krug, unutra = uvuci(rub);
  // Boje preko 1 posvijetle sliku drveta: ploča je od svijetlog jasena, a sto od oraha.
  const mreza = (p: readonly P2[], y: number, r: number, zel: number, pl: number) => {
    C.setRGB(r, zel, pl);
    const od = p.map(([x, z]) => g.tacka(x, y, z, gore, C, z * 0.11 + 0.5, x * 0.11 + 0.5));
    for (let k = 1; k < od.length - 1; k++) g.trougao(od[0]!, od[k + 1]!, od[k]!);
  };
  mreza(unutra, 0, 1.6, 1.95, 2.5);
  for (let k = 0; k < van.length; k++) {
    const a = van[k]!, b = van[(k + 1) % van.length]!, c = unutra[k]!, d = unutra[(k + 1) % van.length]!;
    g.lice([[a[0], -0.34, a[1]], [a[0], 0.09, a[1]], [b[0], 0.09, b[1]], [b[0], -0.34, b[1]]], '#6b452a');
    g.lice([[a[0], 0.09, a[1]], [c[0], 0.09, c[1]], [d[0], 0.09, d[1]], [b[0], 0.09, b[1]]], '#a9774a');
    g.lice([[c[0], 0.09, c[1]], [c[0], 0, c[1]], [d[0], 0, d[1]], [d[0], 0.09, d[1]]], '#5d3b22');
  }
}

/** Sto ispod ploče, s mekom sjenom ploče i zatamnjenim rubom. */
export function sto(g: Gradja) {
  const { x: PX, z: PZ } = PLOCA;
  g.polje(30, 34, (u, w, q) => q.set((u - 0.5) * 34, -0.34, (w - 0.5) * 44), (_u, _w, p, c) => {
    const d = Math.hypot(Math.max(0, Math.abs(p.x - 0.35) - PX), Math.max(0, Math.abs(p.z - 0.3) - PZ));
    c.setRGB(0.78, 0.92, 1.15).multiplyScalar((0.3 + 0.7 * Math.min(1, d / 1.5)) * Math.max(0.2, 1.08 - Math.hypot(p.x + 1, p.z + 1) / 13));
  }, (u, w) => [w * 3.2, u * 2.4]);
}
