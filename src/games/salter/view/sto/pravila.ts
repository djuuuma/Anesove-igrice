import * as THREE from 'three';
import { NIVOI, type MjestoId, type MjestoPravila, type NalazId, type SignalPravila, type Stanje } from '../../ugovor';
import type { Cestice } from '../cestice';
import type { Gradnja } from '../gradnja';
import type { Grijanje } from '../grijanje';
import type { Materijali } from '../materijali';
import { M } from '../predmeti';
import type { Komadi } from '../poslovi';
import type { Izgled } from '../prostor/izgledi';
import { ISKOP, NALAZ_CRTEZ, mjestoNalaza, nepoznato, sanduk } from './nalazi';
import { Lutka, Opruga, Predmet, type CrtajDio, type Okolnosti } from './lutka';
import { mjesni } from './mjesni';

/**
 * Svako pravilo mjesta je jedan predmet na stolu. Nepomični dio (ormarić, postolje, sanduk) je u mreži stola,
 * a ono što se miče u jednoj mreži `Lutka`. Predmet postoji kad postoji polje u `Stanje.pravilo`, a ne po tome
 * koje je mjesto: poznanici pravila nose sa sobom. U istoj mreži je i ono što se u sobi miče zbog vjetra i dana.
 */

/** Šta od predmeta pravila stoji na stolu; ulazi u ključ sobe. */
export interface Postava {
  ladica: number;
  iskop: boolean;
}

export const postava = (s: Stanje): Postava => ({ ladica: s.pravilo.trebinje?.ladice.length ?? 0, iskop: !!s.pravilo.visoko?.treba });

/** Lijevo pozadi, gdje je inače kafa. Uzdignuta podloga za pisanje zakloni sve ispod `y`, pa predmet stoji na postolju. */
const KUT = { x: -1.3, y: 0.72, z: -2.75 } as const;
const PI = Math.PI;

/* ───────────── Trebinje: ormarić „U proceduri“ ───────────── */

const ORMARIC = { z: -2.8, dno: 0.8, h: 2.12, d: 0.95, korak: 1.42 } as const;
/** Sredine ladica; tri su Trebinje, a jedna je Podrumarova. */
const ladicaX = (n: number, broj: number) => (broj > 1 ? -0.02 + (n - (broj - 1) / 2) * ORMARIC.korak : 1.18);

function ormaric(g: Gradnja, broj: number, i: Izgled) {
  const { z, h, d, dno, korak } = ORMARIC;
  const [v, boja] = i.letva;
  const w = broj * korak + 0.12;
  const x = (ladicaX(0, broj) + ladicaX(broj - 1, broj)) / 2;
  g.na(x, 0, z, 0, () => {
    g.kut(v, w + 0.16, 0.12, d + 0.14, 0, h + 0.02, 0, { boja, ivica: 0.045, tama: 0 });
    g.kut(v, w, dno, d, 0, dno / 2, 0, { boja, ivica: 0.04 });
    g.kut('mat', w - 0.1, h - dno, 0.05, 0, (h + dno) / 2, -d / 2 + 0.05, { boja: '#1c1009', tama: 0 });
    for (let n = 0; n <= broj; n++) g.kut(v, 0.12, h - dno, d, (n - broj / 2) * korak, (h + dno) / 2, 0, { boja, ivica: 0.03 });
    // Mesingani rub uz gornju ploču.
    g.kut('metal', w + 0.1, 0.03, 0.02, 0, h - 0.05, d / 2 + 0.075, { boja: M.mesing, tama: 0, ivica: 0.008, baca: false });
  });
  g.sjena(x, 0, z + 0.1, w * 1.25, d * 2);
}

const ladicaLice = (i: Izgled): CrtajDio => (g) => {
  const [v, boja] = i.drvo;
  g.kut(v, 1.24, 1.12, 0.1, 0, 0, 0, { boja, ivica: 0.04, tama: 0.12 });
  g.kut(v, 1.06, 0.94, 0.03, 0, 0, 0.055, { boja, ivica: 0.02, tama: 0 });
  g.kut('sat', 1.12, 0.5, 0.86, 0, -0.26, -0.48, { boja: '#8a6440', ivica: 0.02 });
  g.kut('metal', 0.62, 0.3, 0.03, 0, 0.27, 0.08, { boja: M.mesing, ivica: 0.02, tama: 0 });
  g.kut('mat', 0.52, 0.2, 0.02, 0, 0.27, 0.094, { boja: '#f6ecd2', tama: 0 });
  for (const y of [0.305, 0.24]) g.kut('mat', 0.36, 0.022, 0.01, 0, y, 0.106, { boja: '#4b3a8c', tama: 0, baca: false });
  // Ručka kao školjka.
  g.kugla('metal', 0.17, 0, -0.2, 0.08, { boja: M.mesing, s: [1.2, 0.62, 0.6], tama: 0.2 }, 12);
};

const ladicaPapiri: CrtajDio = (g) => {
  for (let k = 0; k < 6; k++)
    g.kut('mat', 0.98 - (k % 3) * 0.06, 0.62 + ((k * 7) % 5) * 0.05, 0.035, ((k * 5) % 3) * 0.03 - 0.03, 0.3, -0.16 - k * 0.12, { boja: k % 2 ? '#fbf5e4' : '#e9dcb8', rz: ((k * 3) % 5) * 0.02 - 0.04, rx: -0.06, ivica: 0.008, tama: 0.1 });
};

const ladicaPecat: CrtajDio = (g) => {
  g.kut('tkanina', 0.09, 0.42, 0.015, -0.06, -0.12, 0, { boja: '#f2dc9c', rz: 0.14, tama: 0, ivica: 0.005 });
  g.kut('tkanina', 0.09, 0.42, 0.015, 0.07, -0.12, 0.004, { boja: '#f2dc9c', rz: -0.16, tama: 0, ivica: 0.005 });
  g.valj('sjaj', 0.15, 0.165, 0.05, 0, 0, 0.03, { boja: '#ffffff', rx: PI / 2, tama: 0.1 }, 14);
  g.valj('sjaj', 0.09, 0.1, 0.03, 0, 0, 0.06, { boja: '#ffffff', rx: PI / 2, tama: 0 }, 10);
};

