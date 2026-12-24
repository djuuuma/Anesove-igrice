import type { MoverType, VehicleType } from '../logic/level';
import { BOJE, LAK, LAK2, Lim, naLiniji, zaobli, type Dio, type Kabina, type Trup, type ZY } from './karoserija';
import type { Put, Shapes } from './util3d';

/**
 * Vozila na stazi i pored nje (veličine kao OBSTACLE_SIZE i MOVER_SIZE u logic/level.ts), rađena po
 * mjerama i prepoznatljivim detaljima pravih: Golf 2, Fićo, Jugo 45, Stojadin (Zastava 101), Mercedes
 * W123, Lada Niva, Passat B3 karavan, VW T3, traktor IMT, gradski autobus, tramvaj Tatra K2 i kamion
 * TAM s ralicom. Bez znakova proizvođača; tablice su izmišljene. Crtaju se preko `put` u lokalnim
 * koordinatama (naprijed je −z, tlo je y = 0) i idu u mrežu s glatkim normalama i sjajnim lakom
 * (`Chunk.auta`).
 */

/** Sva vozila koja se znaju nacrtati. */
export type Vozilo = VehicleType | Exclude<MoverType, 'auto' | 'skijas'>;

/** Mercedes u ovoj boji je taksi (dobije tablu na krovu). */
const TAKSI = '#efe6cd';

/** Boje iz tog vremena, za svaki model. */
const LAKOVI: Readonly<Record<Vozilo, readonly string[]>> = {
  golf: ['#74202b', '#e4e2da', '#1f4635', '#27405f', '#8d9299', '#a3232a'],
  fico: ['#8fb3c9', '#e2d9bd', '#a8322c', '#5f8f86', '#d9b75a'],
  jugo: ['#b3261f', '#e6e1d3', '#2f5f8f', '#c9682a', '#7e1f28'],
  stojadin: ['#d0662a', '#a92c25', '#e5dcc0', '#8fb0c4', '#4c7a55'],
  mercedes: [TAKSI, '#b9a981', '#2b3444', '#7d2a2a', '#8f979c'],
  niva: ['#6b7440', '#e6e4dc', '#9c2f27', '#4d6b80', '#c2a878'],
  karavan: ['#4a5058', '#a3252a', '#dcdad2', '#1f3f58', '#2c5547'],
  kombi: ['#8c3a2b', '#4f7089', '#6f7f56', '#c08a35'],
  traktor: ['#b2261c', '#a8301f'],
  autobus: ['#c2542a', '#2f5f97', '#3f7a58'],
  tramvaj: ['#e6b323'],
  ralica: ['#d9741c'],
};

/** Boja vozila za slučajan broj `k` (0–1). */
export function bojaVozila(vrsta: Vozilo, k: number): string {
  const b = LAKOVI[vrsta];
  return b[Math.floor(k * b.length) % b.length];
}

/** Model auta koji prelazi raskrsnicu (`auto`), za slučajan broj `k` (0–1): samo oni dugi oko 4 m. */
export function modelAuta(k: number): VehicleType {
  const m: VehicleType[] = ['golf', 'stojadin', 'jugo'];
  return m[Math.floor(k * m.length) % m.length];
}

/** Desni far pokretnih vozila [x, y, z] (lijevi je u ogledalu), za svjetla naveče i noću. */
export const FAROVI: Readonly<Record<Exclude<MoverType, 'skijas'>, readonly [number, number, number]>> = {
  auto: [0.56, 0.66, -2.03], tramvaj: [0.52, 0.76, -3.45], autobus: [0.8, 0.88, -5.05], traktor: [0.37, 1.22, -1.38], ralica: [0.88, 0.86, -2.26],
};

/** Druga boja (gornji dio kombija i autobusa). */
const KREM = '#ebe4d0';

const gotovi = new Map<string, Dio[]>();

/** Nacrtaj vozilo `vrsta` u boji `boja`; `voznja` = kreće se (traktor tada ima vozača). */
export function vozilo(put: Put, _GEO: Shapes, vrsta: Vozilo, boja: string, voznja = false): void {
  const taksi = vrsta === 'mercedes' && boja === TAKSI, vozac = vrsta === 'traktor' && voznja;
  const kljuc = `${vrsta}${taksi ? '+taksi' : ''}${vozac ? '+vozac' : ''}`;
  let dijelovi = gotovi.get(kljuc);
  if (!dijelovi) {
    const l = new Lim();
    MODELI[vrsta](l);
    if (taksi) taksiTabla(l);
    if (vozac) traktorista(l);
    gotovi.set(kljuc, (dijelovi = l.gotovo()));
  }
  for (const d of dijelovi) put(d.geo, d.boja === LAK ? boja : d.boja === LAK2 ? KREM : d.boja, 0, 0, 0);
}

const MODELI: Readonly<Record<Vozilo, (l: Lim) => void>> = {
  golf, fico, jugo, stojadin, mercedes, niva, karavan, kombi, traktor, autobus, tramvaj, ralica,
};

// ---------- zajednički dijelovi ----------

/** Snijeg na krovu i na poklopcu motora. */
function podSnijegom(l: Lim, t: Trup, k: Kabina, krov = 0.09, hauba: [number, number] | null = null, sjeme = 0): void {
  l.snijeg(k.z[1] + 0.1, k.z[2] - 0.08, k.vrh - 0.08, () => k.krov + k.ispup, krov, sjeme);
  if (hauba) l.snijeg(hauba[0], hauba[1], naLiniji(t.sir, hauba[0]) - 0.13, (z) => naLiniji(t.gore, z) + 0.012, 0.055, sjeme + 2);
}

/** Retrovizori (dosežu do pune širine vozila) i kvake na vratima. */
function sitnice(l: Lim, hw: number, retro: ZY, kvake: readonly ZY[], strana: number, boja: string = BOJE.crna): void {
  l.par(boja, hw - 0.075, retro[1], retro[0], 0.15, 0.11, 0.07);
  for (const [z, y] of kvake) l.par(boja, strana, y, z, 0.035, 0.03, 0.13);
}

/** Ravna traka uz bok (guma ili hrom) između otvora za točkove. */
const traka = (l: Lim, boja: string, x: number, y: number, z0: number, z1: number, vis: number) =>
  l.par(boja, x, y, (z0 + z1) / 2, 0.03, vis, z1 - z0);

/** Zadnje svjetlo: crveno, sa žmigavcem na vanjskom kraju. */
function stop(l: Lim, x: number, y: number, z: number, w: number, h: number, zmig = 0.3): void {
  l.par(BOJE.stop, x - (w * zmig) / 2, y, z, w * (1 - zmig), h, 0.05);
  l.par(BOJE.zmig, x + (w * (1 - zmig)) / 2, y, z - 0.004, w * zmig - 0.006, h, 0.05);
}

