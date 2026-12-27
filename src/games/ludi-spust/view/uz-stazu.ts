import * as THREE from 'three';
import { RAMP_LEN } from '../logic/constants';
import type { Level, WorldId } from '../logic/level';
import { pipeWeight } from '../logic/surface';
import { trackAt } from '../logic/track';
import { onRoad, wpos } from './teren';
import { bannerTex } from './textures';
import { BIJELO, Batch, K, T, TAMNO_DRVO, UGALJ, placer, rng, type Put, type Shapes } from './util3d';
import type { World } from './world';

/**
 * Stvari tik uz stazu koje pri vožnji promiču pored i iznad igrača: motke za snijeg na nasipima,
 * table sa strelicama u krivinama, zastavice i kapije preko staze i natpis pred velikom strminom.
 * To je najjači znak brzine na uskom ekranu telefona. Ništa od toga nije prepreka: sve je izvan
 * leda ili više od letećeg ćilima (najniže na ZRAK m).
 *
 * Sve je jedna mreža poredana po `s`, pa se crta samo komad oko Pahuljka (`update`), jednim pozivom.
 */

/** Najniže što smije visiti iznad staze (m): Pahuljko na ćilimu je do 5,6 m, a kamera do 5,7. */
const ZRAK = 6.9;
const VRH = 8.1;
/** Vidi se od ovoliko iza do ovoliko ispred Pahuljka (m); sjenu baca samo ono blizu. */
const IZA = 24;
const ISPRED = 270;
const SJENA = 60;
/** Nagib od kojeg je dio staze „velika strmina“. */
const STRMO = 0.45;

export interface Strmina {
  od: number;
  do: number;
}

/** Velike strmine nivoa (nagib staze preko STRMO), redom po `s`. */
export function velikeStrmine(level: Level): Strmina[] {
  const out: Strmina[] = [];
  let od = -1;
  for (let s = level.start; s < level.finish; s += 2) {
    const strmo = trackAt(level.track, s).grade > STRMO;
    if (strmo && od < 0) od = s;
    if (!strmo && od >= 0) {
      if (s - od >= 14) out.push({ od, do: s });
      od = -1;
    }
  }
  return out;
}

/** Boje zastavica i pruga na motkama po svijetu. */
const BOJE: Record<WorldId, { motka: string; pruga: string; zast: string[] }> = {
  1: { motka: '#efe9dc', pruga: '#a3262f', zast: [K.bordo, K.oker, K.krem, K.teget] },
  2: { motka: '#efe9dc', pruga: '#22707a', zast: ['#22707a', K.oker, K.krem, K.bordo] },
  3: { motka: '#efe9dc', pruga: '#a3262f', zast: ['#7a3b5e', K.oker, K.krem, K.teget] },
  4: { motka: '#d9702a', pruga: UGALJ, zast: ['#d9702a', K.krem, K.cetinar, K.oker] },
  5: { motka: '#efe9dc', pruga: '#c23a3a', zast: [K.bakar, K.krem, '#c23a3a', K.oker] },
};

/** Ravni mnogougao (lice prema +z) od trouglova `t` u ravni x-y. */
function ploha(t: number[][]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(t.flatMap(([x, y]) => [x, y, 0]), 3));
  return g;
}
/** Zastavica (trougao s obje strane) i strelica table za krivinu (pokazuje udesno). */
const zastavica = () => ploha([[-0.5, 0], [0, -1], [0.5, 0], [0.5, 0], [0, -1], [-0.5, 0]]);
const strelica = () => ploha([
  [-0.5, 0.5], [0.1, 0], [0.5, 0], [-0.5, 0.5], [0.5, 0], [-0.1, 0.5],
  [0.1, 0], [-0.5, -0.5], [0.5, 0], [0.5, 0], [-0.5, -0.5], [-0.1, -0.5],
]);
const trougao = () => ploha([[-0.5, -0.45], [0.5, -0.45], [0, 0.42]]);
const klin = () => ploha([[-0.5, 0.3], [-0.5, -0.3], [0.5, -0.3]]);

