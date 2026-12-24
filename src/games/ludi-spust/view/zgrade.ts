import * as THREE from 'three';
import { clamp } from '../logic/math';
import { krov } from './krovovi';
import { BIJELO, K, T, TAMNO_DRVO, placer, plohe, type Batch, type Ploha, type Put, type Shapes, type Tacka } from './util3d';

/**
 * Zgrade i drveće okoline (low-poly, spajaju se u mreže po dijelovima staze); sitnice uz stazu su u
 * `sitnice.ts`, krovovi u `krovovi.ts`. Lokalne koordinate: pročelje je na x = 0 i gleda prema stazi
 * (−x), zgrada ide prema +x, naprijed je −z (s `flip` za lijevu stranu +z). `uz` je smjer z iz kojeg
 * Pahuljko dolazi. Na zidu se ništa ne crta tik iznad druge plohe: prozori i natpisi imaju svoju
 * debljinu, a snijeg na krovu je nastavak krova.
 */

/** Dio svijeta: obične plohe, ono što svijetli i vozila (glatke normale, sjajni lak). */
export interface Chunk { lit: Batch; glow: Batch; auta: Batch }

/** Visina tla u odnosu na pod zgrade, u njenim lokalnim koordinatama (na strmini nije 0). */
export type Tlo = (x: number, z: number) => number;
export const RAVNO: Tlo = () => 0;

/** Natpis ili slika iz `atlasTex` na jediničnoj plohi koja gleda prema −x, u koordinatama `m`. */
export type Natpis = (ime: string, m: THREE.Matrix4) => void;

export const ZIDOVI = ['#f1ede4', '#ece4d4', '#e9dcc0', '#f3efe7', '#e4d6bd'];
/** Bojene fasade novijih kuća (prigušeno, kao stara kreč-boja). */
const FASADE = ['#d9b98c', '#b9c4bd', '#d8c6b0', '#c9b0a0', '#cfd0c4'];
export const KROVOVI = ['#5b3a26', '#6a412a', '#4e3324', '#8d4b2c'];
const CRIJEP = ['#9c4a2c', '#8d4b2c', '#a4553a', '#7a3d28'];
export const KAMEN_ZID = ['#d3c6b1', '#c8baa3', '#dccfbb', '#bfb39f'];
export const KAMEN_KROV = ['#6d6a66', '#5f5c59', '#77726b'];
const TEMELJ = '#a59f94';
const PROZOR = '#2a3444';
export const SVJETLO = '#f4cf86';
const OLOVO = '#7d8992';

/** Izgled kuće: bosanska (čatma i grede), cigla (nedovršena, s betonskim pločama), bojena ili kamena. */
interface Stil { zid: string[]; krov: string[]; ploca: string; okvir: string[]; grede: boolean }
export type StilIme = 'bosanska' | 'cigla' | 'bojena' | 'kamena';
const STIL: Record<StilIme, Stil> = {
  bosanska: { zid: ZIDOVI, krov: KROVOVI, ploca: TAMNO_DRVO, okvir: [TAMNO_DRVO, TAMNO_DRVO, '#7a5236'], grede: true },
  cigla: { zid: ['#b0644a', '#a85c40', '#b96f50'], krov: CRIJEP, ploca: '#a9a59d', okvir: ['#ece8df', '#6b4a33'], grede: false },
  bojena: { zid: FASADE, krov: CRIJEP, ploca: '#e6dfd2', okvir: ['#f1ede4', '#5a3b26', '#46604f'], grede: false },
  kamena: { zid: KAMEN_ZID, krov: KAMEN_KROV, ploca: TAMNO_DRVO, okvir: ['#5a3b26', '#6b7a5a', '#e9e2d4'], grede: false },
};

export interface KucaOpt {
  w?: number;
  d?: number;
  two?: boolean;
  /** Daleka kuća: manje detalja, ravan rub snijega. */
  simple?: boolean;
  stil?: StilIme;
  tlo?: Tlo;
  uz?: 1 | -1;
  /** Radnja u prizemlju s ovim natpisom. */
  radnja?: string;
}

const od = <X>(a: readonly X[], r: () => number): X => a[(r() * a.length) | 0];