// ---------- automobili ----------

/** Golf 2: okrugla svjetla u crnoj rešetki, debeli zadnji stub, crni branici i lukovi. */
function golf(l: Lim): void {
  const t: Trup = {
    gore: [[-1.92, 0.68], [-1.88, 0.755], [-1.75, 0.79], [-0.98, 0.9], [1.77, 0.93], [1.88, 0.88], [1.92, 0.78]],
    sir: [[-1.92, 0.745], [-1.88, 0.805], [-1.4, 0.835], [1.3, 0.835], [1.77, 0.81], [1.92, 0.765]],
    prag: 0.2, nabor: 0.67, vrata: [-0.62, 0.32, 1.1],
    tocak: { z: [-1.2, 1.22], r: 0.29, luk: 0.35, x: 0.815, s: 0.2, stil: 'celik' },
  };
  const k: Kabina = {
    z: [-0.98, -0.3, 1.36, 1.84], krov: 1.33, ispup: 0.05, dno: 0.775, vrh: 0.63,
    prozori: [
      [[-0.68, 0.97], [-0.22, 1.275], [0.27, 1.275], [0.27, 0.955]],
      [[0.37, 0.955], [0.37, 1.275], [0.97, 1.275], [1.12, 1.08], [1.08, 0.965]],
    ],
  };
  l.trup(t, k);
  l.kabina(k, t);
  podSnijegom(l, t, k, 0.075, [-1.78, -1.12]);
  // prednja strana
  l.kocka(BOJE.crna, 0, 0.66, -1.925, 1.44, 0.18, 0.06);
  l.kocka(BOJE.tamna, 0, 0.7, -1.965, 0.84, 0.018, 0.03);
  l.kocka(BOJE.tamna, 0, 0.63, -1.965, 0.84, 0.018, 0.03);
  l.okruglo(BOJE.far, BOJE.hrom, 0.565, 0.66, -1.965, 0.085, 0.03, -1);
  l.branik(BOJE.crna, -2.0, 0.42, 0.82, 0.2);
  l.par(BOJE.zmig, 0.58, 0.44, -2.0, 0.2, 0.07, 0.03);
  l.tablica(0.42, -2.03, -1);
  // zadnja strana
  l.branik(BOJE.crna, 2.0, 0.42, 0.82, 0.2);
  stop(l, 0.56, 0.72, 1.925, 0.36, 0.17);
  l.kocka(BOJE.crna, 0, 0.72, 1.925, 0.72, 0.17, 0.03);
  l.tablica(0.72, 1.955, 1);
  // crna guma po bokovima i oko točkova
  traka(l, BOJE.crna, 0.84, 0.56, -0.82, 0.84, 0.07);
  for (const z of [-1.2, 1.22]) luk(l, z, 0.29, 0.35, 0.05, 0.838);
  sitnice(l, 0.9, [-0.62, 0.98], [[0.18, 0.8], [0.96, 0.8]], 0.84);
}

/** Obruč oko otvora za točak. */
function luk(l: Lim, z: number, r: number, luk0: number, deb: number, x: number, boja: string = BOJE.crna): void {
  const N = 6, a = (i: number, q: number): ZY => {
    const u = Math.PI * (0.02 + (0.96 * i) / N);
    return [z - Math.cos(u) * q, r + Math.sin(u) * q];
  };
  const t: ZY[] = [];
  for (let i = 0; i <= N; i++) t.push(a(i, luk0 + deb));
  for (let i = N; i >= 0; i--) t.push(a(i, luk0 - 0.004));
  l.srz = { x: 0, y: r, z, pola: 0 };
  for (let i = 0; i < N; i++) {
    const [v0, v1, u1, u0] = [t[i], t[i + 1], t[2 * N - i], t[2 * N + 1 - i]];
    l.cetvorka(boja, [x - 0.01, v0[1], v0[0]], [x - 0.01, v1[1], v1[0]], [x + 0.02, u1[1], u1[0]], [x + 0.02, u0[1], u0[0]]);
  }
  l.zatvori(30);
}

/** Fićo (Zastava 750): okrugao sa svih strana, izbuljena svjetla, hromirani branici, motor pozadi. */
function fico(l: Lim): void {
  const t: Trup = {
    gore: [
      [-1.57, 0.42], [-1.55, 0.54], [-1.47, 0.65], [-1.3, 0.735], [-1.0, 0.79], [-0.74, 0.825], [1.06, 0.87], [1.26, 0.8], [1.43, 0.69], [1.54, 0.56],
      [1.57, 0.44],
    ],
    sir: [[-1.57, 0.5], [-1.47, 0.6], [-1.3, 0.655], [-1, 0.685], [1.06, 0.685], [1.26, 0.66], [1.43, 0.605], [1.57, 0.49]],
    prag: 0.2, nabor: 0.6, obod: 0.1, vrata: [-0.62, 0.24],
    tocak: { z: [-0.99, 1.0], r: 0.265, luk: 0.315, x: 0.665, s: 0.16, stil: 'hrom' },
  };
  const k: Kabina = {
    z: [-0.76, -0.33, 0.66, 1.09], krov: 1.2, ispup: 0.13, dno: 0.605, vrh: 0.505, rub: BOJE.hrom,
    prozori: [
      zaobli([[-0.53, 0.89], [-0.28, 1.155], [0.17, 1.155], [0.17, 0.88]], 0.06),
      zaobli([[0.28, 0.89], [0.28, 1.155], [0.6, 1.14], [0.82, 0.94]], 0.07),
    ],
  };
  l.trup(t, k);
  l.kabina(k, t);
  podSnijegom(l, t, k, 0.075, [-1.36, -0.86]);
  l.okruglo(BOJE.far, BOJE.hrom, 0.475, 0.595, -1.545, 0.098, 0.17, -1);
  l.okruglo(BOJE.zmig, BOJE.hrom, 0.475, 0.44, -1.555, 0.042, 0.06, -1);
  l.par(BOJE.hrom, 0.18, 0.56, -1.565, 0.24, 0.018, 0.03);
  l.oblik('valjak', BOJE.hrom, 0, 0.56, -1.56, 0.045, 0.03, 0.045, Math.PI / 2);
  for (const s of [-1, 1]) {
    l.kocka(BOJE.hrom, 0, 0.34, s * 1.61, 1.06, 0.07, 0.06);
    l.par(BOJE.hrom, 0.565, 0.34, s * 1.55, 0.05, 0.07, 0.17, 0, s * 0.35);
    l.par(BOJE.hrom, 0.3, 0.355, s * 1.635, 0.045, 0.14, 0.05);
  }
  l.tablica(0.3, -1.672, -1, 0.4);
  // rebra za hlađenje na poklopcu motora, tablica i mala svjetla
  for (let i = 0; i < 4; i++) l.kocka(BOJE.crna, 0, 0.806 - i * 0.03, 1.3 + i * 0.046, 0.52, 0.03, 0.028, 0.57);
  l.tablica(0.53, 1.605, 1, 0.42);
  l.par(BOJE.stop, 0.5, 0.56, 1.52, 0.075, 0.14, 0.06, 0, 0.4);
  l.par(BOJE.zmig, 0.5, 0.665, 1.49, 0.075, 0.05, 0.06, 0, 0.4);
  traka(l, BOJE.hrom, 0.688, 0.4, -0.64, 0.64, 0.022);
  sitnice(l, 0.72, [-0.5, 0.92], [[0.1, 0.72]], 0.69, BOJE.hrom);
}