const LICE_Y = (ORMARIC.dno + ORMARIC.h) / 2 + 0.02;
const VOSAK = new THREE.Color('#8f1f1a');
const VOSAK_ZLATO = new THREE.Color('#ffc23d').multiplyScalar(1.35);
const VOSAK_STAR = new THREE.Color('#6d675c');
const BIJELA = new THREE.Color('#ffffff');
const PRASNO = new THREE.Color('#a39a8c');
const PAPIRNO = new THREE.Color('#fbf3dc');
const ZLATNO = new THREE.Color('#ffd873');
const PRAH = new THREE.Color('#d8c39a');

class Ladice extends Predmet {
  readonly dijelovi: readonly CrtajDio[];
  private l: { otvor: Opruga; papir: number; trzaj: number; otvorena: number; pecat: Opruga; stanje: string; mnozilac: number; puni: boolean; ima: boolean }[];

  constructor(private broj: number, i: Izgled, private c: Cestice) {
    super();
    this.dijelovi = Array.from({ length: broj }, () => [ladicaLice(i), ladicaPapiri, ladicaPecat]).flat();
    this.l = Array.from({ length: broj }, () => ({ otvor: new Opruga(), papir: 0, trzaj: 0, otvorena: 0, pecat: new Opruga(), stanje: '', mnozilac: 1, puni: false, ima: false }));
  }

  primijeni(s: Stanje) {
    s.pravilo.trebinje?.ladice.forEach((x, n) => {
      const q = this.l[n];
      if (!q) return;
      q.puni = x.puni;
      q.ima = x.km > 0;
      q.mnozilac = x.zastarjela ? 0 : x.mnozilac;
      const stanje = `${q.mnozilac}|${x.puni}|${q.ima}`;
      if (stanje === q.stanje) return;
      q.stanje = stanje;
      this.boja(n * 3, x.zastarjela ? PRASNO : BIJELA);
      this.boja(n * 3 + 2, x.zastarjela ? VOSAK_STAR : x.mnozilac >= 4 ? VOSAK_ZLATO : VOSAK);
    });
  }

  signal(s: SignalPravila) {
    if (s.mjesto !== 'trebinje') return;
    const q = this.l[s.ladica];
    if (!q) return;
    const x = ladicaX(s.ladica, this.broj);
    if (s.sta === 'otvorena') {
      q.otvorena = 0.55;
      q.papir = 0;
      const n = s.mnozilac >= 4 ? 22 : s.mnozilac > 1 ? 14 : 8;
      for (let k = 0; k < n; k++)
        this.c.dodaj({ x: x + (Math.random() - 0.5) * 0.9, y: 2, z: -2.1, vx: (Math.random() - 0.5) * 3.4, vy: 3.5 + Math.random() * 3.5, vz: 0.4 + Math.random() * 1.6, boja: k % 3 ? PAPIRNO : ZLATNO, a: 1, v0: 0.2, v1: 0.16, zivot: 1.1, tezina: 11, otpor: 0.6, oblik: 1 });
    } else {
      q.trzaj = 1;
      if (s.sta === 'dozrela') for (let k = 0; k < 9; k++) this.c.dodaj({ x: x + (Math.random() - 0.5) * 1.1, y: 1.1 + Math.random() * 1.1, z: -2.15, vy: 0.9 + Math.random(), boja: ZLATNO, a: 0.9, v0: 0.12, v1: 0.02, zivot: 0.8, sjaj: true });
      if (s.sta === 'zastarjela') for (let k = 0; k < 7; k++) this.c.dodaj({ x: x + (Math.random() - 0.5), y: 1.7, z: -2.1, vx: (Math.random() - 0.5) * 0.8, vy: 0.4, boja: PRAH, a: 0.35, v0: 0.4, v1: 1.1, zivot: 1.1 });
    }
  }

  crtaj(dt: number, t: number) {
    this.miceSe = false;
    this.l.forEach((q, n) => {
      const x = ladicaX(n, this.broj);
      q.otvorena = Math.max(0, q.otvorena - dt);
      q.trzaj = Math.max(0, q.trzaj - dt * 2.2);
      const cilj = q.otvorena ? 0.95 : q.puni ? 0.42 : 0;
      q.otvor.ka(cilj, dt, 210, 17);
      q.papir += ((q.puni ? 1 : q.ima ? 0.55 : 0) - q.papir) * Math.min(1, dt * (q.puni ? 0.05 : 5));
      const pecat = !q.puni && q.ima && !q.otvorena ? 1 : 0;
      q.pecat.ka(pecat, dt, 260, 16);
      if (q.otvorena || q.trzaj || !q.otvor.mirna(cilj) || !q.pecat.mirna(pecat)) this.miceSe = true;
      // Zrela ladica se nadima i povremeno zadrhti.
      const zove = q.mnozilac >= 4 && !q.puni && q.ima ? Math.max(0, Math.sin(t * 2.6 + n)) ** 6 : 0;
      const d = Math.sin(t * 46) * (q.trzaj * q.trzaj * 0.045 + zove * 0.03);
      const z = ORMARIC.z + ORMARIC.d / 2 + 0.05 + Math.max(-0.02, q.otvor.x) + zove * 0.06;
      this.postavi(n * 3, x + d, LICE_Y, z, 0, 0, d * 0.5);
      this.postavi(n * 3 + 1, x + d, LICE_Y - 0.5 + q.papir * 0.42, z, 0, 0, 0, q.papir > 0.02 && q.otvor.x > 0.05 ? 1 : 0);
      const v = Math.max(0, q.pecat.x) * (1 + zove * 0.12);
      this.postavi(n * 3 + 2, x + d, LICE_Y - 0.02, z + 0.11, 0, 0, d, v > 0.02 ? v : 0);
    });
  }
}