/** Napravi crtače zgrada za oblike `GEO`; `win` = koliki dio prozora svijetli. */
export function makeZgrade(GEO: Shapes, win: number, natpis: Natpis) {
  /** Prozor na zidu x (gleda prema −x, ili okrenut za `ry`); `krila` = 1 za male i daleke. */
  const prozor = (
    lit: Put, glow: Put, r: () => number, x: number, y: number, z: number, w = 0.8, h = 0.95, ry = 0, krila: 1 | 2 = 2, okvir: string = TAMNO_DRVO,
  ) => {
    lit(krila === 2 ? GEO.okvir2 : GEO.okvir, okvir, x, y, z, 0.11, h, w, ry);
    const st = krila === 2 ? GEO.staklo2 : GEO.staklo;
    if (r() < win) glow(st, SVJETLO, x, y, z, 0.11, h, w, ry);
    else lit(st, PROZOR, x, y, z, 0.11, h, w, ry);
  };

  /** Temelj od poda (`vrh`) do ispod najnižeg tla, da ni na strmini nijedna strana ne visi. */
  const temelj = (lit: Put, tlo: Tlo, x0: number, D: number, W: number, vrh: number, boja: string = TEMELJ) => {
    let dno = -0.3;
    for (const x of [x0, x0 + D]) for (const z of [-W / 2, 0, W / 2]) dno = Math.min(dno, tlo(x, z));
    dno -= 0.5;
    lit(GEO.blok, boja, x0 + D / 2, (vrh + dno) / 2, 0, D, vrh - dno, W);
  };

  const dimnjak = (lit: Put, x: number, z: number, y0: number, y1: number, boja: string) => {
    lit(GEO.zid, boja, x, (y0 + y1) / 2, z, 0.5, y1 - y0, 0.5);
    lit(GEO.box, BIJELO, x, y1 + 0.08, z, 0.72, 0.16, 0.72);
  };

  /** Tabla s natpisom: drvena kutija bez lica, a lice je slika (nema dvije plohe jedna na drugoj). */
  const tabla = (B: Chunk, base: THREE.Matrix4, ime: string, x: number, y: number, z: number, w: number, h: number, ry = 0) => {
    const m = T(x, y, z, ry, 0.09, h, w).premultiply(base);
    B.lit.add(GEO.poledjina, TAMNO_DRVO, m);
    natpis(ime, m);
  };

  /** Vrata s okvirom i kamenim pragom do tla. */
  const vrata = (lit: Put, tlo: Tlo, z: number, boja: string) => {
    lit(GEO.okvir, TAMNO_DRVO, 0, 1.55, z, 0.1, 2.1, 1.1);
    lit(GEO.staklo, boja, 0, 1.55, z, 0.1, 2.1, 1.1);
    const dno = Math.min(tlo(-0.5, z), 0.2) - 0.3;
    lit(GEO.blok, TEMELJ, -0.55, (0.42 + dno) / 2, z, 0.8, 0.42 - dno, 1.5);
  };

  /**
   * Kuća: temelj, prizemlje (stan ili radnja), često sprat izbačen prema ulici s doksatom ili balkonom,
   * krov na četiri ili dvije vode. Prozori su i na strani s koje Pahuljko dolazi.
   */
  const kuca = (B: Chunk, base: THREE.Matrix4, r: () => number, opt: KucaOpt = {}) => {
    const lit = placer(B.lit, base), glow = placer(B.glow, base), P = plohe(B.lit, base);
    const S = STIL[opt.stil ?? 'bosanska'], tlo = opt.tlo ?? RAVNO, uz = opt.uz ?? 1, simple = !!opt.simple;
    const w = opt.w ?? 6 + r() * 3, d = opt.d ?? 5 + r() * 2, two = opt.two ?? r() < 0.72;
    const wall = od(S.zid, r), roofC = od(S.krov, r), okv = od(S.okvir, r), ry = (uz * Math.PI) / 2;
    const h1 = 2.7, h2 = two ? 2.6 : 0;
    temelj(lit, tlo, -0.15, d + 0.3, w + 0.3, 0.5);
    lit(GEO.zid, wall, d / 2, 0.5 + h1 / 2, 0, d, h1, w);
    let top = 0.5 + h1, cx = d / 2, D = d, W = w;
    // na strmini se vrata biraju ondje gdje je tlo blizu praga, a prozori gdje ih zemlja ne pokriva
    const vidi = (z: number, x = 0) => tlo(x, z) < 1.1;
    if (simple) prozor(lit, glow, r, 0, 2.0, vidi(0) ? 0 : -uz * w * 0.3, 0.9, 1, 0, 1, okv);
    else if (opt.radnja) {
      // izlog, vrata, strešica i tabla okrenuta malo prema Pahuljku
      const iz = Math.min(3, w - 2.6), zi = uz * (w / 2 - iz / 2 - 0.4), zv = zi - uz * (iz / 2 + 0.85);
      lit(GEO.okvir2, okv, 0, 1.75, zi, 0.12, 1.7, iz);
      glow(GEO.staklo2, '#f0cf92', 0, 1.75, zi, 0.12, 1.7, iz);
      vrata(lit, tlo, zv, '#7a5236');
      krov(P, r, { oblik: 'jednovodni', x: -0.65, y: 2.72, z: zi, D: 1.3, W: iz + 0.5, H: 0.45, boja: K.bordo, snijeg: 0.6, deb: 0.1 });
      tabla(B, base, opt.radnja, -1.25, 3.85, uz * (w / 2 - 1.2), 3.0, 0.8, uz * 0.7);
    } else {
      let zv = 0, naj = 1e9;
      for (const k of [-0.32, 0, 0.32]) {
        const ocjena = Math.abs(tlo(0, k * w) - 0.3) + r() * 0.7;
        if (ocjena < naj) [naj, zv] = [ocjena, k * w];
      }
      vrata(lit, tlo, zv, od(['#6a4630', '#7a5236', '#4a5a4c', '#5c2f2a'], r));
      for (const z of [-0.32 * w, 0, 0.32 * w]) if (Math.abs(z - zv) > 1.2 && vidi(z)) prozor(lit, glow, r, 0, 2.05, z, 0.8, 0.95, 0, 2, okv);
      if (vidi(uz * w / 2, d / 2)) prozor(lit, glow, r, d / 2, 2.05, uz * w / 2, 0.8, 0.95, ry, 1, okv);
    }
    if (two) {
      lit(GEO.box, S.ploca, d / 2 - 0.3, top + 0.1, 0, d + 0.9, 0.2, w + 0.5);
      cx = d / 2 - 0.3;
      D = d + 0.6;
      W = w + 0.3;
      lit(GEO.zid, wall, cx, top + 0.2 + h2 / 2, 0, D, h2, W);
      const yU = top + 0.2 + h2 / 2, F = -0.6;
      if (!simple) {
        for (const x of [d * 0.2, d * 0.66]) prozor(lit, glow, r, x, yU + 0.1, (uz * W) / 2, 0.8, 0.95, ry, 1, okv);
        const izbor = opt.radnja ? 1 : r();
        const greda = (z: number) => S.grede && lit(GEO.letva, TAMNO_DRVO, F - 0.03, yU, z, 0.06, h2, 0.14);
        for (const z of [-W / 2 + 0.07, W / 2 - 0.07]) greda(z);
        if (izbor < 0.42) {
          // doksat s tri prozora na kosnicima
          const dz = (r() - 0.5) * (w - 3.4), dw = 2.4, yd = yU + 0.1 - h2 * 0.36;
          lit(GEO.izboj, wall, F - 0.38, yU + 0.1, dz, 0.76, h2 * 0.72, dw);
          krov(P, r, { oblik: 'jednovodni', x: F - 0.5, y: yU + 0.1 + h2 * 0.36, z: dz, D: 1.0, W: dw + 0.4, H: 0.45, boja: roofC, snijeg: 0.62, deb: 0.1 });
          for (const k of [-1, 0, 1]) prozor(lit, glow, r, F - 0.76, yU + 0.2, dz + k * 0.72, 0.55, 0.85, 0, 1, okv);
          for (const k of [-1, 1]) lit(GEO.zid, TAMNO_DRVO, F - 0.3, yd - 0.3, dz + k * 0.9, 0.1, 0.75, 0.12, 0, 0, -0.6);
          for (const z of [-w * 0.36, w * 0.36]) if (Math.abs(z - dz) > 2) prozor(lit, glow, r, F, yU + 0.1, z, 0.8, 0.95, 0, 2, okv);
        } else if (izbor < 0.68) {
          // drveni balkon s ogradom i vratima
          const bz = (r() - 0.5) * (w - 4), bw = 3.2, drvo = S.grede ? '#7a5236' : '#8b8f90';
          lit(GEO.box, S.ploca, F - 0.55, top + 0.3, bz, 1.1, 0.16, bw);
          lit(GEO.zid, drvo, F - 1.05, top + 0.8, bz, 0.07, 0.84, bw);
          for (const k of [-1, 1]) {
            lit(GEO.zid, drvo, F - 0.5, top + 0.8, bz + k * (bw / 2 - 0.05), 1.0, 0.84, 0.07);
            if (S.grede) lit(GEO.zid, TAMNO_DRVO, F - 1.05, top + 2.04, bz + k * (bw / 2 - 0.08), 0.12, 1.64, 0.12);
          }
          lit(GEO.box, BIJELO, F - 1.05, top + 1.26, bz, 0.16, 0.09, bw + 0.04);
          prozor(lit, glow, r, F, top + 1.35, bz, 1.0, 1.9, 0, 2, okv);
          for (const z of [-w * 0.36, w * 0.36]) if (Math.abs(z - bz) > 2.2) prozor(lit, glow, r, F, yU + 0.1, z, 0.8, 0.95, 0, 2, okv);
        } else {
          for (const z of [-w * 0.32, 0, w * 0.32]) prozor(lit, glow, r, F, yU + 0.1, z, 0.8, 0.95, 0, 2, okv);
          for (const z of [-w * 0.16, w * 0.16]) greda(z);
        }
      } else if (r() < 0.6) prozor(lit, glow, r, F, yU, 0, 0.9, 1, 0, 1, okv);
      top += 0.2 + h2;
    }
    // krov: na četiri vode, ili na dvije sa zabatom prema Pahuljku odnosno prema ulici
    const tip = r(), pokriven = 0.52 + r() * 0.3, dvo = S.grede ? 0.72 : 0.35;
    const H = (2.6 + r() * 1.5) * (tip < dvo ? 1 : 0.8);
    const daleko = simple ? { deb: 0, streha: null } : { n: 3 };
    if (tip < dvo) krov(P, r, { oblik: 'cetverovodni', x: cx, y: top, z: 0, D: D + 1.5, W: W + 1.5, H, boja: roofC, snijeg: pokriven, ...daleko });
    else {
      const os = tip < dvo + (1 - dvo) * 0.55 ? 'z' : 'x';
      krov(P, r, {
        oblik: 'dvovodni', os, x: cx, y: top, z: 0, D: D + (os === 'z' ? 1.5 : 1.1), W: W + (os === 'z' ? 1.1 : 1.5), H, boja: roofC, snijeg: pokriven,
        zabat: { boja: wall, kraj: 0.55, strana: 0.75 }, ...daleko,
      });
      if (!simple) {
        if (os === 'z') prozor(lit, glow, r, cx, top + H * 0.36, (uz * W) / 2, 0.8, 0.9, ry, 1, okv);
        else prozor(lit, glow, r, cx - D / 2, top + H * 0.36, 0, 0.8, 0.9, 0, 1, okv);
      }
    }
    if (!simple || r() < 0.35) dimnjak(lit, cx + D * 0.18, W * 0.2 * (r() < 0.5 ? 1 : -1), top, top + H + 0.35, S.grede ? wall : '#9a5a44');
    if (!simple) {
      const zs = (r() - 0.5) * w;
      lit(GEO.kapa, BIJELO, -0.5, tlo(-0.5, zs) - 0.15, zs, 1.4, 0.75, 2.6);
    }
  };

  const kapija = (B: Chunk, base: THREE.Matrix4, roofC: string, r: () => number) => {
    const lit = placer(B.lit, base);
    for (const z of [-1.35, 1.35]) lit(GEO.zid, TAMNO_DRVO, 0, 0.95, z, 0.3, 2.9, 0.3);
    for (const k of [-1, 1]) lit(GEO.zid, k < 0 ? '#6a4630' : '#724c34', 0.05, 1.0, k * 0.6, 0.1, 2.1, 1.2);
    krov(plohe(B.lit, base), r, { oblik: 'dvovodni', os: 'z', x: 0, y: 2.25, z: 0, D: 1.3, W: 3.6, H: 0.8, boja: roofC, snijeg: 0.66, deb: 0.12 });
  };

  /** Četinar u svjetskim koordinatama (x, y, z); `daleko` = manje strana i bez donjih ploha. */
  const cetinar = (B: Chunk, x: number, y: number, z: number, sc: number, r: () => number, daleko = false) => {
    B.lit.add(daleko ? GEO.stub3 : GEO.stub6, '#4a3324', T(x, y + 0.6 * sc, z, 0, 0.36 * sc, 1.5 * sc, 0.36 * sc));
    const g = od(['#2f5d4a', '#2a5443', '#356650'], r), ry = r() * 3;
    const [grana, snijeg] = daleko ? [GEO.grana5, GEO.snijeg5] : [GEO.grana, GEO.snijeg];
    for (let k = 0; k < 3; k++) {
      const rr = (2.1 - k * 0.55) * sc, hh = 2.5 * sc;
      const m = T(x, y + (1 + k * 1.2) * sc + hh / 2, z, ry + k * 0.5, rr * 2, hh, rr * 2);
      B.lit.add(grana, g, m);
      B.lit.add(snijeg, BIJELO, m);
    }
  };

  /** Čempres (Hercegovina): visok i uzak, snijega samo pri vrhu. */
  const cempres = (B: Chunk, x: number, y: number, z: number, sc: number, r: () => number) => {
    const g = od(['#2c4a3c', '#33523f'], r);
    B.lit.add(GEO.stub3, '#4a3324', T(x, y + 0.4 * sc, z, 0, 0.3 * sc, 1.2 * sc, 0.3 * sc));
    B.lit.add(GEO.panj, g, T(x, y + 2.6 * sc, z, r() * 3, 1.7 * sc, 3.6 * sc, 1.7 * sc));
    const m = T(x, y + 6.1 * sc, z, r() * 3, 1.55 * sc, 3.8 * sc, 1.55 * sc);
    B.lit.add(GEO.grana, g, m);
    B.lit.add(GEO.snijeg, BIJELO, m);
  };

  /** Golo drvo (voćka): stablo, grane i snijeg na njima. */
  const vocka = (B: Chunk, base: THREE.Matrix4, r: () => number) => {
    const lit = placer(B.lit, base), c = '#4b3527', v = 0.85 + r() * 0.5;
    lit(GEO.panj, c, 0, 1.0 * v, 0, 0.34, 2.6 * v, 0.34);
    for (let k = 0; k < 5; k++) {
      const a = (k * Math.PI * 2) / 5 + r() * 0.7, l = 0.5 + r() * 0.2, h = (2.3 + r() * 0.7) * v;
      const lx = Math.cos(a) * l, lz = Math.sin(a) * l;
      lit(GEO.stub3, c, lx, h, lz, 0.14, 1.7, 0.14, -a, 0, -0.75);
      if (k % 2 === 0) lit(GEO.kvrga, BIJELO, lx * 1.9, h + 0.45, lz * 1.9, 0.6, 0.24, 0.6);
    }
  };

  /** Ulična svjetiljka; `lantern` = stari lampion na drvenom stubu (bob-staza). */
  const lampa = (B: Chunk, base: THREE.Matrix4, lantern = false) => {
    const lit = placer(B.lit, base), glow = placer(B.glow, base), c = lantern ? TAMNO_DRVO : '#2c3440';
    lit(GEO.stub6, c, 0, 1.55, 0, 0.15, 3.9, 0.15);
    if (!lantern) lit(GEO.blok, c, 0, 0.1, 0, 0.32, 0.6, 0.32);
    lit(GEO.box, c, 0, 3.52, 0, 0.34, 0.08, 0.34);
    if (lantern) glow(GEO.ball0, '#ffab58', 0, 3.86, 0, 0.8, 0.72, 0.8);
    else glow(GEO.zid, SVJETLO, 0, 3.76, 0, 0.3, 0.42, 0.3);
    lit(GEO.box, c, 0, 4.02, 0, 0.5, 0.1, 0.5);
    lit(GEO.kvrga, BIJELO, 0, 4.07, 0, 0.62, 0.24, 0.62, Math.PI / 4);
  };

  /** Munara (džamija ima i kubetastu zgradu; samo munara stoji iza drugih kuća). */
  const munara = (lit: Put, mx: number, mz: number, tlo: Tlo = RAVNO, zid = '#f3efe8') => {
    const dno = Math.min(0, tlo(mx, mz)) - 1.6;
    lit(GEO.blok, '#cfc8bb', mx, (2.5 + dno) / 2, mz, 2.2, 2.5 - dno, 2.2);
    lit(GEO.stub8, zid, mx, 10.5, mz, 1.6, 16.4, 1.6);
    lit(GEO.cyl, zid, mx, 17.0, mz, 2.6, 0.5, 2.6);
    lit(GEO.stub8, '#cfc8bb', mx, 17.6, mz, 2.4, 0.8, 2.4);
    lit(GEO.cyl, BIJELO, mx, 17.95, mz, 2.55, 0.16, 2.55);
    lit(GEO.stub8, zid, mx, 19.4, mz, 1.3, 3.2, 1.3);
    lit(GEO.cone, OLOVO, mx, 23.6, mz, 1.7, 5.2, 1.7);
    lit(GEO.ball0, K.oker, mx, 26.4, mz, 0.35, 0.35, 0.35);
  };

  const dzamija = (B: Chunk, base: THREE.Matrix4, r: () => number, tlo: Tlo = RAVNO) => {
    const lit = placer(B.lit, base), glow = placer(B.glow, base), P = plohe(B.lit, base), zid = '#f3efe8';
    temelj(lit, tlo, -2.6, 12.9, 12.6, 0.25);
    lit(GEO.zid, zid, 5, 3.6, 0, 10, 6.8, 12);
    krov(P, r, { oblik: 'cetverovodni', x: 5, y: 6.98, z: 0, D: 11.6, W: 13.6, H: 4.2, boja: OLOVO, sljeme: 0, snijeg: 0.7, n: 3 });
    for (const z of [-3.6, 0, 3.6]) {
      lit(GEO.okvir, TAMNO_DRVO, 0, 4.6, z, 0.12, 2.3, 1.2);
      glow(GEO.staklo, SVJETLO, 0, 4.6, z, 0.12, 2.3, 1.2);
    }
    for (const z of [-2.9, -1, 1, 2.9]) lit(GEO.stub6, zid, -2.2, 1.4, z, 0.36, 2.6, 0.36);
    lit(GEO.box, zid, -1.2, 2.75, 0, 2.4, 0.25, 6.4);
    krov(P, r, { oblik: 'jednovodni', x: -1.35, y: 2.88, z: 0, D: 2.7, W: 6.9, H: 0.9, boja: OLOVO, snijeg: 0.75, deb: 0.12 });
    munara(lit, 1.4, 7.6, tlo, zid);
  };

  /**
   * Čaršijski dućan: niska radnja s drvenim kapcima (gornji podignut kao strešica) i krovom od
   * ćeramide; `sprat` = čardak iznad radnje, `ime` = tabla s natpisom okrenuta prema Pahuljku.
   */
  const ducan = (
    B: Chunk, base: THREE.Matrix4, r: () => number, w: number, o: { tlo?: Tlo; uz?: 1 | -1; ime?: string; sprat?: boolean } = {},
  ) => {
    const lit = placer(B.lit, base), glow = placer(B.glow, base), P = plohe(B.lit, base);
    const wall = od(ZIDOVI, r), d = 4.2, tlo = o.tlo ?? RAVNO, uz = o.uz ?? 1;
    let h = 3.0;
    temelj(lit, tlo, -0.1, d + 0.2, w + 0.2, 0.3);
    lit(GEO.zid, wall, d / 2, h / 2 + 0.1, 0, d, h - 0.2, w);
    const drvo = r() < 0.5 ? '#6a4630' : '#7a5236';
    const otvoren = r() < 0.75;
    lit(GEO.okvir, TAMNO_DRVO, 0, 1.45, 0, 0.12, 2.3, w - 0.5);
    if (otvoren) {
      // otvoren dućan: donji kapak spušten kao tezga, gornji podignut, unutra svjetlo
      glow(GEO.staklo, '#e9c98d', 0, 1.45, 0, 0.12, 2.3, w - 0.5);
      lit(GEO.box, drvo, -0.6, 0.85, 0, 1.0, 0.1, w - 0.6);
      krov(P, r, { oblik: 'jednovodni', x: -0.65, y: 2.45, z: 0, D: 1.3, W: w - 0.4, H: 0.45, boja: drvo, snijeg: 0.8, deb: 0.08, streha: drvo });
      for (let z = -w / 2 + 0.8; z < w / 2 - 0.6; z += 0.75) lit(GEO.kvrga, od(['#c06b2c', '#d3a23a', '#7d1f2c', '#8a8f96'], r), -0.65, 0.9, z, 0.42, 0.26 + r() * 0.14, 0.42, r());
    } else {
      lit(GEO.staklo, drvo, 0, 1.45, 0, 0.12, 2.3, w - 0.5);
      for (const y of [0.85, 1.45, 2.05]) lit(GEO.letva, TAMNO_DRVO, -0.16, y, 0, 0.08, 0.14, w - 0.9);
    }
    if (o.sprat) {
      lit(GEO.box, TAMNO_DRVO, d / 2 - 0.35, h + 0.1, 0, d + 0.9, 0.22, w + 0.3);
      lit(GEO.zid, wall, d / 2 - 0.35, h + 1.4, 0, d + 0.6, 2.4, w + 0.1);
      const n = w > 5 ? 3 : 2, F = -0.65;
      for (let k = 0; k < n; k++) prozor(lit, glow, r, F, h + 1.5, ((k + 0.5) / n - 0.5) * (w - 0.4), 0.8, 1.1, 0, 2);
      prozor(lit, glow, r, d * 0.4, h + 1.5, (uz * (w + 0.1)) / 2, 0.8, 1.0, (uz * Math.PI) / 2, 1);
      h += 2.6;
    }
    if (o.ime) tabla(B, base, o.ime, -1.0, o.sprat ? 3.6 : 3.75, uz * (w / 2 - 0.9), 2.6, 0.7, uz * 0.75);
    krov(P, r, {
      oblik: 'cetverovodni', x: d / 2 - (o.sprat ? 0.35 : 0), y: h - 0.02, z: 0, D: d + (o.sprat ? 1.9 : 1.6), W: w + (o.sprat ? 1.0 : 0.8), H: 1.4 + r() * 0.5, boja: od(CRIJEP, r), snijeg: 0.6 + r() * 0.2, n: 2,
    });
  };

  /** Kubeta: polukugla od olova sa snijegom odozgo (snijeg počinje na rubu i podignut je za svoju debljinu). */
  const kubeta1 = (P: Ploha, x: number, y: number, z: number, R: number, H: number) => {
    const n = 8, t = (i: number, a: number, dy = 0): Tacka => {
      const f = (i / n) * Math.PI * 2;
      return [x + Math.cos(f) * Math.cos(a) * R, y + Math.sin(a) * H + dy, z - Math.sin(f) * Math.cos(a) * R];
    };
    for (let i = 0; i < n; i++) {
      P(OLOVO, t(i, 0), t(i + 1, 0), t(i + 1, 0.55), t(i, 0.55));
      P(BIJELO, t(i, 0.55), t(i + 1, 0.55), t(i + 1, 0.55, 0.2), t(i, 0.55, 0.2));
      P(BIJELO, t(i, 0.55, 0.2), t(i + 1, 0.55, 0.2), t(i + 1, 1.05, 0.2), t(i, 1.05, 0.2));
      P(BIJELO, t(i, 1.05, 0.2), t(i + 1, 1.05, 0.2), [x, y + H + 0.2, z]);
    }
  };

  /** Zgrada s olovnim kubetom (han, bezistan) iza dućana. */
  const kubeta = (B: Chunk, base: THREE.Matrix4, r: () => number, tlo: Tlo = RAVNO, n = 1 + ((r() * 3) | 0)) => {
    const lit = placer(B.lit, base), glow = placer(B.glow, base), P = plohe(B.lit, base);
    const w = 6 * n;
    temelj(lit, tlo, -0.2, 6.4, w + 0.4, 0.4);
    lit(GEO.blok, '#e8dfcf', 3, 2.4, 0, 6, 4.0, w);
    for (let k = 0; k < n; k++) {
      const z = -w / 2 + 3 + k * 6;
      lit(GEO.cyl, '#dcd2c0', 3, 4.7, z, 5.0, 0.8, 5.0);
      kubeta1(P, 3, 5.1, z, 2.3, 1.7);
      lit(GEO.ball0, K.oker, 3, 7.15, z, 0.3, 0.6, 0.3);
      prozor(lit, glow, r, 0, 2.4, z, 0.9, 1.3, 0, 1);
    }
  };

  /** Sahat-kula: visoka kamena kula sa satom i piramidalnim krovom. */
  const kula = (B: Chunk, base: THREE.Matrix4, r: () => number, tlo: Tlo = RAVNO, uz: 1 | -1 = 1) => {
    const lit = placer(B.lit, base), kamen = '#cdbfa8', dno = Math.min(0, tlo(0, 0), tlo(0, -2), tlo(0, 2)) - 1;
    lit(GEO.zid, kamen, 0, (15.4 + dno) / 2, 0, 3.4, 15.4 - dno, 3.4);
    lit(GEO.box, '#bfb29d', 0, 15.5, 0, 3.8, 0.4, 3.8);
    lit(GEO.zid, kamen, 0, 17.2, 0, 3.2, 3.2, 3.2);
    // sat prema stazi i prema Pahuljku koji dolazi
    for (const [x, z, ry] of [[-1.6, 0, 0], [0, uz * 1.6, (uz * Math.PI) / 2]]) {
      const m = T(x, 17.2, z, ry, 0.1, 2.2, 2.2).premultiply(base);
      B.lit.add(GEO.poledjina, TAMNO_DRVO, m);
      natpis('sat', m);
    }
    krov(plohe(B.lit, base), r, { oblik: 'cetverovodni', x: 0, y: 18.78, z: 0, D: 4.4, W: 4.4, H: 3.4, boja: OLOVO, snijeg: 0.62 });
  };

  /** Česma: kameno korito, stub s lulama i malim krovom. */
  const cesma = (B: Chunk, base: THREE.Matrix4, r: () => number) => {
    const lit = placer(B.lit, base), kamen = '#d6cbb8';
    lit(GEO.zid, kamen, -0.1, 0.2, 0, 1.2, 1.0, 2.2);
    lit(GEO.blok, '#9fc3d3', -0.1, 0.35, 0, 0.95, 0.5, 1.95);
    lit(GEO.zid, kamen, 0.7, 1.2, 0, 0.4, 3.0, 1.1);
    for (const z of [-0.25, 0.25]) lit(GEO.stub3, K.bakar, 0.38, 1.25, z, 0.1, 0.4, 0.1, 0, 0, Math.PI / 2);
    krov(plohe(B.lit, base), r, { oblik: 'cetverovodni', x: 0.62, y: 2.7, z: 0, D: 1.0, W: 1.6, H: 0.6, boja: OLOVO, snijeg: 0.66, deb: 0.1 });
  };

  /** Sebilj: drvena osmougaona česma s kubetom, znak čaršije. */
  const sebilj = (B: Chunk, base: THREE.Matrix4) => {
    const lit = placer(B.lit, base), glow = placer(B.glow, base), P = plohe(B.lit, base);
    lit(GEO.cyl, '#cfc5b3', 0, -0.1, 0, 5.4, 1.0, 5.4);
    lit(GEO.stub8, '#7a5236', 0, 1.2, 0, 2.6, 1.8, 2.6);
    glow(GEO.stub8, '#e9c98d', 0, 2.5, 0, 2.4, 1.0, 2.4);
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * Math.PI * 2;
      lit(GEO.zid, TAMNO_DRVO, Math.cos(a) * 1.28, 2.5, Math.sin(a) * 1.28, 0.14, 1.0, 0.14, -a);
    }
    lit(GEO.cyl, TAMNO_DRVO, 0, 3.1, 0, 4.2, 0.24, 4.2);
    kubeta1(P, 0, 3.22, 0, 1.9, 1.5);
    lit(GEO.cone6, K.oker, 0, 5.3, 0, 0.24, 0.9, 0.24);
  };

  /** Jato golubova na snijegu. */
  const golubovi = (B: Chunk, base: THREE.Matrix4, r: () => number) => {
    const lit = placer(B.lit, base);
    const n = 3 + ((r() * 4) | 0);
    for (let k = 0; k < n; k++) {
      const x = (r() - 0.5) * 2.4, z = (r() - 0.5) * 2.4, ry = r() * 6;
      lit(GEO.kvrga, r() < 0.3 ? '#9aa0a6' : '#7d848c', x, 0.06, z, 0.26, 0.24, 0.42, ry);
      lit(GEO.kvrga, '#5f666e', x + Math.sin(ry) * -0.16, 0.24, z + Math.cos(ry) * -0.16, 0.16, 0.16, 0.16, ry);
    }
  };

  /** Kamena kuća (Hercegovina): kameni zidovi, krov od kamenih ploča. */
  const kamenaKuca = (B: Chunk, base: THREE.Matrix4, r: () => number, opt: KucaOpt = {}) =>
    kuca(B, base, r, { two: r() < 0.55, ...opt, stil: 'kamena' });

  /**
   * Kameni most s jednim visokim lukom preko rijeke; `span` = raspon (m, uz lokalnu x os), `y0` = visina
   * leda rijeke, `yb` = visina obala, `dno` = dokle idu obalni stubovi.
   */
  const most = (B: Chunk, base: THREE.Matrix4, r: () => number, span: number, y0: number, yb: number, dno = y0 - 0.8) => {
    const lit = placer(B.lit, base), P = plohe(B.lit, base), kamen = '#cdbfa8', tamni = '#b4a690', donji = '#a39681';
    const n = 14, z1 = 2.1, z2 = 1.75, kraj = span / 2 + 3.2, tjeme = yb + 5.4, og = 0.75;
    // gornja linija se lomi na sredini kao na Starom mostu, a luk je polukrug od leda do ispod tjemena
    const gore = (x: number) => tjeme - (tjeme - yb - 0.9) * Math.pow(Math.abs(x) / kraj, 1.25);
    const luk = (x: number) => {
      const t = Math.min(1, Math.abs(x) / (span / 2 - 1.2));
      return t >= 1 ? y0 - 0.6 : y0 + (tjeme - 1.1 - y0) * Math.sqrt(1 - t * t);
    };
    // gušće tačke prema krajevima luka, gdje je strm
    const xs = Array.from({ length: n + 1 }, (_, k) => -Math.cos((k / n) * Math.PI) * (span / 2 - 1.2));
    xs.unshift(-kraj);
    xs.push(kraj);
    for (let k = 0; k < xs.length - 1; k++) {
      const a = xs[k], b = xs[k + 1], ga = gore(a), gb = gore(b), la = Math.min(luk(a), ga), lb = Math.min(luk(b), gb);
      for (const s of [1, -1]) {
        const red = (...t: Tacka[]) => (s > 0 ? t : t.reverse());
        P(kamen, ...red([a, la, s * z1], [b, lb, s * z1], [b, gb, s * z1], [a, ga, s * z1]));
        P(tamni, ...red([a, ga, s * z1], [b, gb, s * z1], [b, gb + og, s * z1], [a, ga + og, s * z1]));
        P(tamni, ...red([a, ga + og, s * z2], [b, gb + og, s * z2], [b, gb, s * z2], [a, ga, s * z2]));
        P(BIJELO, ...red([a, ga + og, s * z1], [b, gb + og, s * z1], [b, gb + og, s * z2], [a, ga + og, s * z2]));
      }
      P(BIJELO, [a, ga, z2], [b, gb, z2], [b, gb, -z2], [a, ga, -z2]);
      P(donji, [a, la, -z1], [b, lb, -z1], [b, lb, z1], [a, la, z1]);
    }
    for (const sx of [-1, 1]) {
      // obalni stub i kula na kraju mosta
      lit(GEO.blok, kamen, sx * (span / 2 + 1.2), (dno + yb + 0.8) / 2, 0, 4.2, yb + 0.8 - dno, 5.4);
      lit(GEO.zid, kamen, sx * (span / 2 + 4.2), (dno + yb + 7.2) / 2, 4.1, 3.6, yb + 7.2 - dno, 3.6);
      krov(P, r, { oblik: 'cetverovodni', x: sx * (span / 2 + 4.2), y: yb + 7.18, z: 4.1, D: 4.6, W: 4.6, H: 2.0, boja: KAMEN_KROV[0], snijeg: 0.68 });
    }
  };

  /** Vikendica: drvena kuća na „A“, krov skoro do zemlje, osvijetljeno pročelje prema stazi. */
  const vikendica = (B: Chunk, base: THREE.Matrix4, r: () => number, tlo: Tlo = RAVNO) => {
    const lit = placer(B.lit, base), glow = placer(B.glow, base), P = plohe(B.lit, base);
    const drvo = od(['#7a4e2d', '#6a412a', '#8a5a36'], r), w = 6 + r() * 1.6, d = 6, H = 5.6;
    temelj(lit, tlo, -1.2, d + 1.4, w + 0.4, 0.5, '#8a8f96');
    krov(P, r, { oblik: 'dvovodni', os: 'x', x: d / 2 - 0.3, y: 0.46, z: 0, D: d + 1.2, W: w + 1.0, H, boja: '#4a3226', snijeg: 0.82, n: 2, zabat: { boja: drvo, kraj: 0.8, strana: 0.5 } });
    // staklo pročelja i balkon
    const F = -0.1;
    lit(GEO.okvir2, '#efe6d4', F, 1.75, 0, 0.12, 2.1, 2.6);
    glow(GEO.staklo2, SVJETLO, F, 1.75, 0, 0.12, 2.1, 2.6);
    prozor(lit, glow, r, F, 3.9, 0, 1.0, 1.0, 0, 1, '#efe6d4');
    lit(GEO.box, TAMNO_DRVO, F - 0.6, 3.05, 0, 1.2, 0.12, 2.8);
    lit(GEO.zid, drvo, F - 1.16, 3.46, 0, 0.07, 0.7, 2.8);
    dimnjak(lit, d * 0.6, w * 0.22, 3, H + 0.9, '#8a8f96');
  };

  /** Stub žičare (čelična rešetka kao stub s prečkom). */
  const stubZicare = (B: Chunk, base: THREE.Matrix4, h: number, prag = 4.2) => {
    const lit = placer(B.lit, base), c = '#5b6470';
    lit(GEO.blok, '#8a8f96', 0, -0.4, 0, 2, 2, 2);
    for (const [x, z] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) lit(GEO.zid, c, x, h / 2, z, 0.16, h, 0.16);
    for (let y = 2.5; y < h; y += 3.2) lit(GEO.zid, c, 0, y, 0, 0.8, 0.14, 0.8);
    lit(GEO.box, c, 0, h, 0, 0.3, 0.3, prag);
    lit(GEO.box, K.bordo, 0, h + 0.4, 0, 0.5, 0.5, 0.5);
  };

  return {
    prozor, temelj, tabla, dimnjak, kuca, kapija, cetinar, cempres, vocka, lampa, munara, dzamija, ducan, kubeta, kula, cesma, sebilj, golubovi,
    kamenaKuca, most, vikendica, stubZicare,
  };
}
export type Zgrade = ReturnType<typeof makeZgrade>;

/** Koliko strma smije biti padina a da kuća ostane obična (na većoj je uža i ukopana). */
export const nagibKuce = (g: number) => clamp(1 - (Math.abs(g) - 0.3) * 0.7, 0.62, 1);