/** Jugo 45: kratka oštra kutija, pravougaona svjetla u crnoj rešetki, strm zadnji kraj, dvoja vrata. */
function jugo(l: Lim): void {
  const t: Trup = {
    gore: [[-1.665, 0.6], [-1.64, 0.705], [-1.52, 0.745], [-0.88, 0.87], [1.53, 0.91], [1.63, 0.87], [1.665, 0.76]],
    sir: [[-1.665, 0.69], [-1.64, 0.735], [-1.2, 0.76], [1.2, 0.76], [1.53, 0.74], [1.665, 0.7]],
    prag: 0.2, nabor: 0.65, obod: 0.035, vrata: [-0.58, 0.42],
    tocak: { z: [-1.08, 1.06], r: 0.275, luk: 0.33, x: 0.74, s: 0.17, stil: 'celik' },
  };
  const k: Kabina = {
    z: [-0.88, -0.24, 1.17, 1.55], krov: 1.29, ispup: 0.045, dno: 0.71, vrh: 0.59,
    prozori: [
      [[-0.6, 0.945], [-0.19, 1.24], [0.35, 1.24], [0.35, 0.935]],
      [[0.47, 0.935], [0.47, 1.24], [0.93, 1.24], [1.02, 0.95]],
    ],
  };
  l.trup(t, k);
  l.kabina(k, t);
  podSnijegom(l, t, k, 0.075, [-1.54, -1.0], 1);
  l.kocka(BOJE.crna, 0, 0.605, -1.67, 1.32, 0.17, 0.06);
  for (const y of [0.57, 0.605, 0.64]) l.kocka(BOJE.tamna, 0, y, -1.71, 0.74, 0.012, 0.03);
  l.par(BOJE.hrom, 0.515, 0.605, -1.7, 0.27, 0.15, 0.03);
  l.par(BOJE.far, 0.515, 0.605, -1.72, 0.23, 0.115, 0.03);
  l.branik(BOJE.crna, -1.75, 0.41, 0.755, 0.17);
  l.par(BOJE.zmig, 0.56, 0.42, -1.75, 0.17, 0.055, 0.03);
  l.tablica(0.41, -1.785, -1);
  l.branik(BOJE.crna, 1.75, 0.41, 0.755, 0.17);
  stop(l, 0.53, 0.66, 1.665, 0.28, 0.17);
  l.tablica(0.66, 1.69, 1);
  l.kocka(BOJE.tamna, 0.42, 0.24, 1.7, 0.05, 0.05, 0.12);
  traka(l, BOJE.crna, 0.765, 0.52, -0.72, 0.7, 0.045);
  sitnice(l, 0.8, [-0.52, 0.95], [[0.29, 0.79]], 0.765);
}

/** Stojadin (Zastava 101): četvora vrata, kos zadnji kraj, okrugla svjetla u crnom okviru, hrom. */
function stojadin(l: Lim): void {
  const t: Trup = {
    gore: [[-1.83, 0.6], [-1.81, 0.7], [-1.72, 0.735], [-0.94, 0.85], [1.4, 0.88], [1.72, 0.87], [1.8, 0.83], [1.83, 0.74]],
    sir: [[-1.83, 0.71], [-1.72, 0.755], [-1.3, 0.785], [1.4, 0.785], [1.72, 0.765], [1.83, 0.725]],
    prag: 0.2, nabor: 0.65, obod: 0.04, vrata: [-0.66, 0.26, 1.0],
    tocak: { z: [-1.2, 1.24], r: 0.28, luk: 0.335, x: 0.765, s: 0.17, stil: 'celik' },
  };
  const k: Kabina = {
    z: [-0.94, -0.36, 0.82, 1.42], krov: 1.27, ispup: 0.05, dno: 0.73, vrh: 0.59, rub: BOJE.crna,
    prozori: [
      [[-0.68, 0.925], [-0.3, 1.22], [0.2, 1.22], [0.2, 0.92]],
      [[0.31, 0.92], [0.31, 1.22], [0.8, 1.22], [1.08, 0.95], [1.05, 0.93]],
    ],
  };
  l.trup(t, k);
  l.kabina(k, t);
  podSnijegom(l, t, k, 0.075, [-1.7, -1.08], 3);
  l.kocka(BOJE.crna, 0, 0.605, -1.835, 1.34, 0.19, 0.06);
  for (const y of [0.565, 0.605, 0.645]) l.kocka(BOJE.tamna, 0, y, -1.875, 0.8, 0.012, 0.03);
  l.okruglo(BOJE.far, BOJE.hrom, 0.535, 0.605, -1.875, 0.083, 0.03, -1);
  l.branik(BOJE.hrom, -1.92, 0.42, 0.785, 0.13, 0.08);
  l.kocka(BOJE.crna, 0, 0.42, -1.925, 1.4, 0.035, 0.02);
  l.par(BOJE.zmig, 0.735, 0.6, -1.76, 0.07, 0.09, 0.14, 0, -0.35);
  l.tablica(0.33, -1.955, -1);
  l.branik(BOJE.hrom, 1.92, 0.42, 0.785, 0.13, 0.08);
  l.kocka(BOJE.crna, 0, 0.42, 1.925, 1.4, 0.035, 0.02);
  stop(l, 0.56, 0.68, 1.83, 0.3, 0.14, 0.4);
  l.tablica(0.67, 1.86, 1);
  traka(l, BOJE.crna, 0.79, 0.545, -0.84, 0.88, 0.04);
  sitnice(l, 0.82, [-0.6, 0.93], [[0.12, 0.77], [0.86, 0.77]], 0.79);
}

