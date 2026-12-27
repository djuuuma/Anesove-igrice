import * as THREE from 'three';
import { RASPORED, type Signal, type Stanje, type StanjeIzbora, type TackaScene } from '../../ugovor';
import { tvSlika, VRH_NATPISI } from '../../tekst';
import { Atlas, Gradnja } from '../gradnja';
import type { Komadi } from '../poslovi';
import { dzezva, M } from '../predmeti';
import { Niz } from '../sto/list';
import { pocisti, type OkoVrha, type ProstorVrha } from './prostor';
import { Ekran } from './tv';

const { PULT_Z } = RASPORED;
/** Televizor stoji s druge strane stakla, na ivici pulta. */
const TV = { x: 0.3, y: 4.05, z: PULT_Z - 1.55, w: 6.2, h: 4.68 } as const;

/**
 * Plakati: [x, y, nagib, širina, ravan]. Prvo rubovi stakla, pa stubovi, pa greda i natpis šaltera, a na kraju
 * plakat preko plakata.
 */
type Ravan = 'staklo' | 'stub' | 'greda';
const PLAKATI: readonly (readonly [number, number, number, number, Ravan])[] = [
  [-4.5, 6.9, 0.05, 1.6, 'stub'], [4.55, 6.3, -0.06, 1.6, 'stub'], [-5.9, 5.4, -0.04, 1.7, 'stub'], [5.9, 5.2, 0.05, 1.7, 'stub'],
  [-2.6, 7.75, -0.07, 1.5, 'staklo'], [4.5, 4.3, 0.08, 1.5, 'stub'], [-4.45, 5.1, -0.06, 1.5, 'stub'], [0.35, 7.7, 0.05, 1.5, 'staklo'],
  [-3.2, 9.3, 0.04, 1.6, 'greda'], [5.95, 7.4, -0.05, 1.7, 'stub'], [3.3, 9.35, -0.05, 1.6, 'greda'], [-1.1, 7.8, -0.03, 1.5, 'staklo'],
  [-5.95, 7.4, 0.07, 1.7, 'stub'], [0.05, 9.2, -0.06, 1.6, 'greda'], [4.6, 5.3, -0.1, 1.5, 'stub'], [-1.65, 9.45, 0.07, 1.6, 'greda'],
  [-4.55, 6, 0.1, 1.5, 'stub'], [1.75, 9.4, 0.06, 1.6, 'greda'], [-3.9, 7.9, -0.1, 1.5, 'stub'], [4.4, 7.4, 0.09, 1.6, 'stub'],
  [-2.5, 9.05, -0.09, 1.5, 'greda'], [2.6, 9.1, 0.1, 1.5, 'greda'], [-4.6, 3.9, 0.07, 1.4, 'stub'], [0.8, 9.05, -0.12, 1.5, 'greda'],
];
const DUBINA: Record<Ravan, number> = { staklo: PULT_Z + 0.16, stub: PULT_Z + 0.72, greda: PULT_Z + 1.12 };
/** Visina plakata prema širini. */
const VISINA = 1.36;

const LISTICA = 230;
const HRPA = { x: 0, z: -2.55, a: 3.5, b: 1.15, h: 2.5 } as const;
/** Koliko dugo listić pada na hrpu (s). */
const PAD = 0.38;

/** Izborna noć: ista kancelarija, noću, uz televizor, plakate i hrpu listića. */
export class IzbornaNoc implements ProstorVrha {
  readonly faza = 'izbori';
  readonly kancelarija = true;
  readonly sto = true;
  readonly kadar = null;
  readonly svjetlo = null;
  readonly miceSe = false;
  readonly grupa = new THREE.Group();
  /** Koliko televizor sada svijetli po sobi. */
  sjaj = 0;
  private atlas = new Atlas(512, 340, 1);
  private ekran = new Ekran(TV.w, TV.h);
  private plakati!: THREE.Mesh<THREE.BufferGeometry>;
  private hrpa!: THREE.InstancedMesh;
  private mjesta: THREE.Matrix4[] = [];
  private s: StanjeIzbora | null = null;
  private naHrpi = 0;
  private pada: { n: number; t: number }[] = [];
  private izlijepljeno = 0;
  private lijepi = 1;
  private odTv = 9;

  constructor(private o: OkoVrha) {}