/* ───────────── Neum: ventilator ljeti, grijalica zimi, roletna na prozoru ───────────── */

/** Roletna je na prozoru iza stranki; `y` je gornji rub, a `dugo` koliko ljeti visi. */
export const ROLETNA = { x: 2.6, y: 8.45, z: -16.72, w: 9.5, dugo: 2.05, skupljeno: 0.34 } as const;

const ventilatorGlava: CrtajDio = (g) => {
  g.valj('sat', 0.24, 0.3, 0.5, 0, 0, -0.32, { boja: '#e9efec', rx: PI / 2 }, 14);
  for (const [z, r] of [[-0.12, 0.8], [0.2, 0.8]] as const) g.obruc('metal', r, 0.032, 0, 0, z, { boja: '#dfe7e8', tama: 0 }, 26, 5);
  g.obruc('metal', 0.42, 0.018, 0, 0, 0.26, { boja: '#dfe7e8', tama: 0 }, 18, 4);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    g.cijev('metal', [[c * 0.1, s * 0.1, 0.29], [c * 0.5, s * 0.5, 0.26], [c * 0.8, s * 0.8, 0.04]], 0.014, { boja: '#dfe7e8', tama: 0 }, 4, 4);
  }
  g.valj('sat', 0.13, 0.13, 0.06, 0, 0, 0.3, { boja: '#d2452f', rx: PI / 2, tama: 0 }, 14);
};

const ventilatorKrila: CrtajDio = (g) => {
  for (let i = 0; i < 4; i++)
    g.na(0, 0, 0, 0, () => g.kut('sat', 0.36, 0.6, 0.03, 0.04, 0.4, 0, { boja: '#3f93b4', ry: 0.45, ivica: 0.012, tama: 0 }), 1, 0, (i / 4) * PI * 2);
  g.valj('sat', 0.13, 0.13, 0.12, 0, 0, 0, { boja: '#2c6f8d', rx: PI / 2, tama: 0 }, 12);
};

const ventilatorNoga: CrtajDio = (g) => {
  g.tokOstro('sat', [[0, 0.16], [0.4, 0.14], [0.58, 0.05], [0.58, 0], [0, 0]], 0, 0, 0, { boja: '#e9efec', tama: 0 }, 22);
  g.valj('metal', 0.055, 0.07, 1.5, 0, 0.85, 0, { boja: '#dfe7e8' }, 10);
  for (const [i, b] of ['#d2452f', '#f0c04a', '#4d9a63'].entries()) g.kut('mat', 0.13, 0.06, 0.09, -0.18 + i * 0.18, 0.15, 0.33, { boja: b, tama: 0, ivica: 0.02 });
};

const grijalica: CrtajDio = (g) => {
  g.kut('sat', 2.05, 1.42, 0.42, 0, 0.88, 0, { boja: '#c8b48c', ivica: 0.12 });
  g.kut('metal', 1.76, 1.02, 0.06, 0, 0.92, 0.2, { boja: '#f1d9b0', ivica: 0.03, tama: 0 });
  for (const s of [-1, 1]) g.kut('sat', 0.14, 0.66, 0.62, s * 0.76, -0.12, 0, { boja: '#5c4a34', ivica: 0.04 });
  for (let i = 0; i < 9; i++) g.valj('metal', 0.013, 0.013, 1.02, -0.8 + i * 0.2, 0.92, 0.32, { boja: '#efe6d2', tama: 0, baca: false }, 4);
  for (const y of [0.42, 1.42]) g.cijev('metal', [[-0.84, y, 0.32], [0.84, y, 0.32]], 0.018, { boja: '#efe6d2', tama: 0 }, 1, 4);
  g.kugla('mat', 0.09, 0.84, 1.62, 0.1, { boja: '#3a2c20' }, 8);
};

const grijalicaZar: CrtajDio = (g) => {
  for (const y of [0.62, 0.92, 1.22]) g.valj('svijetli', 0.055, 0.055, 1.6, 0, y, 0.25, { boja: '#ff7a2c', rz: PI / 2, tama: 0 }, 8);
};

const roletna: CrtajDio = (g) => {
  const { w } = ROLETNA;
  g.uDaljini(true);
  for (let i = 0; i < 11; i++) g.kut('svijetli', w, 0.074, 0.12, 0, -(i + 0.5) / 11, 0, { boja: i % 3 === 1 ? '#5fa3ba' : '#f0e6c8', rx: 0.5, tama: 0.45 });
  for (const s of [-1, 1]) g.kut('mat', 0.05, 1, 0.03, s * (w / 2 - 1), -0.5, 0.07, { boja: '#d8cfb4', tama: 0 });
};

const ZAR = new THREE.Color();

class Sezona extends Predmet {
  readonly dijelovi = [ventilatorNoga, ventilatorGlava, ventilatorKrila, grijalica, grijalicaZar, roletna];
  private zima = false;
  private prvi = true;
  private v = new Opruga();
  private g = new Opruga();
  private r = 0;
  private ugao = 0;
  private brzina = 0;
  private zar = -1;
  private dan = new THREE.Color(0, 0, 0);

  /** Uz tri ladice (koalicija) kut je zauzet, pa manji ventilator stoji na ormariću. */
  constructor(private naOrmaricu: boolean) {
    super();
  }

  primijeni(s: Stanje) {
    const p = s.pravilo.neum;
    if (!p) return;
    this.zima = p.sezona === 'zima';
    if (!this.prvi) return;
    this.prvi = false;
    this.v.x = this.r = this.zima ? 0 : 1;
    this.g.x = this.zima ? 1 : 0;
  }