/** Mercedes W123: hromirana maska, široka svjetla, tri kutije, puno hroma. */
function mercedes(l: Lim): void {
  const t: Trup = {
    gore: [
      [-2.24, 0.62], [-2.22, 0.75], [-2.12, 0.79], [-1.0, 0.9], [1.45, 0.93], [1.55, 0.925], [2.12, 0.88], [2.22, 0.82], [2.24, 0.72],
    ],
    sir: [[-2.24, 0.81], [-2.12, 0.86], [-1.6, 0.885], [1.55, 0.885], [2.12, 0.86], [2.24, 0.815]],
    prag: 0.21, nabor: 0.7, vrata: [-0.7, 0.28, 1.1],
    tocak: { z: [-1.47, 1.33], r: 0.315, luk: 0.365, x: 0.86, s: 0.19, stil: 'hrom' },
  };
  const k: Kabina = {
    z: [-1.0, -0.38, 0.93, 1.48], krov: 1.3, ispup: 0.055, dno: 0.82, vrh: 0.655, rub: BOJE.hrom,
    prozori: [
      [[-0.74, 0.975], [-0.32, 1.25], [0.22, 1.25], [0.22, 0.97]],
      [[0.33, 0.97], [0.33, 1.25], [0.88, 1.25], [1.12, 1.0], [1.08, 0.975]],
    ],
  };
  l.trup(t, k);
  l.kabina(k, t);
  podSnijegom(l, t, k, 0.075, [-2.04, -1.14], 4);
  l.snijeg(1.62, 2.12, 0.68, (z) => naLiniji(t.gore, z) + 0.012, 0.05, 5);
  // maska: hromiran okvir, tamna rešetka i uspravna rebra
  l.kocka(BOJE.hrom, 0, 0.665, -2.26, 0.48, 0.3, 0.1);
  l.par(BOJE.crna, 0.11, 0.655, -2.31, 0.18, 0.235, 0.03);
  for (const x of [0.065, 0.13]) l.par(BOJE.hrom, x, 0.655, -2.327, 0.012, 0.21, 0.02);
  l.par(BOJE.hrom, 0.5, 0.655, -2.245, 0.44, 0.19, 0.05);
  l.par(BOJE.far, 0.5, 0.655, -2.275, 0.4, 0.155, 0.03);
  l.par(BOJE.hrom, 0.5, 0.655, -2.292, 0.014, 0.135, 0.02);
  l.par(BOJE.zmig, 0.77, 0.655, -2.2, 0.09, 0.17, 0.12, 0, -0.45);
  for (const s of [-1, 1]) {
    l.branik(BOJE.hrom, s * 2.36, 0.44, 0.875, 0.15, 0.1);
    l.kocka(BOJE.crna, 0, 0.45, s * 2.365, 1.66, 0.05, 0.03);
  }
  l.tablica(0.42, -2.4, -1);
  // rebrasta zadnja svjetla i tablica među njima
  stop(l, 0.57, 0.72, 2.245, 0.46, 0.17, 0.3);
  for (const y of [0.69, 0.75]) l.par('#7d1512', 0.57, y, 2.27, 0.42, 0.014, 0.03);
  l.tablica(0.7, 2.27, 1);
  l.kocka(BOJE.tamna, -0.5, 0.25, 2.26, 0.06, 0.06, 0.14);
  traka(l, BOJE.hrom, 0.888, 0.6, -1.08, 0.94, 0.03);
  sitnice(l, 0.92, [-0.7, 0.99], [[0.14, 0.81], [0.95, 0.81]], 0.885, BOJE.hrom);
}

/** Žuta tabla na krovu taksija (umjesto natpisa tamna polja). */
function taksiTabla(l: Lim): void {
  l.kocka('#e2b31e', 0, 1.475, 0.05, 0.52, 0.14, 0.16);
  for (const s of [-1, 1]) for (const [x, w] of [[-0.17, 0.07], [-0.06, 0.08], [0.05, 0.07], [0.15, 0.05]]) {
    l.kocka(BOJE.crna, s * x, 1.48, 0.05 + s * 0.085, w, 0.075, 0.02);
  }
}

/** Lada Niva: visoka na točkovima, okrugla svjetla ispod žmigavaca, široki blatobrani. */
function niva(l: Lim): void {
  const t: Trup = {
    gore: [[-1.72, 0.76], [-1.7, 0.92], [-1.6, 0.95], [-0.93, 1.01], [1.64, 1.06], [1.72, 1.02], [1.74, 0.92]],
    sir: [[-1.72, 0.755], [-1.6, 0.795], [-1.2, 0.815], [1.2, 0.815], [1.64, 0.8], [1.74, 0.76]],
    prag: 0.37, nabor: 0.78, obod: 0.035, vrata: [-0.68, 0.24],
    tocak: { z: [-1.12, 1.08], r: 0.345, luk: 0.405, x: 0.82, s: 0.2, stil: 'celik' },
  };
  const k: Kabina = {
    z: [-0.93, -0.5, 1.32, 1.66], krov: 1.49, ispup: 0.05, dno: 0.755, vrh: 0.64,
    prozori: [
      [[-0.7, 1.09], [-0.42, 1.435], [0.15, 1.435], [0.15, 1.085]],
      [[0.3, 1.085], [0.3, 1.435], [1.12, 1.435], [1.24, 1.1]],
    ],
  };
  l.trup(t, k);
  l.kabina(k, t);
  podSnijegom(l, t, k, 0.09, [-1.62, -1.06], 5);
  l.kocka(BOJE.crna, 0, 0.75, -1.725, 1.38, 0.21, 0.06);
  for (const y of [0.7, 0.75, 0.8]) l.kocka(BOJE.tamna, 0, y, -1.765, 0.8, 0.014, 0.03);
  l.okruglo(BOJE.far, BOJE.hrom, 0.55, 0.745, -1.765, 0.092, 0.03, -1);
  l.par(BOJE.zmig, 0.6, 0.888, -1.715, 0.13, 0.055, 0.05);
  l.par(BOJE.far, 0.47, 0.888, -1.715, 0.12, 0.055, 0.05);
  for (const s of [-1, 1]) {
    l.kocka(BOJE.hrom, 0, 0.54, s * 1.82, 1.5, 0.1, 0.08);
    l.par(BOJE.crna, 0.77, 0.54, s * 1.76, 0.08, 0.13, 0.18);
    l.par(BOJE.crna, 0.36, 0.55, s * 1.853, 0.06, 0.17, 0.05);
  }
  l.tablica(0.5, -1.89, -1);
  stop(l, 0.56, 0.84, 1.735, 0.34, 0.12, 0.35);
  l.tablica(0.84, 1.765, 1);
  for (const z of [-1.12, 1.08]) luk(l, z, 0.345, 0.405, 0.05, 0.818);
  l.par(BOJE.crna, 0.71, 0.32, 1.56, 0.2, 0.26, 0.03);
  sitnice(l, 0.86, [-0.66, 1.1], [[0.1, 0.92]], 0.82);
}