  *gradi(): Komadi {
    const { mat, grijanje } = this.o;
    const g = new Gradnja(mat, this.atlas);
    televizor(g);
    yield;
    this.grupa.add(yield* g.slozi());
    this.ekran.mreza.position.set(TV.x, TV.y, TV.z + 0.13);
    this.ekran.prikazi(tvSlika(0));
    yield;
    const p = new Gradnja(mat, this.atlas);
    izlijepi(p);
    const pg = yield* p.slozi(false);
    this.plakati = pg.children[0] as typeof this.plakati;
    this.plakati.frustumCulled = false;
    yield;
    this.hrpa = this.listici();
    this.grupa.add(this.ekran.mreza, pg, this.hrpa);
    yield* grijanje.zagrij(this.grupa);
    this.plakati.geometry.setDrawRange(0, 0);
    this.hrpa.count = 0;
  }

  /** Svaki listić ima svoje mjesto; hrpa raste tako što ih je nacrtano sve više. */
  private listici(): THREE.InstancedMesh {
    const geo = new THREE.PlaneGeometry(0.95, 0.66, 2, 1).rotateX(-Math.PI / 2);
    const pos = geo.attributes.position!;
    // Svaki je presavijen po sredini.
    for (let i = 0; i < pos.count; i++) if (Math.abs(pos.getX(i)) < 0.01) pos.setY(i, 0.1);
    geo.computeVertexNormals();
    const m = new THREE.InstancedMesh(geo, this.o.alat.materijal('kanc-listici', () => new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })), LISTICA);
    m.frustumCulled = false;
    m.name = 'listici';
    const r = new Niz(23);
    const boja = new THREE.Color();
    for (let n = 0; n < LISTICA; n++) {
      const f = n / LISTICA;
      const a = r.od(0, Math.PI * 2);
      const q = Math.sqrt(r.n()) * (0.55 + 0.45 * Math.sin(Math.min(1, f * 1.6) * Math.PI * 0.5)) * (1 - f * 0.35);
      const y = 0.05 + HRPA.h * f * (1 - q * q) + r.od(0, 0.08);
      E.set(r.od(-0.35, 0.35) + Math.sin(a) * q * 0.5, r.od(0, 6.28), r.od(-0.35, 0.35) - Math.cos(a) * q * 0.4);
      this.mjesta.push(new THREE.Matrix4().compose(V.set(HRPA.x + Math.cos(a) * q * HRPA.a, y, HRPA.z + Math.sin(a) * q * HRPA.b), Q.setFromEuler(E), JEDAN));
      m.setMatrixAt(n, this.mjesta[n]!);
      m.setColorAt(n, boja.set(BOJE_LISTICA[Math.floor(r.n() * BOJE_LISTICA.length)]!).multiplyScalar(r.od(0.8, 1)));
    }
    return m;
  }

  udji(s: Stanje) {
    this.o.hrpe.postavi(0);
    this.o.hrpe.hrpa(0);
    this.s = null;
    this.primijeni(s);
    this.pada.length = 0;
    this.naHrpi = this.hrpa.count = this.treba();
    this.mjesta.forEach((m, n) => this.hrpa.setMatrixAt(n, m));
    this.hrpa.instanceMatrix.needsUpdate = true;
    this.izlijepljeno = this.trebaPlakata();
    this.lijepi = 1;
    this.plakati.geometry.setDrawRange(0, this.izlijepljeno * 6);
    this.odTv = 9;
  }

  izadji() {}

  primijeni(s: Stanje) {
    if (s.vrh?.faza === 'izbori') this.s = s.vrh;
  }

  signal(s: Signal) {
    if (s.tip !== 'izbori') return;
    // Kraj brojanja: sve što je ostalo u zraku padne odjednom.
    for (let i = 0; i < 46; i++) this.o.cestice.dodaj({
      x: TV.x + (Math.random() - 0.5) * 8, y: 8 + Math.random() * 2, z: PULT_Z + 1.4 + Math.random() * 2, vx: (Math.random() - 0.5) * 2, vy: -1 - Math.random(), vz: 0.4,
      boja: PAPIRNA, a: 1, v0: 0.4, v1: 0.36, zivot: 2.2 + Math.random(), tezina: 2.4, otpor: 1.4, oblik: 1,
    });
  }

  private get dio(): number {
    return this.s ? this.s.protekloMs / this.s.ukupnoMs : 0;
  }

  /** Hrpu puni i vrijeme i svaki pečatan listić. */
  private treba(): number {
    return Math.round(LISTICA * Math.min(1, 0.04 + this.dio * 0.72 + (this.s?.listica ?? 0) * 0.006));
  }

  private trebaPlakata(): number {
    return Math.min(PLAKATI.length, 4 + Math.floor(this.dio * (PLAKATI.length - 3)));
  }

  crtaj(dt: number, t: number) {
    this.odTv += dt;
    if (this.odTv > 0.5) {
      this.odTv = 0;
      this.ekran.prikazi(tvSlika(this.dio));
    }
    this.sjaj = this.ekran.crtaj(dt, t);
    this.padaju(dt);
    this.zalijepi(dt);
  }

  private padaju(dt: number) {
    const h = this.hrpa;
    if (this.naHrpi < this.treba() && this.pada.length < 5) {
      this.pada.push({ n: this.naHrpi++, t: 0 });
      h.count = this.naHrpi;
    }
    if (!this.pada.length) return;
    for (const p of this.pada) {
      p.t = Math.min(1, p.t + dt / PAD);
      const v = 1 - p.t * p.t;
      // Isti položaj kao na hrpi, samo podignut i zavrten.
      V.setFromMatrixPosition(this.mjesta[p.n]!);
      M4.copy(this.mjesta[p.n]!).setPosition(0, 0, 0).premultiply(M42.makeRotationY(v * 2.5)).setPosition(V.x + v * 0.4, V.y + v * 3.4, V.z + v * 0.6);
      h.setMatrixAt(p.n, M4);
    }
    this.pada = this.pada.filter((p) => p.t < 1);
    h.instanceMatrix.needsUpdate = true;
  }

  /** Novi plakat tresne preko starih. */
  private zalijepi(dt: number) {
    const geo = this.plakati.geometry;
    if (this.lijepi >= 1) {
      if (this.izlijepljeno >= this.trebaPlakata()) return;
      this.lijepi = 0;
      geo.setDrawRange(0, ++this.izlijepljeno * 6);
    }
    this.lijepi = Math.min(1, this.lijepi + dt / 0.2);
    const n = this.izlijepljeno - 1;
    const e = 1 - (1 - this.lijepi) ** 3;
    const pos = geo.attributes.position as THREE.BufferAttribute;
    uglovi(n, 1.5 - 0.5 * e, (1 - e) * 1.6, pos.array as Float32Array, n * 12);
    pos.needsUpdate = true;
    if (this.lijepi < 1) return;
    const [x, y, , , r] = PLAKATI[n]!;
    for (let i = 0; i < 5; i++) this.o.cestice.dodaj({
      x: x + (Math.random() - 0.5) * 1.4, y: y - 0.9, z: DUBINA[r] + 0.2, vx: (Math.random() - 0.5) * 2, vy: Math.random(), vz: 0.5,
      boja: PAPIRNA, a: 0.3, v0: 0.2, v1: 0.8, zivot: 0.7, tezina: 0.6, mirno: true,
    });
  }

  pogodak() {
    return null;
  }

  tacka(sta: TackaScene, v: THREE.Vector3): boolean {
    if (sta !== 'tv') return false;
    v.set(TV.x, TV.y, TV.z + 0.2);
    return true;
  }

  unisti() {
    this.ekran.unisti();
    this.hrpa?.dispose();
    pocisti(this.o.mat, this.grupa, [this.atlas]);
  }
}