  crtaj(dt: number, t: number, { dan }: Okolnosti) {
    const [x, y0, z, m] = this.naOrmaricu ? [1.62, ORMARIC.h + 0.08, ORMARIC.z, 0.5] : [KUT.x, 0, KUT.z, 1];
    const l = this.zima ? 0 : 1;
    // Jedno se skloni, pa tek onda drugo iskoči.
    const v = Math.max(0, this.v.ka(this.g.x > 0.3 ? 0 : l, dt, 190, 15));
    const g = Math.max(0, this.g.ka(this.v.x > 0.3 ? 0 : 1 - l, dt, 190, 15));
    this.r += (l - this.r) * Math.min(1, dt * 2.4);
    this.miceSe = !this.v.mirna(l) || !this.g.mirna(1 - l);
    this.brzina += (l * 17 - this.brzina) * Math.min(1, dt * 1.5);
    this.ugao = (this.ugao + this.brzina * dt) % (PI * 2);
    const gleda = Math.sin(t * 0.55) * 0.5;
    const s = v > 0.02 ? v : 0;
    this.postavi(0, x, y0, z, 0, 0, 0, s * 1.16 * m);
    this.postavi(1, x, y0 + 2.05 * v * m, z + 0.1 * m, 0.06, gleda, 0, s * 1.16 * m);
    this.postavi(2, x + Math.sin(gleda) * 0.05 * v * m, y0 + 2.05 * v * m, z + (0.1 + 0.05 * v) * m, 0.06, gleda, this.ugao, s * 1.16 * m);
    const q = g > 0.02 ? g : 0;
    this.postavi(3, x, y0 + 0.5 * q * m, z, 0, 0.12, 0, q * 1.2 * m);
    this.postavi(4, x, y0 + 0.5 * q * m, z, 0, 0.12, 0, q * 1.2 * m);
    // Šipke se polako usijavaju i dišu.
    const zar = q ? Math.round((0.9 + Math.sin(t * 1.7) * 0.12) * 12) / 12 : 0;
    if (zar !== this.zar) this.boja(4, ZAR.setScalar((this.zar = zar) * 1.5));
    const razlika = Math.abs(dan.r - this.dan.r) + Math.abs(dan.g - this.dan.g) + Math.abs(dan.b - this.dan.b);
    if (razlika > 0.03) this.boja(5, this.dan.copy(dan));
    const { dugo, skupljeno } = ROLETNA;
    this.postavi(5, ROLETNA.x, ROLETNA.y, ROLETNA.z, 0, 0, 0, [1, skupljeno + (dugo - skupljeno) * this.r, 1]);
  }
}

/* ───────────── Banja Luka: drveni dajakaš udara motkom u ritmu ───────────── */