/** Karavan (Passat B3): glatko lice bez rešetke, dug krov s nosačima, tri prozora sa strane. */
function karavan(l: Lim): void {
  const t: Trup = {
    gore: [[-2.17, 0.56], [-2.14, 0.68], [-2.04, 0.75], [-1.06, 0.905], [2.02, 0.95], [2.12, 0.9], [2.16, 0.78]],
    sir: [[-2.17, 0.72], [-2.04, 0.79], [-1.7, 0.83], [-1.2, 0.845], [1.5, 0.845], [2.02, 0.82], [2.16, 0.78]],
    prag: 0.2, nabor: 0.68, obod: 0.055, vrata: [-0.66, 0.26, 1.06],
    tocak: { z: [-1.35, 1.28], r: 0.305, luk: 0.36, x: 0.825, s: 0.2, stil: 'celik' },
  };
  const k: Kabina = {
    z: [-1.06, -0.3, 1.74, 2.04], krov: 1.355, ispup: 0.045, dno: 0.785, vrh: 0.64,
    prozori: [
      [[-0.74, 0.985], [-0.24, 1.3], [0.2, 1.3], [0.2, 0.975]],
      [[0.31, 0.975], [0.31, 1.3], [1.0, 1.3], [1.0, 0.98]],
      [[1.1, 0.985], [1.1, 1.3], [1.68, 1.3], [1.8, 1.0]],
    ],
  };
  l.trup(t, k);
  l.kabina(k, t);
  podSnijegom(l, t, k, 0.07, [-2.0, -1.18], 6);
  // nosači na krovu
  l.par(BOJE.crna, 0.585, 1.485, 0.72, 0.035, 0.035, 1.9);
  for (const z of [-0.16, 0.72, 1.6]) l.par(BOJE.crna, 0.585, 1.43, z, 0.04, 0.11, 0.07);
  l.par(BOJE.hrom, 0.52, 0.64, -2.165, 0.4, 0.13, 0.05);
  l.par(BOJE.far, 0.5, 0.64, -2.18, 0.34, 0.1, 0.05);
  l.par(BOJE.zmig, 0.755, 0.64, -2.12, 0.1, 0.12, 0.12, 0, -0.5);
  l.branik(BOJE.crna, -2.25, 0.41, 0.83, 0.23);
  l.kocka(BOJE.tamna, 0, 0.36, -2.255, 0.9, 0.05, 0.03);
  l.tablica(0.46, -2.285, -1);
  l.branik(BOJE.crna, 2.25, 0.41, 0.83, 0.23);
  stop(l, 0.61, 0.76, 2.165, 0.3, 0.2, 0.3);
  l.tablica(0.74, 2.19, 1);
  traka(l, BOJE.crna, 0.848, 0.55, -0.97, 0.9, 0.08);
  sitnice(l, 0.88, [-0.68, 1.0], [[0.1, 0.82], [0.9, 0.83]], 0.85);
}

/** Kombi (VW T3): ravno lice s crnom rešetkom i okruglim svjetlima, dvije boje. */
function kombi(l: Lim): void {
  const t: Trup = {
    gore: [[-2.24, 1.0], [-2.21, 1.12], [-2.02, 1.17], [2.18, 1.17], [2.24, 1.08]],
    sir: [[-2.24, 0.88], [-2.21, 0.955], [-1.6, 0.98], [1.6, 0.98], [2.18, 0.96], [2.24, 0.9]],
    prag: 0.26, nabor: 0.8, vrata: [-1.72, -0.72, 0.62], gornja: LAK,
    tocak: { z: [-1.22, 1.24], r: 0.33, luk: 0.39, x: 0.965, s: 0.22, stil: 'hrom' },
  };
  const k: Kabina = {
    z: [-2.03, -1.42, 2.02, 2.2], krov: 1.92, ispup: 0.08, dno: 0.925, vrh: 0.8, boja: LAK2, okvir: [0.08, 0.06, 0.09],
    prozori: [
      [[-1.68, 1.27], [-1.32, 1.81], [-0.82, 1.81], [-0.82, 1.27]],
      [[-0.62, 1.27], [-0.62, 1.81], [0.52, 1.81], [0.52, 1.27]],
      [[0.72, 1.27], [0.72, 1.81], [1.86, 1.81], [1.9, 1.27]],
    ],
  };
  l.trup(t, k);
  l.kabina(k, t);
  podSnijegom(l, t, k, 0.1, null, 7);
  l.kocka(BOJE.crna, 0, 0.94, -2.25, 1.68, 0.21, 0.06);
  for (const y of [0.89, 0.94, 0.99]) l.kocka(BOJE.tamna, 0, y, -2.29, 1.06, 0.014, 0.03);
  l.okruglo(BOJE.far, BOJE.hrom, 0.68, 0.94, -2.29, 0.1, 0.03, -1);
  l.kocka(BOJE.crna, 0, 0.67, -2.25, 1.2, 0.1, 0.05);
  l.par(BOJE.zmig, 0.76, 0.67, -2.245, 0.16, 0.09, 0.05);
  l.branik(BOJE.tamna, -2.35, 0.45, 0.97, 0.17);
  l.tablica(0.46, -2.385, -1);
  l.branik(BOJE.tamna, 2.35, 0.45, 0.97, 0.17);
  stop(l, 0.76, 0.9, 2.245, 0.2, 0.3, 0.3);
  l.tablica(0.78, 2.27, 1);
  l.kocka(BOJE.crna, 0, 1.05, 2.255, 0.22, 0.035, 0.04);
  traka(l, BOJE.hrom, 0.982, 0.86, -2.0, 2.0, 0.025);
  for (const y of [1.4, 1.48, 1.56, 1.64]) l.par(BOJE.crna, 0.9, y, 2.06, 0.03, 0.025, 0.1);
  sitnice(l, 1.05, [-1.62, 1.36], [[-0.86, 1.02], [0.5, 1.02]], 0.985);
}

// ---------- traktor ----------