/* ───────────── Građa ───────────── */

function televizor(g: Gradnja) {
  const { x, y, z, w, h } = TV;
  g.na(x, y, z, 0, () => {
    // Kutija u furniru i crna maska.
    g.kut('orah', w + 1.05, h + 1, 1.7, 0, -0.06, -0.95, { boja: '#c39478', ivica: 0.28, tama: 0.3, sara: 0.8 });
    g.kut('sat', w + 0.62, h + 0.6, 0.24, 0, 0, -0.06, { boja: '#1c1a1c', ivica: 0.12, tama: 0 });
    for (const [a, b, c, d] of [[w + 0.3, 0.2, 0, h / 2 + 0.07], [w + 0.3, 0.2, 0, -h / 2 - 0.07], [0.2, h + 0.3, w / 2 + 0.07, 0], [0.2, h + 0.3, -w / 2 - 0.07, 0]] as const)
      g.kut('sjaj', a, b, 0.2, c, d, 0.1, { boja: '#39343a', ivica: 0.07, tama: 0 });
    g.kut('metal', w + 0.7, 0.06, 0.06, 0, -h / 2 - 0.36, 0.06, { boja: M.mesing, tama: 0, ivica: 0.02 });
    // Heklani miljé preko prednje ivice i džezva na njemu.
    const vrh = h / 2 + 0.47;
    g.kut('tkanina', 3.4, 0.05, 1.3, -0.5, vrh, -0.75, { boja: '#f4ecd9', ivica: 0.02, tama: 0 });
    for (let i = 0; i < 6; i++) siljak(g, -0.5 - 1.7 + (i + 0.5) * (3.4 / 6), vrh, -0.08);
    g.na(-1.35, vrh + 0.02, -0.9, 0.5, () => dzezva(g), 0.95);
    // Antena „rogovi“.
    g.tok('sat', [[0.34, 0], [0.32, 0.16], [0.16, 0.28], [0, 0.3]], 1.05, vrh, -0.9, { boja: '#26221f', tama: 0 }, 14, 2);
    g.cijev('metal', [[1.02, vrh + 0.2, -0.9], [-0.05, vrh + 2.3, -1]], 0.035, { boja: M.celik, tama: 0 }, 2, 5);
    g.cijev('metal', [[1.08, vrh + 0.2, -0.9], [2.5, vrh + 2.1, -1]], 0.035, { boja: M.celik, tama: 0 }, 2, 5);
    for (const [a, b] of [[-0.05, 2.3], [2.5, 2.1]] as const) g.kugla('metal', 0.08, a, vrh + b, -1, { boja: M.mesing, tama: 0 }, 8);
    // Modri sjaj oko ekrana.
    g.ravan('sjaji', 12.5, 10, 0, 0, 0.3, { boja: '#0d1f3f' });
  });
}