export class UzStazu {
  readonly strmine: Strmina[];
  /** Zastavice i drvene kapije preko staze, redom po `s`. */
  readonly visi: { s: number; kapija: boolean }[] = [];
  private lit: { mesh: THREE.Mesh; s: number[]; v: number[] };
  private glow: { mesh: THREE.Mesh; s: number[]; v: number[] } | null = null;
  private natpisi: { m: THREE.Mesh; s: number }[] = [];
  private od = 0;
  private broj = 0;
  private sv = 0;

  constructor(scene: THREE.Object3D, level: Level, GEO: Shapes, matLit: THREE.Material, matGlow: THREE.Material, { ground, preko }: Pick<World, 'ground' | 'preko'>) {
    this.strmine = velikeStrmine(level);
    const TR = level.track, r = rng(61 + level.world), B = BOJE[level.world];
    const ZAST = zastavica(), STREL = strelica(), TRO = trougao(), KLIN = klin();
    const at = (s: number, u: number, h: number, ry = 0) => {
      const f = trackAt(TR, s);
      return T(f.x + f.rightX * u, f.y + h, f.z + f.rightZ * u, -f.heading + ry);
    };
    const predmeti: { s: number; crtaj: (lit: Batch, glow: Batch) => void }[] = [];
    const dodaj = (s: number, crtaj: (lit: Batch, glow: Batch) => void) => predmeti.push({ s, crtaj });
    const ulice = onRoad(level).map((m) => m.s), skijasi = level.movers.filter((m) => m.type === 'skijas').map((m) => m.s);
    /** Slobodno mjesto: ne na ulici ni kod startnog i ciljnog transparenta. */
    const slobodno = (s: number, p = 0) => s > level.start + 3 && Math.abs(s - level.start - 20) > 3 + p && Math.abs(s - level.finish) > 3 + p
      && s < level.finish + 50 && !ulice.some((q) => Math.abs(s - q) < 9.5 + p) && !skijasi.some((q) => Math.abs(s - q) < 5);
    /** Iznad rampe i skoka ništa ne visi (da se vide kovanice u zraku). */
    const nemaSkoka = (s: number) => !level.ramps.some((q) => s > q.s - 6 && s < q.s + RAMP_LEN + 34);
    const rub = (s: number, u: number, uKoritu: number) => u + (uKoritu - u) * pipeWeight(level.pipes, s);

    // ---------- motke za snijeg na oba nasipa ----------
    for (const sd of [-1, 1]) {
      for (let s = level.start + (sd > 0 ? 6 : 9.5); s < level.finish + 44; s += 7) {
        const q = s + (r() - 0.5) * 1.6;
        if (!slobodno(q)) continue;
        const u = sd * rub(q, 5.2, 6.75), h = 1.75 + r() * 0.35, nagni = -sd * (0.05 + r() * 0.1), zast = r() < 0.3;
        const boja = B.zast[Math.floor(r() * B.zast.length)];
        dodaj(q, (lit) => {
          const put = placer(lit, at(q, u, ground(u, q) - 0.15).multiply(T(0, 0, 0, r() * 1.5, 1, 1, 1, 0, nagni)));
          put(GEO.box, B.motka, 0, h / 2, 0, 0.1, h, 0.1);
          put(GEO.box, B.pruga, 0, h - 0.16, 0, 0.125, 0.3, 0.125);
          put(GEO.box, B.pruga, 0, h - 0.78, 0, 0.125, 0.3, 0.125);
          if (zast) put(ZAST, boja, 0, h - 0.02, 0.02, 0.5, 0.55, 1, 0, 0, sd * Math.PI / 2);
        });
      }
    }

    // ---------- table sa strelicama na vanjskoj strani krivine ----------
    for (let s = level.start + 16; s < level.finish - 6; s += 9) {
      const k = trackAt(TR, s).curvature;
      if (Math.abs(k) < 0.0042 || !slobodno(s, 1)) continue;
      const sd = k > 0 ? -1 : 1, u = sd * rub(s, 6.35, 7);
      dodaj(s, (lit) => {
        const put = placer(lit, at(s, u, ground(u, s) - 0.1, -sd * 0.32));
        for (const x of [-0.55, 0.55]) put(GEO.box, TAMNO_DRVO, x, 0.45, -0.06, 0.1, 1.0, 0.08);
        put(GEO.box, BIJELO, 0, 1.05, 0, 1.75, 0.72, 0.08);
        for (const x of [-0.42, 0.42]) put(STREL, '#b3262f', x, 1.05, 0.05, sd > 0 ? -0.62 : 0.62, 0.52, 1);
      });
    }

    // ---------- preko staze: zastavice i drvene kapije ----------
    let kapija = 0;
    for (let s = level.start + 52; s < level.finish - 24; s += 38 + r() * 26) {
      if (!slobodno(s, 2) || !nemaSkoka(s) || this.strmine.some((g) => Math.abs(s - g.od) < 26)) continue;
      // ne preko mosta, prelaza, portala ni sijalica iz okoline
      if (preko.some((q) => Math.abs(q - s) < 15)) continue;
      const q = s, jeKapija = ++kapija % 3 === 0;
      this.visi.push({ s, kapija: jeKapija });
      if (jeKapija) dodaj(q, (lit) => this.kapija(placer(lit, at(q, 0, 0)), GEO, B.zast, (u) => ground(u, q)));
      else dodaj(q, (lit, glow) => this.zastavice(lit, glow, at(q, 0, 0), GEO, ZAST, B.zast, level.world === 5, (u) => ground(u, q), r));
    }

    // ---------- pred velikom strminom: znak uz stazu i kapija s natpisom ----------
    for (const g of this.strmine) {
      for (const ds of [46, 26]) {
        const s = g.od - ds;
        if (!slobodno(s, 1)) continue;
        const u = rub(s, 5.75, 7);
        dodaj(s, (lit) => {
          const put = placer(lit, at(s, u, ground(u, s) - 0.1, -0.12));
          put(GEO.box, '#8a8f96', 0, 0.8, -0.04, 0.09, 1.7, 0.09);
          put(TRO, '#b3262f', 0, 1.95, 0, 1.5, 1.4, 1);
          put(TRO, BIJELO, 0, 1.92, 0.015, 1.1, 1.0, 1);
          put(KLIN, UGALJ, 0, 1.68, 0.03, 0.62, 0.42, 1);
        });
      }
      const s = g.od - 3;
      if (!slobodno(s, 2)) continue;
      dodaj(s, (lit) => this.kapija(placer(lit, at(s, 0, 0)), GEO, ['#b3262f', K.krem], (u) => ground(u, s)));
      const m = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.4), new THREE.MeshBasicMaterial({ map: bannerTex('STRMINA!') }));
      wpos(TR, s, 0, ZRAK + 0.35, m.position);
      m.rotation.set(0, -trackAt(TR, s).heading, 0);
      m.translateZ(0.22);
      scene.add(m);
      this.natpisi.push({ m, s });
    }

    // ---------- jedna mreža, poredana po s ----------
    predmeti.sort((a, b) => a.s - b.s);
    const lit = new Batch(), glow = new Batch();
    const L = { s: [] as number[], v: [] as number[] }, G = { s: [] as number[], v: [] as number[] };
    for (const p of predmeti) {
      L.s.push(p.s);
      L.v.push(lit.p.length / 3);
      const g0 = glow.p.length / 3;
      p.crtaj(lit, glow);
      if (glow.p.length / 3 > g0) {
        G.s.push(p.s);
        G.v.push(g0);
      }
    }
    L.v.push(lit.p.length / 3);
    G.v.push(glow.p.length / 3);
    const m = new THREE.Mesh(lit.geometry(), matLit);
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    this.lit = { mesh: m, ...L };
    // u prolazu za sjene se crta samo ono blizu Pahuljka
    m.onBeforeShadow = () => this.opseg(this.lit, this.sv - IZA, this.sv + SJENA);
    m.onAfterShadow = () => m.geometry.setDrawRange(this.od, this.broj);
    scene.add(m);
    if (G.s.length) {
      const gm = new THREE.Mesh(glow.geometry(), matGlow);
      gm.frustumCulled = false;
      this.glow = { mesh: gm, ...G };
      scene.add(gm);
    }
    for (const g of [ZAST, STREL, TRO, KLIN]) g.dispose();
  }

  /** Uže sa zastavicama preko staze (noću s lampionima) između dva visoka stupa. */
  private zastavice(
    lit: Batch, glow: Batch, base: THREE.Matrix4, GEO: Shapes, ZAST: THREE.BufferGeometry, boje: string[], noc: boolean,
    tlo: (u: number) => number, r: () => number,
  ): void {
    const put = placer(lit, base), sjaj = placer(glow, base);
    const U = 6.5, n = 13;
    for (const sd of [-1, 1]) {
      const g = tlo(sd * U) - 0.2;
      put(GEO.cyl5, TAMNO_DRVO, sd * U, (g + VRH) / 2, 0, 0.17, VRH - g, 0.17);
      put(GEO.box, BIJELO, sd * U, VRH + 0.04, 0, 0.22, 0.1, 0.22);
    }
    const y = (k: number) => VRH - 0.15 - (VRH - 0.15 - ZRAK - 0.55) * (1 - ((k - n / 2) / (n / 2)) ** 2);
    for (let k = 0; k < n; k++) {
      const x0 = -U + (2 * U * k) / n, x1 = -U + (2 * U * (k + 1)) / n, y0 = y(k), y1 = y(k + 1);
      put(GEO.box, UGALJ, (x0 + x1) / 2, (y0 + y1) / 2, 0, Math.hypot(x1 - x0, y1 - y0), 0.035, 0.035, 0, 0, Math.atan2(y1 - y0, x1 - x0));
      const xm = (x0 + x1) / 2, ym = (y0 + y1) / 2;
      if (noc && k % 2 === 0) {
        sjaj(GEO.ball0, k % 4 ? '#ffd28a' : '#ff9a55', xm, ym - 0.3, 0, 0.42, 0.5, 0.42);
      } else put(ZAST, boje[k % boje.length], xm, ym, 0, 0.62, 0.55, 1, 0, (r() - 0.5) * 0.7);
    }
  }

  /** Drvena kapija: dva stupa i greda sa snijegom i rombovima (motiv ćilima). */
  private kapija(put: Put, GEO: Shapes, boje: string[], tlo: (u: number) => number): void {
    const U = 6.6;
    for (const sd of [-1, 1]) {
      const g = tlo(sd * U) - 0.2;
      put(GEO.box, '#6a4630', sd * U, (g + VRH) / 2, 0, 0.36, VRH - g, 0.36);
      put(GEO.box, '#6a4630', sd * (U - 0.55), VRH - 0.75, 0, 0.16, 1.5, 0.2, 0, 0, -sd * 0.75);
    }
    put(GEO.box, '#5a3b26', 0, VRH, 0, 2 * U + 1, 0.42, 0.42);
    put(GEO.box, BIJELO, 0, VRH + 0.27, 0, 2 * U + 0.9, 0.16, 0.5);
    for (let k = -4; k <= 4; k++) put(GEO.box, boje[(k + 4) % boje.length], k * 1.3, VRH, 0.2, 0.26, 0.26, 0.06, 0, 0, Math.PI / 4);
  }

  private opseg(m: { mesh: THREE.Mesh; s: number[]; v: number[] }, od: number, doo: number): [number, number] {
    let a = donja(m.s, od), b = donja(m.s, doo);
    a = m.v[a];
    b = m.v[b];
    m.mesh.geometry.setDrawRange(a, b - a);
    return [a, b - a];
  }

  /** Prikaži samo komad oko `sv`. */
  update(sv: number): void {
    this.sv = sv;
    [this.od, this.broj] = this.opseg(this.lit, sv - IZA, sv + ISPRED);
    if (this.glow) this.opseg(this.glow, sv - IZA, sv + ISPRED);
    for (const n of this.natpisi) n.m.visible = n.s > sv - IZA && n.s < sv + ISPRED;
  }

  /** Velika strmina čiji je prelom najviše `m` metara ispred `s` (ili upravo počeo), ili −1. */
  strminaBlizu(s: number, m: number): number {
    return this.strmine.findIndex((g) => s > g.od - m && s < g.od + 12);
  }
}

/** Prvi indeks čija vrijednost nije manja od `x` (lista je poredana). */
function donja(a: readonly number[], x: number): number {
  let lo = 0, hi = a.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (a[m] < x) lo = m + 1;
    else hi = m;
  }
  return lo;
}