/** Trup čamca: sedam presjeka, spolja i iznutra. */
function trup(g: Gradnja, L: number, W: number, H: number, boja: string) {
  const p: number[] = [];
  const i: number[] = [];
  const N = 10;
  for (let k = 0; k <= N; k++) {
    const q = (k / N) * 2 - 1;
    const w = (W / 2) * Math.max(0.04, 1 - Math.abs(q) ** 2.3);
    const rub = H * (1 + 0.75 * q * q);
    const dno = H * 0.62 * q * q;
    const x = (q * L) / 2;
    p.push(x, rub, -w, x, dno, -w * 0.55, x, dno, w * 0.55, x, rub, w, x, rub, w * 0.84, x, dno + 0.07, w * 0.45, x, dno + 0.07, -w * 0.45, x, rub, -w * 0.84);
    if (!k) continue;
    for (let r = 0; r < 8; r++) {
      const a = (k - 1) * 8 + r;
      const b = (k - 1) * 8 + ((r + 1) % 8);
      i.push(a, b, a + 8, b, b + 8, a + 8);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geo.setIndex(i);
  const ravna = geo.toNonIndexed();
  ravna.computeVertexNormals();
  const n = ravna.attributes.position!.count;
  g.stavi('lamperija', {
    p: Float32Array.from(ravna.attributes.position!.array), n: Float32Array.from(ravna.attributes.normal!.array),
    u: Float32Array.from({ length: n * 2 }, (_, k) => ravna.attributes.position!.array[k & 1 ? ((k - 1) / 2) * 3 + 1 : (k / 2) * 3]!),
    i: Uint32Array.from({ length: n }, (_, k) => k),
  }, 0, 0, 0, { boja, tama: 0.3 });
}

function postoljeCamca(g: Gradnja) {
  g.kut('orah', 2.2, KUT.y, 0.9, KUT.x, KUT.y / 2, KUT.z, { boja: '#ffb890', ivica: 0.05 });
  g.na(KUT.x, KUT.y, KUT.z, 0, () => {
    g.kut('orah', 2.5, 0.2, 1.05, 0, 0.1, 0, { boja: '#ffb890', ivica: 0.05 });
    // Komad Vrbasa od stakla.
    g.kut('sjaj', 2.3, 0.16, 0.86, 0, 0.26, 0, { boja: '#1f7f86', ivica: 0.07, tama: 0.3 });
    for (let i = 0; i < 5; i++) g.kut('sjaj', 0.36, 0.03, 0.05, -0.9 + i * 0.45, 0.345, (i % 2 ? 0.26 : -0.05) + 0.12, { boja: '#d3f0ec', ry: 0.12, ivica: 0.01, tama: 0, baca: false });
    // Mesingana ploča u koju motka udara.
    g.valj('metal', 0.17, 0.19, 0.12, 0.98, 0.34, 0.3, { boja: M.mesing, tama: 0 }, 14);
  });
  g.sjena(KUT.x, 0, KUT.z + 0.1, 3.3, 1.9);
}

const camac: CrtajDio = (g) => {
  trup(g, 2.3, 0.56, 0.24, '#ffd9a8');
  g.kut('lamperija', 0.1, 0.04, 0.42, -0.45, 0.2, 0, { boja: '#d99a5c', tama: 0 });
  g.kut('lamperija', 0.1, 0.04, 0.42, 0.42, 0.2, 0, { boja: '#d99a5c', tama: 0 });
};

const dajakas: CrtajDio = (g) => {
  // Izrezbaren od drveta, sa šeširom i prslukom.
  for (const s of [-1, 1]) g.valj('lamperija', 0.08, 0.085, 0.62, s * 0.11, 0.31, 0, { boja: '#5d6a86' }, 8);
  g.tok('sat', [[0.17, 0.56], [0.25, 0.82], [0.24, 1.08], [0.1, 1.2]], 0, 0, 0, { boja: '#fbf2df', tama: 0.2 }, 12, 2);
  g.tok('sat', [[0.19, 0.6], [0.265, 0.82], [0.255, 1.06]], 0, 0, -0.012, { boja: '#8f1f22', tama: 0.2, s: [1, 1, 0.94] }, 12, 2);
  g.kugla('sat', 0.185, 0, 1.36, 0.01, { boja: '#e6b083', tama: 0.15 }, 14);
  g.valj('mat', 0.3, 0.31, 0.035, 0, 1.47, 0, { boja: '#c79a52', tama: 0 }, 16);
  g.valj('mat', 0.15, 0.18, 0.16, 0, 1.55, 0, { boja: '#d8ab62', tama: 0 }, 14);
  g.valj('mat', 0.184, 0.186, 0.05, 0, 1.505, 0, { boja: '#7a1f1c', tama: 0, baca: false }, 14);
  g.kut('mat', 0.13, 0.035, 0.05, 0.12, 1.31, 0.14, { boja: '#4a2c18', ry: 0.7, ivica: 0.01, tama: 0, baca: false });
  // Obje ruke na motki.
  for (const [z, y] of [[0.16, 1.02], [-0.05, 0.86]] as const) {
    g.cijev('sat', [[0.03, 1.06, z * 1.2], [0.24, y + 0.02, z + 0.06], [0.46, y + 0.02, 0.1]], 0.06, { boja: '#fbf2df', tama: 0 }, 6, 6);
    g.kugla('sat', 0.075, 0.47, y + 0.02, 0.1, { boja: '#e6b083', tama: 0 }, 8);
  }
};

const motka: CrtajDio = (g) => {
  g.valj('lamperija', 0.036, 0.042, 3, 0, 0, 0, { boja: '#ffe2ae', tama: 0 }, 7);
  g.valj('metal', 0.055, 0.03, 0.2, 0, -1.55, 0, { boja: M.celik, tama: 0 }, 7);
  g.valj('mat', 0.048, 0.048, 0.12, 0, 1.2, 0, { boja: '#c42a1c', tama: 0 }, 7);
};

const lampica: CrtajDio = (g) => {
  g.kugla('svijetli', 0.075, 0, 0, 0, { boja: '#ffffff' }, 10);
};

const UGASENA = new THREE.Color('#5b3a1a');
const UPALJENA = new THREE.Color('#ffb52e').multiplyScalar(1.5);

class Dajak extends Predmet {
  readonly dijelovi = [camac, dajakas, motka, lampica, lampica, lampica, lampica];
  private f = 0;
  private period = 800;
  private stepen = -1;
  private ziv = 0;

  constructor(private c: Cestice) {
    super();
  }

  primijeni(s: Stanje) {
    const p = s.pravilo['banja-luka'];
    if (!p) return;
    this.period = p.periodMs;
    // Prikaz se drži stvarnog otkucaja: razlika se polako ispravi, da motka ne preskoči.
    const treba = 1 - p.doOtkucajaMs / p.periodMs;
    const d = treba - this.f - Math.round(treba - this.f);
    this.f += Math.abs(d) > 0.2 ? d : d * 0.2;
    if (p.stepen === this.stepen) return;
    this.stepen = p.stepen;
    for (let n = 0; n < 4; n++) this.boja(3 + n, n < p.stepen ? UPALJENA : UGASENA);
  }

  signal(s: SignalPravila) {
    if (s.mjesto !== 'banja-luka') return;
    if (s.sta === 'pogodak') {
      this.ziv = 1;
      for (let k = 0; k < 6; k++) this.c.dodaj({ x: KUT.x + 0.98, y: KUT.y + 0.5, z: KUT.z + 0.35, vx: (Math.random() - 0.5) * 2.4, vy: 1.6 + Math.random() * 1.4, vz: Math.random() * 1.2, boja: k % 2 ? VODA : ZLATNO, a: 0.9, v0: 0.11, v1: 0.05, zivot: 0.5, tezina: 9 });
    }
  }

  crtaj(dt: number, t: number) {
    this.f = (this.f + (dt * 1000) / this.period + 1) % 1;
    this.ziv = Math.max(0, this.ziv - dt * 1.6);
    // Udarac je tačno na f = 0: diže se polako, a pada naglo.
    const f = this.f;
    const dize = f < 0.12 ? 0 : f < 0.74 ? Math.sin(((f - 0.12) / 0.62) * (PI / 2)) : 1 - ((f - 0.74) / 0.26) ** 2.4;
    const udar = f < 0.16 ? 1 - f / 0.16 : 0;
    const val = 0.02 + 0.012 * Math.max(0, this.stepen);
    const y = KUT.y + 0.35 + Math.sin(t * 2.1) * val - udar * 0.03;
    const nagib = Math.sin(t * 1.6 + 1) * val * 1.3;
    const { x, z } = KUT;
    this.postavi(0, x - 0.05, y, z - 0.05, 0.02, 0.06, nagib);
    this.postavi(1, x + 0.1, y + 0.07 + this.ziv * Math.abs(Math.sin(this.ziv * 9)) * 0.12, z - 0.05, 0, 0.1, -0.1 - (1 - dize) * 0.16 + nagib);
    this.postavi(2, x + 0.76 - dize * 0.08, KUT.y + 1.92 + dize * 0.5, z + 0.18 - dize * 0.03, 0.06, 0, 0.13 + dize * 0.05);
    for (let n = 0; n < 4; n++) this.postavi(3 + n, x - 0.72 + n * 0.32, KUT.y + 0.12, z + 0.54, 0, 0, 0, n < this.stepen ? 1.15 + udar * 0.35 : 0.9);
  }
}
const VODA = new THREE.Color('#bfeaf0');

/* ───────────── Sarajevo: veliki predmet raste kako ide od općine do Federacije ───────────── */

const NIVO_BOJA = ['#4f7a52', '#2f5486', '#8c2a26', '#c08c26'] as const;
const NIVO_H = [0.34, 0.42, 0.5, 0.6] as const;

function postoljePredmeta(g: Gradnja) {
  g.kut('orah', 2.2, KUT.y, 1.3, KUT.x, KUT.y / 2, KUT.z, { ivica: 0.05 });
  g.na(KUT.x, KUT.y, KUT.z, 0, () => {
    g.kut('orah', 2.5, 0.16, 1.5, 0, 0.08, 0, { ivica: 0.05 });
    g.kut('tkanina', 2.24, 0.05, 1.26, 0, 0.17, 0, { boja: '#6a1f24', ivica: 0.02, tama: 0 });
    for (const s of [-1, 1]) g.kut('metal', 0.1, 0.12, 1.5, s * 1.23, 0.12, 0, { boja: M.mesing, ivica: 0.03, tama: 0 });
  });
  g.sjena(KUT.x, 0, KUT.z + 0.1, 3.3, 2.3);
}

const svezak = (n: number): CrtajDio => (g) => {
  const h = NIVO_H[n]!;
  const w = 1.86 + n * 0.06;
  const boja = NIVO_BOJA[n]!;
  g.kut('mat', w, 0.05, 1.14, 0, 0.025, 0, { boja, ivica: 0.015, tama: 0 });
  for (let i = 0; i < 4; i++)
    g.kut('mat', w - 0.12 - (i % 2) * 0.05, (h - 0.1) / 4, 1.02, ((i * 5) % 3) * 0.04 - 0.04, 0.05 + ((h - 0.1) / 4) * (i + 0.5), ((i * 7) % 3) * 0.03, { boja: i % 2 ? '#fbf5e4' : '#e6d8b2', ry: ((i * 3) % 5) * 0.015 - 0.03, ivica: 0.008, tama: 0 });
  g.kut('mat', w, 0.05, 1.14, 0, h - 0.025, 0, { boja, ivica: 0.015, tama: 0 });
  g.kut('mat', 0.05, h, 1.12, -w / 2, h / 2, 0, { boja, ivica: 0.02, tama: 0 });
  // Traka oko sveska i bijela naljepnica na čelu.
  g.kut('tkanina', 0.13, h + 0.03, 1.18, 0.42, h / 2, 0, { boja: '#f1e4c0', ivica: 0.02, tama: 0 });
  g.kut('mat', 0.7, h * 0.56, 0.02, -0.34, h / 2, 0.58, { boja: '#fdf8e8', ivica: 0.006, tama: 0 });
  for (let i = 0; i <= n; i++) g.kut('mat', 0.09, h * 0.3, 0.012, -0.34 + (i - n / 2) * 0.15, h / 2, 0.594, { boja, ivica: 0.004, tama: 0, baca: false });
  if (n === 3) {
    g.valj('sjaj', 0.2, 0.22, 0.07, 0.42, h + 0.04, 0.2, { boja: '#a3201b', tama: 0 }, 16);
    g.valj('sjaj', 0.12, 0.13, 0.04, 0.42, h + 0.085, 0.2, { boja: '#c2332a', tama: 0 }, 12);
  }
};

class VelikiPredmet extends Predmet {
  readonly dijelovi = [0, 1, 2, 3].map(svezak);
  private nivo = -1;
  private spreman = false;
  private pad = [0, 0, 0, 0];
  private prvi = true;
  private ode: { kuda: 'gore' | 'nestane' | 'nazad'; t: number; nivo: number } | null = null;

  constructor(private c: Cestice) {
    super();
  }

  primijeni(s: Stanje) {
    const p = s.pravilo.sarajevo?.predmet;
    const nivo = p ? NIVOI.indexOf(p.nivo) : -1;
    this.spreman = !!p && p.pecata >= p.treba;
    if (nivo === this.nivo) return;
    if (nivo < 0) this.ode = { kuda: 'gore', t: 0, nivo: this.nivo };
    // Novi svesci padaju jedan za drugim; zatečeni već leže.
    if (this.prvi) this.nivo = nivo;
    this.prvi = false;
    for (let n = Math.max(0, this.nivo + 1); n <= nivo; n++) this.pad[n] = 1 + (n - Math.max(0, this.nivo + 1)) * 0.35;
    this.nivo = nivo;
  }

  signal(s: SignalPravila) {
    if (s.mjesto !== 'sarajevo') return;
    if (this.ode && (s.sta === 'zagubljen' || s.sta === 'vracen')) this.ode.kuda = s.sta === 'zagubljen' ? 'nestane' : 'nazad';
    if (s.sta === 'vracen' || s.sta === 'rijesen') {
      const n = s.sta === 'vracen' ? 34 : 12;
      for (let k = 0; k < n; k++) this.c.dodaj({ x: KUT.x + (Math.random() - 0.5) * 1.6, y: 1.6 + Math.random(), z: KUT.z + 0.5, vx: (Math.random() - 0.5) * 2.6, vy: 2 + Math.random() * 4, vz: Math.random(), boja: k % 3 ? ZLATNO : PAPIRNO, a: 1, v0: 0.17, v1: 0.05, zivot: 1.1, tezina: 6, otpor: 0.5, sjaj: k % 2 === 0 });
    }
  }

  crtaj(dt: number, t: number) {
    this.miceSe = false;
    const { x, z } = KUT;
    const o = this.ode;
    if (o && (o.t += dt / 0.7) >= 1) this.ode = null;
    const hop = this.spreman ? Math.max(0, Math.sin(t * 5.2)) ** 8 * 0.1 : 0;
    let y = KUT.y + 0.2;
    for (let n = 0; n < 4; n++) {
      const kos = ((n * 5) % 3) * 0.07 - 0.06;
      if (this.ode && n <= this.ode.nivo) {
        const { t: q, kuda } = this.ode;
        this.miceSe = true;
        const e = q * q;
        if (kuda === 'nestane') this.postavi(n, x - e * 5, y - e * e * 6, z + q * 0.6, e * 1.2, kos + e * 2, e * 2.4);
        else this.postavi(n, x + (kuda === 'nazad' ? 0 : e * 1.6), y + e * 9 + n * e * 0.6, z - e, 0, kos + e * 3, 0, 1 - e * 0.5);
      } else if (n <= this.nivo) {
        const p = this.pad[n]!;
        if (p > 0) {
          this.miceSe = true;
          this.pad[n] = Math.max(0, p - dt * 2.6);
          if (this.pad[n] === 0) for (let k = 0; k < 8; k++) this.c.dodaj({ x: x + (Math.random() - 0.5) * 2, y: y + 0.05, z: z + 0.6, vx: (Math.random() - 0.5) * 2, vy: 0.4, vz: 0.6, boja: PRAH, a: 0.3, v0: 0.25, v1: 0.8, zivot: 0.5, otpor: 4 });
        }
        this.postavi(n, x, y + p * p * 6 + hop * (n + 1) * 0.5, z, 0, kos, 0, p > 1 ? 0 : 1);
      } else this.postavi(n, 0, 0, 0, 0, 0, 0, 0);
      y += NIVO_H[n]!;
    }
  }
}

/* ───────────── Visoko: iskop i nalazi ───────────── */

class Iskop extends Predmet {
  readonly dijelovi: readonly CrtajDio[];
  private redom: NalazId[] = [];
  private dub = new Opruga(-0.62);
  private udio = 0;
  private ceka = false;
  private iskoci: number[] = [];
  private trza = 0;
  private prvi = true;

  constructor(private svi: readonly NalazId[], private c: Cestice) {
    super();
    this.dijelovi = [nepoznato, ...svi.map((n) => NALAZ_CRTEZ[n])];
  }

  primijeni(s: Stanje) {
    const p = s.pravilo.visoko;
    if (!p) return;
    const udio = p.treba ? Math.min(1, p.pecata / p.treba) : 0;
    if (udio !== this.udio) this.trza = 1;
    this.udio = udio;
    this.ceka = !!p.ponuda;
    p.uzeti.forEach((n, i) => {
      if (this.redom[i] === n) return;
      this.redom[i] = n;
      this.iskoci[i] = this.prvi ? 1 : 0;
    });
    this.redom.length = p.uzeti.length;
    this.prvi = false;
  }

  signal(s: SignalPravila) {
    if (s.mjesto !== 'visoko') return;
    const x = ISKOP.x + ISKOP.jama;
    for (let k = 0; k < 16; k++)
      this.c.dodaj({ x: x + (Math.random() - 0.5) * 0.7, y: 0.3, z: ISKOP.z, vx: (Math.random() - 0.5) * 2.4, vy: 2 + Math.random() * 3, vz: (Math.random() - 0.3) * 1.4, boja: k % 4 ? PIJESAK : ZLATNO, a: 0.8, v0: 0.14, v1: 0.09, zivot: 0.8, tezina: 10 });
  }

  crtaj(dt: number, t: number) {
    const x = ISKOP.x + ISKOP.jama;
    this.trza = Math.max(0, this.trza - dt * 5);
    const cilj = this.ceka ? 0.34 : -0.62 + this.udio * 0.66;
    this.dub.ka(cilj, dt, 150, 13);
    this.miceSe = !this.dub.mirna(cilj);
    const zove = this.ceka ? Math.max(0, Math.sin(t * 4)) ** 4 : 0;
    this.postavi(0, x, 0.14 + this.dub.x + zove * 0.12, ISKOP.z, 0, 0.3 + (this.ceka ? t * 0.9 : 0), Math.sin(t * 60) * this.trza * 0.03);
    // Isti nalaz se smije uzeti više puta: svaki sljedeći put je veći.
    const v = this.svi.map(() => 0);
    const od = this.svi.map(() => 0);
    this.redom.forEach((n, i) => {
      const k = this.svi.indexOf(n);
      if (k < 0) return;
      const f = (this.iskoci[i] = Math.min(1, this.iskoci[i]! + dt * 1.7));
      if (f < 1) this.miceSe = true;
      v[k] = v[k]! ? v[k]! + 0.13 * f : f;
      od[k] = f;
    });
    this.svi.forEach((_, k) => {
      const f = od[k]!;
      const [mx, mz] = mjestoNalaza(k);
      const luk = Math.sin(f * PI);
      this.postavi(1 + k, x + (mx - x) * f, 0.18 + luk * 1.6, ISKOP.z + (mz - ISKOP.z) * f, 0, (1 - f) * 7 + (((k * 5) % 4) - 1.5) * 0.12, 0, v[k]! > 0.02 ? v[k]! * 0.92 + luk * 0.4 : 0);
    });
  }
}
const PIJESAK = new THREE.Color('#d0a868');

/** Nalaz koji je Vodič donio u drugo mjesto: stoji sam, na komadu kamena. */
class JedanNalaz extends Predmet {
  readonly dijelovi: readonly CrtajDio[];
  private v = new Opruga();

  constructor(n: NalazId) {
    super();
    this.dijelovi = [NALAZ_CRTEZ[n], (g) => g.kut('mat', 0.8, 0.12, 0.7, 0, 0.06, 0, { boja: '#b9ab8d', ivica: 0.04 })];
  }
  primijeni() {}
  crtaj(dt: number) {
    const v = Math.max(0.02, this.v.ka(1, dt, 200, 14));
    this.miceSe = !this.v.mirna(1);
    this.postavi(0, -0.55, 0.12, 6.2, 0, 0.25, 0, v * 1.15);
    this.postavi(1, -0.55, 0, 6.2, 0, 0.1, 0, v);
  }
}

/* ───────────── Sve zajedno ───────────── */

/** Nepomični dijelovi, za mrežu stola. */
export function stalci(g: Gradnja, mjesto: MjestoId, p: Postava, i: Izgled) {
  if (p.ladica) ormaric(g, p.ladica, i);
  if (p.iskop) sanduk(g);
  if (mjesto === 'banja-luka') postoljeCamca(g);
  if (mjesto === 'sarajevo') postoljePredmeta(g);
}

const kljuc = (s: Stanje, nivo: number): string => {
  const p = s.pravilo;
  return [s.mjesto, nivo > 0, p.trebinje?.ladice.length ?? 0, p.visoko ? (p.visoko.treba ? 'iskop' : p.visoko.uzeti.join()) : '', !!p.neum, !!p['banja-luka'], !!p.sarajevo].join('|');
};

export class Pravila {
  readonly grupa = new THREE.Group();
  private lutka: Lutka | null = null;
  private predmeti: Predmet[] = [];
  private kljuc = '';
  private zeljeni = '';
  private s: Stanje | null = null;
  private nivo = 0;
  private kutije: THREE.Box3[] = [];

  constructor(private mat: Materijali, private c: Cestice, private grijanje: Grijanje) {}

  /** @param nivo koliko je soba uređena (0–4) */
  primijeni(s: Stanje, nivo: number) {
    this.s = s;
    this.nivo = nivo;
    this.zeljeni = kljuc(s, nivo);
    if (this.kljuc !== this.zeljeni) return;
    for (const p of this.predmeti) p.primijeni(s);
  }

  /** Predmeti na stolu još nisu oni koji trebaju. */
  get treba(): boolean {
    return this.s !== null && this.kljuc !== this.zeljeni;
  }

  *gradi(i: Izgled): Komadi {
    while (this.treba) {
      const s = this.s!;
      const novi = this.zeljeni;
      const p = s.pravilo;
      const predmeti: Predmet[] = [];
      const ladica = p.trebinje?.ladice.length ?? 0;
      if (ladica) predmeti.push(new Ladice(ladica, i, this.c));
      if (p.visoko?.treba) predmeti.push(new Iskop(Object.keys(NALAZ_CRTEZ) as NalazId[], this.c));
      else if (p.visoko?.uzeti[0]) predmeti.push(new JedanNalaz(p.visoko.uzeti[0]));
      if (p.neum) predmeti.push(new Sezona(ladica > 1));
      if (p['banja-luka']) predmeti.push(new Dajak(this.c));
      if (p.sarajevo) predmeti.push(new VelikiPredmet(this.c));
      predmeti.push(...mjesni(s.mjesto, this.nivo));
      let lutka: Lutka | null = null;
      if (predmeti.length) {
        lutka = yield* Lutka.napravi(this.mat, predmeti.flatMap((x) => x.dijelovi));
        let od = 0;
        for (const x of predmeti) {
          x.vezi(lutka, od);
          od += x.dijelovi.length;
        }
        yield* this.grijanje.zagrij(lutka.mreza);
      }
      if (novi !== this.zeljeni) {
        lutka?.unisti();
        continue;
      }
      this.skloni();
      this.kljuc = novi;
      this.lutka = lutka;
      this.predmeti = predmeti;
      this.kutije = Array.from({ length: ladica }, (_, n) => {
        const x = ladicaX(n, ladica);
        return new THREE.Box3(new THREE.Vector3(x - 0.71, 0, ORMARIC.z - 0.5), new THREE.Vector3(x + 0.71, ORMARIC.h + 0.1, ORMARIC.z + 1.1));
      });
      if (!lutka) return;
      for (const x of predmeti) x.primijeni(this.s!);
      this.crtaj(0, 0);
      this.grupa.add(lutka.mreza);
    }
  }

  private skloni() {
    this.lutka?.mreza.removeFromParent();
    this.lutka?.unisti();
    this.lutka = null;
    this.predmeti = [];
  }

  signal(s: SignalPravila) {
    for (const p of this.predmeti) p.signal(s);
  }

  get miceSe(): boolean {
    return this.predmeti.some((p) => p.miceSe);
  }

  readonly okolnosti: Okolnosti = { dan: new THREE.Color('#ffffff'), vjetar: 0, udarac: 0 };

  crtaj(dt: number, t: number) {
    const o = this.okolnosti;
    for (const p of this.predmeti) p.crtaj(dt, t, o);
    o.udarac = 0;
  }

  /** Gdje visi privjesak `n`-te ladice; malo razmaknuti od ladica, da jedan drugog ne pokriju. */
  tacka(n: number, v: THREE.Vector3): boolean {
    const broj = this.kutije.length;
    if (n >= broj) return false;
    v.set(broj > 1 ? -0.02 + (n - (broj - 1) / 2) * 2.12 : ladicaX(0, 1), ORMARIC.h + 0.12, ORMARIC.z + ORMARIC.d / 2);
    return true;
  }

  pogodak(r: THREE.Ray): { mjesto: MjestoPravila; izbor: number } | null {
    const izbor = this.kutije.findIndex((k) => r.intersectsBox(k));
    return izbor < 0 ? null : { mjesto: 'trebinje', izbor };
  }

  unisti() {
    this.skloni();
  }
}