/** Šiljak miljéa koji visi preko ivice: sitan list čipke s rupicama. */
function siljak(g: Gradnja, x: number, y: number, z: number) {
  const p: number[] = [];
  const n: number[] = [];
  const i: number[] = [];
  const u: number[] = [];
  const t = [[-0.283, 0], [0.283, 0], [0.283, -0.2], [0.2, -0.45], [0, -0.68], [-0.2, -0.45], [-0.283, -0.2]] as const;
  for (const [a, b] of t) {
    p.push(a, b, 0);
    n.push(0, 0, 1);
    u.push(0, 0);
  }
  for (let k = 1; k < t.length - 1; k++) i.push(0, k + 1, k);
  g.stavi('tkanina', { p: new Float32Array(p), n: new Float32Array(n), u: new Float32Array(u), i: new Uint32Array(i) }, x, y, z, { boja: '#f4ecd9', tama: 0, baca: false });
  for (const [a, b] of [[0, -0.2], [-0.12, -0.32], [0.12, -0.32], [0, -0.45]] as const) g.krug('sat', 0.042, x + a, y + b, z + 0.02, { boja: '#4a3a30', tama: 0, baca: false }, 7);
}

/** Četiri ugla plakata `n`, uvećana `s` puta i odmaknuta `d` prema igraču. */
function uglovi(n: number, s: number, d: number, u: Float32Array, od: number) {
  const [x, y, nagib, w, r] = PLAKATI[n]!;
  const c = Math.cos(nagib);
  const i = Math.sin(nagib);
  UGLOVI.forEach(([a, b], k) => {
    const p = (a * w * s) / 2;
    const q = (b * w * VISINA * s) / 2;
    // Svaki sljedeći je malo ispred prošlog, pa se nikad ne prepiru.
    u.set([x + p * c - q * i, y + p * i + q * c, DUBINA[r] + n * 0.022 + d], od + k * 3);
  });
}
const UGLOVI = [[-1, 1], [1, 1], [-1, -1], [1, -1]] as const;