/** Traktor (IMT 533): crvena hauba s rešetkom, veliki zadnji točkovi, blatobrani, uspravan auspuh. */
function traktor(l: Lim): void {
  const crvena = LAK;
  // hauba: zaobljen presjek od rešetke do volana
  const presjek = (z: number, w: number, y0: number, y1: number): [number, number, number][] => [
    [w, y0, z], [w, y1 - 0.13, z], [w * 0.72, y1 - 0.02, z], [0, y1 + 0.012, z],
  ];
  const st = [presjek(-1.5, 0.2, 0.74, 1.24), presjek(-1.44, 0.25, 0.7, 1.32), presjek(-1.2, 0.275, 0.72, 1.36), presjek(-0.22, 0.275, 0.94, 1.38), presjek(-0.12, 0.25, 0.96, 1.35)];
  l.srz = { x: 0, y: 1.0, z: -0.8, pola: 0.5 };
  for (let i = 1; i < st.length; i++) for (let j = 0; j < 3; j++) l.cetvorka(crvena, st[i - 1][j], st[i][j], st[i][j + 1], st[i - 1][j + 1]);
  for (const s of [st[0], st[st.length - 1]]) for (let j = 0; j < 3; j++) l.tri(crvena, [0, s[0][1], s[0][2]], s[j], s[j + 1]);
  l.zatvori(45);
  l.kocka('#8d949b', 0, 0.99, -1.51, 0.33, 0.44, 0.05);
  for (const x of [0.035, 0.1]) l.par(BOJE.crna, x, 0.99, -1.54, 0.03, 0.4, 0.03);
  l.snijeg(-1.36, -0.5, 0.2, () => 1.375, 0.05, 2);
  l.par(BOJE.crna, 0.32, 1.2, -1.22, 0.12, 0.05, 0.05);
  l.okruglo(BOJE.far, BOJE.crna, 0.37, 1.22, -1.32, 0.095, 0.14, -1);
  // motor, mjenjač, osovine
  l.kocka('#565b60', 0, 0.76, -0.72, 0.36, 0.44, 1.0);
  l.par(BOJE.tamna, 0.2, 0.84, -0.7, 0.08, 0.16, 0.5);
  l.kocka('#4a4e53', 0, 0.68, 0.35, 0.42, 0.42, 1.3);
  l.kocka(crvena, 0, 0.62, -1.3, 0.34, 0.14, 0.34);
  l.kocka('#4a4e53', 0, 0.45, -1.04, 1.1, 0.09, 0.12);
  l.kocka('#4a4e53', 0, 0.62, 0.86, 1.1, 0.26, 0.26);
  l.tockovi({ z: [-1.04], r: 0.36, luk: 0, x: 0.74, s: 0.17, stil: 'celik' }, 12, '#b9b3a8');
  l.tockovi({ z: [0.92], r: 0.62, luk: 0, x: 0.9, s: 0.31, stil: 'celik' }, 16, '#b9b3a8');
  // rebra na zadnjim gumama
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    l.par(BOJE.guma, 0.745, 0.62 + Math.sin(a) * 0.625, 0.92 + Math.cos(a) * 0.625, 0.3, 0.05, 0.07, -a, 0.3);
  }
  // blatobrani: luk iznad zadnjih točkova
  const N = 6, b: ZY[] = [];
  for (const [q, od] of [[0.75, 0], [0.71, 1]]) for (let i = 0; i <= N; i++) {
    const a = (0.02 + 0.72 * ((od ? N - i : i) / N)) * Math.PI;
    b.push([0.92 - Math.cos(a) * q, 0.62 + Math.sin(a) * q]);
  }
  l.prizma(crvena, b, 0.5, 0.86, true);
  l.prizma(crvena, [[0.24, 0.7], [0.32, 1.02], [0.6, 1.26], [0.92, 1.33], [1.24, 1.26], [1.4, 1.08], [1.4, 0.7]], 0.46, 0.5, true);
  l.par(BOJE.stop, 0.74, 1.2, 1.51, 0.14, 0.09, 0.05);
  l.tablica(0.92, 1.57, 1, 0.4);
  l.kocka(BOJE.crna, 0, 0.92, 1.53, 0.46, 0.14, 0.04);
  l.kocka('#4a4e53', 0, 0.5, 1.45, 0.12, 0.08, 0.3);
  // sjedište, volan i auspuh
  l.kocka(BOJE.crna, 0, 1.08, 0.72, 0.44, 0.08, 0.4);
  l.kocka(BOJE.crna, 0, 1.24, 0.92, 0.44, 0.28, 0.07, 0.2);
  l.oblik('cijev', BOJE.crna, 0, 1.36, 0.02, 0.03, 0.34, 0.03, 0.9);
  l.oblik('valjak', BOJE.crna, 0, 1.49, 0.14, 0.2, 0.03, 0.2, 0.75);
  l.oblik('cijev', '#9a9fa5', 0.17, 1.72, -0.66, 0.035, 0.78, 0.035);
  l.oblik('valjak', crvena, 0.17, 2.13, -0.66, 0.075, 0.09, 0.075);
}

/** Vozač na traktoru (samo dok se vozi): plava bluza i beretka. */
function traktorista(l: Lim): void {
  l.par('#3a4252', 0.13, 1.18, 0.42, 0.15, 0.15, 0.5);
  l.par('#3a4252', 0.13, 0.96, 0.2, 0.13, 0.42, 0.14);
  l.kocka('#2f4f7f', 0, 1.42, 0.7, 0.44, 0.52, 0.27, 0.08);
  l.par('#2f4f7f', 0.23, 1.5, 0.42, 0.11, 0.12, 0.46, 0.15, 0.2);
  l.oblik('lopta', '#dcb08e', 0, 1.83, 0.66, 0.13, 0.15, 0.14);
  l.oblik('valjak', '#23262b', 0, 1.95, 0.67, 0.155, 0.06, 0.165, -0.12);
}

// ---------- velika vozila ----------

/** Niz jednakih prozora od z0 do z1 (širina prozora i stuba se same rasporede). */
function niz(z0: number, z1: number, y0: number, y1: number, n: number, stub: number): ZY[][] {
  const w = (z1 - z0 - stub * (n - 1)) / n;
  return Array.from({ length: n }, (_, i) => {
    const a = z0 + i * (w + stub);
    return [[a, y0], [a, y1], [a + w, y1], [a + w, y0]];
  });
}

/** Krilna vrata na desnoj strani: tamni okvir i dva reda stakla. */
function vrata(l: Lim, x: number, z: number, sir: number, y0: number, y1: number, boja: string): void {
  l.kocka(BOJE.crna, x, (y0 + y1) / 2, z, 0.05, y1 - y0, sir);
  for (const s of [-1, 1]) {
    l.kocka(boja, x + 0.02, (y0 + y1) / 2, z + (s * sir) / 4, 0.05, y1 - y0 - 0.06, sir / 2 - 0.05);
    l.kocka(BOJE.staklo2, x + 0.04, y0 + (y1 - y0) * 0.68, z + (s * sir) / 4, 0.03, (y1 - y0) * 0.5, sir / 2 - 0.17);
    l.kocka(BOJE.staklo, x + 0.04, y0 + (y1 - y0) * 0.22, z + (s * sir) / 4, 0.03, (y1 - y0) * 0.26, sir / 2 - 0.17);
  }
}