/** Svi plakati u jednom komadu, redom kojim se lijepe. */
function izlijepi(g: Gradnja) {
  const vrste = VRH_NATPISI.plakati;
  const k = vrste.length;
  const n = PLAKATI.length;
  const p = new Float32Array(n * 12);
  const nn = new Float32Array(n * 12);
  const u = new Float32Array(n * 8);
  const i = new Uint32Array(n * 6);
  for (let q = 0; q < n; q++) {
    uglovi(q, 1, 0, p, q * 12);
    for (let z = 0; z < 4; z++) nn[q * 12 + z * 3 + 2] = 1;
    const v = q % k;
    u.set([v / k + 0.004, 1, (v + 1) / k - 0.004, 1, v / k + 0.004, 0, (v + 1) / k - 0.004, 0], q * 8);
    i.set([0, 2, 1, 1, 2, 3].map((x) => x + q * 4), q * 6);
  }
  const sirina = Math.min(165, Math.floor(500 / k));
  const isj = g.atlas!.slika('plakati', sirina * k, Math.round(sirina * VISINA), (c, w, h) => vrste.forEach((t, v) => {
    c.save();
    c.translate((v * w) / k, 0);
    c.beginPath();
    c.rect(0, 0, w / k, h);
    c.clip();
    plakat(c, t, v, w / k, h);
    c.restore();
  }));
  g.stavi('slika', { p, n: nn, u, i }, 0, 0, 0, { tama: 0 }, isj);
}

const BOJE = [['#d8552b', '#f7d9a0'], ['#1f6f78', '#f2e2b8'], ['#f0c23e', '#7a2a1c']] as const;

/** Obećanje, a iznad njega znak sa zracima. Bez stranaka, lica i boja koje bi neko prepoznao kao svoje. */
function plakat(c: CanvasRenderingContext2D, t: string, v: number, w: number, h: number) {
  const [pod, znak] = BOJE[v % BOJE.length]!;
  c.fillStyle = '#f8f1df';
  c.fillRect(0, 0, w, h);
  c.fillStyle = pod;
  c.fillRect(5, 5, w - 10, h - 10);
  c.fillStyle = znak;
  c.globalAlpha = 0.28;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    c.beginPath();
    c.moveTo(w / 2, h * 0.36);
    c.arc(w / 2, h * 0.36, w * 0.46, a, a + 0.26);
    c.fill();
  }
  c.globalAlpha = 1;
  c.beginPath();
  c.strokeStyle = znak;
  c.lineCap = c.lineJoin = 'round';
  if (v % 3 === 0) {
    // Kvačica u kućici.
    c.lineWidth = 8;
    c.strokeRect(w * 0.32, h * 0.22, w * 0.36, w * 0.36);
    c.lineWidth = 12;
    c.moveTo(w * 0.37, h * 0.34);
    c.lineTo(w * 0.48, h * 0.43);
    c.lineTo(w * 0.76, h * 0.14);
    c.stroke();
  } else if (v % 3 === 1) {
    // Stolica.
    c.roundRect(w * 0.35, h * 0.13, w * 0.3, h * 0.2, 8);
    c.roundRect(w * 0.3, h * 0.36, w * 0.4, h * 0.06, 4);
    c.rect(w * 0.33, h * 0.42, w * 0.055, h * 0.16);
    c.rect(w * 0.615, h * 0.42, w * 0.055, h * 0.16);
    c.fill();
  } else {
    // Sat koji uvijek kasni.
    c.lineWidth = 8;
    c.arc(w / 2, h * 0.35, w * 0.25, 0, 7);
    c.moveTo(w / 2, h * 0.35);
    c.lineTo(w / 2, h * 0.23);
    c.moveTo(w / 2, h * 0.35);
    c.lineTo(w * 0.62, h * 0.39);
    c.stroke();
  }
  c.fillStyle = v % 3 === 2 ? '#3a130c' : '#fff8e8';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  // Najviše dva reda, da se pročita i s ulice.
  const r = t.split(' ');
  const pola = Math.ceil(r.length / 2);
  const redovi = r.length > 1 ? [r.slice(0, pola).join(' '), r.slice(pola).join(' ')] : [t];
  redovi.forEach((x, i) => {
    c.font = '900 40px Arial,sans-serif';
    const s = c.measureText(x).width;
    if (s > w - 20) c.font = `900 ${Math.floor((40 * (w - 20)) / s)}px Arial,sans-serif`;
    c.fillText(x, w / 2, h * (redovi.length > 1 ? 0.725 + i * 0.155 : 0.8));
  });
}

const BOJE_LISTICA = ['#fbf4e2', '#f3e9cf', '#fdf9ef', '#f6e3dc', '#e4ebe4'] as const;
const PAPIRNA = new THREE.Color('#fbf4e2');
const JEDAN = new THREE.Vector3(1, 1, 1);
const V = new THREE.Vector3();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const M4 = new THREE.Matrix4();
const M42 = new THREE.Matrix4();