/** Gradski autobus osamdesetih: ravno lice, dijeljen vjetrobran, krem gore, u boji dolje. */
function autobus(l: Lim): void {
  const t: Trup = {
    gore: [[-4.93, 1.2], [-4.88, 1.28], [4.88, 1.28], [4.93, 1.2]],
    sir: [[-4.93, 1.06], [-4.88, 1.17], [-4.5, 1.21], [4.5, 1.21], [4.88, 1.17], [4.93, 1.08]],
    prag: 0.34, nabor: 1.08, gornja: LAK2,
    tocak: { z: [-2.75, 2.65], r: 0.48, luk: 0.56, x: 1.19, s: 0.28, stil: 'celik' },
  };
  const k: Kabina = {
    z: [-4.9, -4.74, 4.76, 4.9], krov: 2.72, ispup: 0.13, dno: 1.175, vrh: 1.12, boja: LAK2, okvir: [0.1, 0.05, 0.22],
    prozori: niz(-4.62, 4.62, 1.42, 2.45, 7, 0.1),
  };
  l.trup(t, k);
  l.kabina(k, t);
  l.snijeg(-4.55, 4.55, 1.0, () => 2.85, 0.12, 3);
  // lice: stub između stakala, natpis linije, rešetka sa svjetlima, branik
  l.kocka(BOJE.crna, 0, 2.02, -4.91, 0.05, 1.1, 0.05, 0.1);
  l.kocka(BOJE.crna, 0, 2.58, -4.81, 1.5, 0.2, 0.08);
  l.kocka('#e8b93a', 0, 2.58, -4.86, 1.0, 0.11, 0.03);
  l.kocka(BOJE.crna, 0, 0.88, -4.945, 1.86, 0.2, 0.06);
  l.okruglo(BOJE.far, BOJE.hrom, 0.8, 0.88, -4.985, 0.1, 0.03, -1);
  l.okruglo(BOJE.far, BOJE.hrom, 0.55, 0.88, -4.985, 0.08, 0.03, -1);
  l.kocka(KREM, 0, 0.55, -4.95, 2.24, 0.26, 0.12);
  l.kocka(KREM, 0, 0.55, 4.95, 2.24, 0.26, 0.12);
  l.tablica(0.56, -5.035, -1);
  // zadnja strana: rešetka motora i svjetla
  l.kocka(BOJE.crna, 0, 0.95, 4.94, 1.3, 0.3, 0.04);
  for (const y of [0.88, 0.95, 1.02]) l.kocka(BOJE.tamna, 0, y, 4.965, 1.24, 0.02, 0.03);
  stop(l, 0.93, 0.96, 4.92, 0.18, 0.34, 0.35);
  l.tablica(0.55, 5.035, 1);
  // tamna traka na spoju boja, vrata desno i retrovizori
  l.par(BOJE.crna, 1.205, 1.13, 0, 0.04, 0.04, 9.0);
  for (const [z, w] of [[-4.0, 1.16], [0.1, 1.24], [4.05, 1.1]]) vrata(l, 1.2, z, w, 0.4, 2.4, LAK);
  l.par(BOJE.crna, 1.2, 2.2, -4.98, 0.12, 0.34, 0.07);
}

/** Sarajevski tramvaj (Tatra K2): žut s plavom trakom, zaobljeno lice, krilna vrata, pantograf. */
function tramvaj(l: Lim): void {
  const t: Trup = {
    gore: [[-3.38, 1.28], [-3.33, 1.42], [3.33, 1.42], [3.38, 1.28]],
    sir: [[-3.38, 0.72], [-3.33, 0.92], [-3.05, 1.08], [-2.6, 1.18], [-2.1, 1.2], [2.1, 1.2], [2.6, 1.18], [3.05, 1.08], [3.33, 0.92], [3.38, 0.72]],
    prag: 0.42, nabor: 1.0,
  };
  // kabina prati zaobljeno lice: srednji dio s prozorima, a na krajevima panoramska stakla
  const k: Kabina = {
    z: [-2.62, -2.58, 2.58, 2.62], krov: 2.66, ispup: 0.2, dno: 1.15, vrh: 1.1, okvir: [0.3, 0.3, 0.3],
    prozori: niz(-2.5, 2.5, 1.55, 2.3, 6, 0.09),
  };
  l.trup(t);
  l.kabina(k, t);
  for (const s of [-1, 1]) {
    const luk0 = [[0, 3.34], [0.5, 3.31], [0.86, 3.16], [1.06, 2.94], [1.15, 2.6]], gore = [[0, 3.06], [0.48, 3.04], [0.82, 2.93], [1.01, 2.78], [1.1, 2.58]];
    const p = (i: number, v: number): [number, number, number] => [
      luk0[i][0] + (gore[i][0] - luk0[i][0]) * v, 1.41 + (2.66 - 1.41) * v, s * (luk0[i][1] + (gore[i][1] - luk0[i][1]) * v),
    ];
    l.srz = { x: 0, y: 2.0, z: s * 2.4, pola: 0 };
    const redovi: [number, number, string][] = [[0, 0.13, LAK], [0.13, 0.16, BOJE.crna], [0.16, 0.48, BOJE.staklo], [0.48, 0.76, BOJE.staklo2], [0.76, 0.79, BOJE.crna], [0.79, 1, LAK]];
    for (let i = 0; i < 4; i++) for (const [a, b, boja] of redovi) l.cetvorka(i === 3 ? LAK : boja, p(i, a), p(i + 1, a), p(i + 1, b), p(i, b));
    // čelo krova; zadnji red ide pod krov kabine, da na spoju nema pukotine
    const vrh = (i: number): [number, number, number] => i > 4
      ? [0.9, 2.82, s * 2.2]
      : [gore[i][0] * 0.82, 2.82, s * (2.58 + (gore[i][1] - 2.58) * 0.72)];
    const dno = (i: number): [number, number, number] => (i > 4 ? [1.095, 2.66, s * 2.2] : p(i, 1));
    l.srz = { x: 0, y: 1.6, z: s * 2.2, pola: 0 };
    for (let i = 0; i < 5; i++) {
      l.cetvorka(LAK, dno(i), dno(i + 1), vrh(i + 1), vrh(i));
      l.tri(LAK, vrh(i), vrh(i + 1), [0, 2.85, s * 2.2]);
    }
    l.zatvori(40);
    // plavi klin ispod vjetrobrana
    l.srz = { x: 0, y: 1.1, z: s * 3, pola: 0 };
    l.cetvorka(BOJE.plava, [0.69, 1.12, s * 3.392], [0.69, 1.25, s * 3.392], [0, 1.02, s * 3.392], [0, 0.89, s * 3.392]);
    l.zatvori();
    // natpis linije, svjetla i odbojnik
    l.kocka(BOJE.crna, 0, 2.52, s * 3.13, 0.86, 0.17, 0.08);
    l.kocka(s < 0 ? '#e9c766' : BOJE.tamna, 0, 2.52, s * 3.165, 0.7, 0.1, 0.04);
    l.okruglo(s < 0 ? BOJE.far : BOJE.stop, BOJE.hrom, 0.52, 0.76, s * 3.39, 0.125, 0.05, s);
    l.kocka(BOJE.tamna, 0, 0.36, s * 3.2, 0.24, 0.16, 0.32);
  }
  traka(l, BOJE.plava, 1.2, 1.34, -2.5, 2.5, 0.12);
  l.pojas(BOJE.plava, t.sir, 0.45, 0.58);
  for (const y of [0.68, 0.79, 0.9]) traka(l, '#c4951a', 1.2, y, -2.45, 2.45, 0.02);
  for (const z of [-1.55, 1.75]) vrata(l, 1.2, z, 1.06, 0.5, 2.4, LAK);
  l.snijeg(-2.5, 2.5, 0.98, () => 2.85, 0.1, 1);
  // podvozje, okretna postolja, krovni sanduk i pantograf
  l.kocka(BOJE.crna, 0, 0.6, 0, 2.1, 0.4, 5.0);
  for (const z of [-1.9, 1.9]) {
    l.kocka(BOJE.crna, 0, 0.36, z, 1.8, 0.3, 1.7);
    for (const d of [-0.5, 0.5]) for (const x of [-0.94, 0.94]) l.oblik('valjak', BOJE.tamna, x, 0.3, z + d, 0.3, 0.12, 0.3, 0, 0, Math.PI / 2);
  }
  l.kocka('#6d737a', 0, 3.02, 0.4, 1.0, 0.18, 1.3);
  for (const s of [-1, 1]) {
    l.par(BOJE.crna, 0.42, 3.24, 0.4 + s * 0.32, 0.035, 0.035, 0.76, s * 0.55);
    l.par(BOJE.crna, 0.34, 3.5, 0.4 + s * 0.27, 0.03, 0.03, 0.7, -s * 0.42);
  }
  l.kocka(BOJE.tamna, 0, 3.63, 0.4, 1.35, 0.045, 0.16);
}

/** Ralica: kamion TAM s kljunom, narandžast, s plugom naprijed, rotacijom i posipačem soli. */
function ralica(l: Lim): void {
  const t: Trup = {
    gore: [[-2.08, 1.2], [-2.04, 1.38], [-1.9, 1.46], [-0.92, 1.58], [-0.9, 1.5], [0.1, 1.5], [0.14, 1.42]],
    sir: [[-2.08, 0.6], [-2.04, 0.69], [-1.7, 0.73], [-0.95, 0.82], [-0.9, 1.04], [0.14, 1.04]],
    prag: 0.72, nabor: 1.1, vrata: [-0.7],
  };
  const k: Kabina = {
    z: [-0.92, -0.72, 0.0, 0.12], krov: 2.36, ispup: 0.1, dno: 1.0, vrh: 0.9, okvir: [0.09, 0.07, 0.1],
    prozori: [[[-0.7, 1.62], [-0.56, 2.24], [-0.06, 2.24], [-0.06, 1.62]]],
  };
  l.trup(t, k);
  l.kabina(k, t);
  l.snijeg(-1.88, -1.06, 0.5, (z) => naLiniji(t.gore, z) + 0.012, 0.06, 1);
  l.kocka(BOJE.crna, 0, 1.18, -2.09, 0.84, 0.3, 0.05);
  for (const y of [1.1, 1.18, 1.26]) l.kocka(BOJE.tamna, 0, y, -2.12, 0.78, 0.025, 0.03);
  // uglasti prednji blatobrani sa svjetlima
  l.prizma(LAK, [[-2.14, 0.72], [-2.06, 1.0], [-1.86, 1.16], [-1.22, 1.16], [-0.94, 0.72], [-1.04, 0.72], [-1.27, 1.09], [-1.82, 1.09], [-1.99, 0.96], [-2.06, 0.72]], 0.6, 1.16, true);
  l.okruglo(BOJE.far, BOJE.hrom, 0.88, 0.86, -2.2, 0.1, 0.14, -1);
  l.par(BOJE.zmig, 1.08, 0.86, -2.13, 0.08, 0.1, 0.06);
  l.kocka(BOJE.crna, 0, 0.72, -2.2, 2.2, 0.2, 0.12);
  l.tockovi({ z: [-1.55, 1.75], r: 0.47, luk: 0, x: 1.12, s: 0.3, stil: 'celik' }, 14, '#c9c4b6');
  l.kocka(BOJE.crna, 0, 0.72, 0.6, 0.9, 0.26, 4.9);
  // sanduk s posipačem
  l.prizma(LAK, [[0.3, 1.0], [0.22, 1.9], [2.86, 1.9], [2.78, 1.0]], -1.14, 1.14);
  l.kocka('#b85f12', 0, 1.92, 1.54, 2.36, 0.1, 2.74);
  for (const z of [0.75, 1.2, 1.65, 2.1, 2.5]) l.par('#b85f12', 1.15, 1.44, z, 0.05, 0.84, 0.08);
  l.snijeg(0.36, 2.72, 1.0, () => 1.99, 0.22, 4);
  l.prizma('#8a9097', [[2.76, 0.62], [2.72, 1.3], [2.98, 1.3], [2.98, 0.62]], -0.5, 0.5);
  l.oblik('valjak', BOJE.tamna, 0, 0.5, 2.78, 0.36, 0.07, 0.36);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) l.kocka(i % 2 ? '#c0281f' : BOJE.bijela, s * (0.62 + i * 0.14), 0.9, 2.84, 0.14, 0.16, 0.06);
  l.par(BOJE.stop, 0.86, 1.12, 2.84, 0.16, 0.16, 0.06);
  l.tablica(0.74, 2.9, 1);
  // rotacija i retrovizori
  l.kocka(BOJE.crna, 0, 2.5, -0.36, 0.9, 0.07, 0.22);
  for (const x of [-0.3, 0.3]) {
    l.oblik('valjak', '#f08a1a', x, 2.66, -0.36, 0.1, 0.24, 0.1);
    l.oblik('valjak', '#ffc46a', x, 2.8, -0.36, 0.075, 0.06, 0.075);
  }
  l.par(BOJE.crna, 1.16, 1.95, -0.9, 0.16, 0.36, 0.07);
  // plug: zakrivljena daska pune širine, crveno-bijeli rubovi i ruke
  const plug: ZY[] = [[-2.9, 0.05], [-2.76, 0.2], [-2.71, 0.42], [-2.74, 0.68], [-2.88, 0.92], [-2.98, 1.0], [-2.94, 1.04], [-2.8, 0.96], [-2.65, 0.7], [-2.62, 0.42], [-2.68, 0.16], [-2.84, 0.02]];
  l.prizma(LAK, plug, -1.12, 1.12);
  for (let i = 0; i < 2; i++) {
    l.prizma(i ? BOJE.bijela : '#c0281f', plug, 1.12 + i * 0.09, 1.21 + i * 0.09);
    l.prizma(i ? BOJE.bijela : '#c0281f', plug, -1.21 - i * 0.09, -1.12 - i * 0.09);
  }
  l.kocka(BOJE.crna, 0, 0.06, -2.88, 2.5, 0.06, 0.05);
  l.par(BOJE.tamna, 0.45, 0.56, -2.42, 0.1, 0.12, 0.5);
}
