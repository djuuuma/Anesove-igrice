import * as THREE from 'three';
import { Slucaj, type Crtac } from './alat';
import { OSOBINE, PONAVLJANJE, type Materijali, type Vrsta, type VrstaMreze } from './materijali';
import { dovrsi } from './poslovi';
import { napuni, posalji, praznaTekstura } from './slanje';

/**
 * Gradnja nepomičnih predmeta: svaki komad se odmah upiše u zajedničku mrežu svoje vrste materijala, a
 * boja i sjenka u uglovima idu u boje tačaka. Zato cijeli šalter sa stotinu sitnica ima desetak poziva
 * crtanja. Mjere su iste kao u ugovoru (decimetri).
 */

/** Na ovom sloju je ono što vidi samo svjetlo: spojene sjenke i okvir prozora. */
export const SLOJ_SJENE = 1;
/** Ovo vidi samo sunce: okvir prozora i ono što lampi ne treba. */
export const SLOJ_SUNCA = 2;
/** Ovdje predmet dobije svoj prvi kadar prije nego što ga iko vidi (`Grijanje`). */
export const SLOJ_GRIJANJA = 7;

/** Sirov oblik: ravni nizovi, isti za sve komade te mjere. */
export interface Oblik {
  p: Float32Array;
  n: Float32Array;
  u: Float32Array;
  i: Uint32Array;
}

export interface Opis {
  boja?: THREE.ColorRepresentation;
  rx?: number;
  ry?: number;
  rz?: number;
  /** Rastezanje. */
  s?: number | readonly [number, number, number];
  /** Koliko je dno tamnije od vrha (0–1). */
  tama?: number;
  /** Poluprečnik skošenja ivice (samo `kut`). */
  ivica?: number;
  /** Veličina šare drveta (veće = sitnije). */
  sara?: number;
  baca?: boolean;
}

const kvadri = new Map<string, Oblik>();

/** Kutija skošenih ivica čije se normale prelivaju: izgleda zaobljeno, a ima samo 44 trougla. */
export function kvadar(w: number, h: number, d: number, ivica = 0.05): Oblik {
  const b = Math.min(ivica, w * 0.45, h * 0.45, d * 0.45);
  const kljuc = `${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}|${b.toFixed(3)}`;
  const gotov = kvadri.get(kljuc);
  if (gotov) return gotov;
  const pol = [w / 2, h / 2, d / 2];
  const p: number[] = [];
  const n: number[] = [];
  const u: number[] = [];
  const idx: number[] = [];
  const mjere = [w, h, d];
  const najduza = mjere.indexOf(Math.max(...mjere));
  // Tačka strane (osa a, predznak s) prema uglu (sx, sy, sz).
  const tacka = new Map<string, number>();
  for (let a = 0; a < 3; a++)
    for (const s of [-1, 1])
      for (const q of [-1, 1])
        for (const r of [-1, 1]) {
          const o1 = (a + 1) % 3;
          const o2 = (a + 2) % 3;
          const v = [0, 0, 0];
          const c = [0, 0, 0];
          c[a] = s;
          c[o1] = q;
          c[o2] = r;
          v[a] = s * pol[a]!;
          v[o1] = q * (pol[o1]! - b);
          v[o2] = r * (pol[o2]! - b);
          tacka.set(`${a}|${c.join()}`, p.length / 3);
          p.push(...v);
          const nn = [0, 0, 0];
          nn[a] = s;
          n.push(...nn);
          // Godovi idu uz najdužu stranu komada.
          const duz = o1 === najduza ? o1 : o2 === najduza ? o2 : mjere[o1]! > mjere[o2]! ? o1 : o2;
          const pop = duz === o1 ? o2 : o1;
          u.push(v[duz]!, v[pop]!);
        }
  const trougao = (x: number, y: number, z: number) => {
    const A = [p[x * 3]!, p[x * 3 + 1]!, p[x * 3 + 2]!];
    const e1 = [p[y * 3]! - A[0]!, p[y * 3 + 1]! - A[1]!, p[y * 3 + 2]! - A[2]!];
    const e2 = [p[z * 3]! - A[0]!, p[z * 3 + 1]! - A[1]!, p[z * 3 + 2]! - A[2]!];
    const k = [e1[1]! * e2[2]! - e1[2]! * e2[1]!, e1[2]! * e2[0]! - e1[0]! * e2[2]!, e1[0]! * e2[1]! - e1[1]! * e2[0]!];
    const van = [n[x * 3]! + n[y * 3]! + n[z * 3]!, n[x * 3 + 1]! + n[y * 3 + 1]! + n[z * 3 + 1]!, n[x * 3 + 2]! + n[y * 3 + 2]! + n[z * 3 + 2]!];
    if (k[0]! * van[0]! + k[1]! * van[1]! + k[2]! * van[2]! < 0) idx.push(x, z, y);
    else idx.push(x, y, z);
  };
  const t = (a: number, c: number[]) => tacka.get(`${a}|${c.join()}`)!;
  for (let a = 0; a < 3; a++)
    for (const s of [-1, 1]) {
      const c = (q: number, r: number) => {
        const v = [0, 0, 0];
        v[a] = s;
        v[(a + 1) % 3] = q;
        v[(a + 2) % 3] = r;
        return t(a, v);
      };
      trougao(c(-1, -1), c(1, -1), c(1, 1));
      trougao(c(-1, -1), c(1, 1), c(-1, 1));
    }
  for (let a = 0; a < 3; a++) {
    const o1 = (a + 1) % 3;
    const o2 = (a + 2) % 3;
    for (const q of [-1, 1])
      for (const r of [-1, 1]) {
        const c = (s: number) => {
          const v = [0, 0, 0];
          v[a] = s;
          v[o1] = q;
          v[o2] = r;
          return v;
        };
        trougao(t(o1, c(-1)), t(o1, c(1)), t(o2, c(1)));
        trougao(t(o1, c(-1)), t(o2, c(1)), t(o2, c(-1)));
      }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) trougao(t(0, [x, y, z]), t(1, [x, y, z]), t(2, [x, y, z]));
  const o: Oblik = { p: new Float32Array(p), n: new Float32Array(n), u: new Float32Array(u), i: new Uint32Array(idx) };
  if (kvadri.size < 800) kvadri.set(kljuc, o);
  return o;
}

/** Oblik iz three.js geometrije (geometrija se gasi). */
/** Obična kutija za sitnice u daljini. */
function kutija(w: number, h: number, d: number): Oblik {
  const kljuc = `k${w.toFixed(2)}|${h.toFixed(2)}|${d.toFixed(2)}`;
  let o = kvadri.get(kljuc);
  if (!o) kvadri.set(kljuc, (o = izGeometrije(new THREE.BoxGeometry(w, h, d))));
  return o;
}

export function izGeometrije(g: THREE.BufferGeometry): Oblik {
  const p = g.attributes.position as THREE.BufferAttribute;
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.normal as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute | undefined;
  const o: Oblik = {
    p: Float32Array.from(p.array), n: Float32Array.from(n.array),
    u: uv ? Float32Array.from(uv.array) : new Float32Array(p.count * 2),
    i: g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: p.count }, (_, k) => k),
  };
  g.dispose();
  // Vrh i dno tokarenih komada imaju prazne trouglove; ne troši ih.
  const A = o.p;
  const isti = (a: number, b: number) => Math.abs(A[a * 3]! - A[b * 3]!) + Math.abs(A[a * 3 + 1]! - A[b * 3 + 1]!) + Math.abs(A[a * 3 + 2]! - A[b * 3 + 2]!) < 1e-6;
  let k = 0;
  for (let q = 0; q < o.i.length; q += 3) {
    const [a, b, c] = [o.i[q]!, o.i[q + 1]!, o.i[q + 2]!];
    if (isti(a, b) || isti(b, c) || isti(a, c)) continue;
    o.i[k++] = a;
    o.i[k++] = b;
    o.i[k++] = c;
  }
  if (k < o.i.length) o.i = o.i.slice(0, k);
  return o;
}

/** Izbaci tačke profila koje leže gotovo na pravoj između susjeda: oblik ostaje isti, a prstenova je manje. */
function prorijedi(t: THREE.Vector2[]): THREE.Vector2[] {
  if (t.length < 4) return t;
  let v = 0;
  for (const q of t) v = Math.max(v, Math.abs(q.x), Math.abs(q.y - t[0]!.y));
  const prag = v * 0.007;
  const ostaje = new Set([0, t.length - 1]);
  const dijeli = (a: number, b: number) => {
    const A = t[a]!;
    const B = t[b]!;
    const l = A.distanceTo(B) || 1e-6;
    let naj = prag;
    let k = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((B.x - A.x) * (A.y - t[i]!.y) - (A.x - t[i]!.x) * (B.y - A.y)) / l;
      if (d > naj) {
        naj = d;
        k = i;
      }
    }
    if (k < 0) return;
    ostaje.add(k);
    dijeli(a, k);
    dijeli(k, b);
  };
  dijeli(0, t.length - 1);
  return t.filter((_, i) => ostaje.has(i));
}

/** Komad papira na atlasu. */
export interface Isjecak {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

interface Dirano {
  x: number;
  y: number;
  w: number;
  h: number;
}

const MJESTO = new THREE.Vector3();

/**
 * Sve sličice jedne grupe (table, naljepnice, kalendari) na jednom platnu, pa su jedan poziv crtanja.
 * Platno je u običnoj memoriji, a na karticu ide samo ono što je novo, sličica po sličica.
 */
export class Atlas {
  readonly tex: THREE.DataTexture;
  private c = document.createElement('canvas');
  private g: CanvasRenderingContext2D;
  private x = 0;
  private y = 0;
  private red = 0;
  private imena = new Map<string, Isjecak>();
  private r = new Slucaj(11);
  private novo: Dirano[] = [];
  private poslano = false;

  constructor(private sirina = 1024, private visina = 1024, private k = 1) {
    this.c.width = Math.round(sirina * k);
    this.c.height = Math.round(visina * k);
    this.g = this.c.getContext('2d', { willReadFrequently: true })!;
    this.tex = praznaTekstura(this.c.width, this.c.height);
    this.tex.colorSpace = THREE.SRGBColorSpace;
  }

  /** Nacrta sličicu (samo prvi put) i vrati njeno mjesto. */
  slika(ime: string, w: number, h: number, crtaj: Crtac): Isjecak {
    const ima = this.imena.get(ime);
    if (ima) return ima;
    if (this.x + w + 4 > this.sirina) {
      this.x = 0;
      this.y += this.red + 4;
      this.red = 0;
    }
    if (this.y + h > this.visina) {
      console.warn('Šalter: atlas je pun', ime);
      return { u0: 0, v0: 0.01, u1: 0.01, v1: 0 };
    }
    const { g, k } = this;
    g.save();
    g.scale(k, k);
    g.translate(this.x + 2, this.y + 2);
    g.beginPath();
    g.rect(-1, -1, w + 2, h + 2);
    g.clip();
    crtaj(g, w, h, this.r);
    g.restore();
    const px = Math.floor(this.x * k);
    const py = Math.floor(this.y * k);
    this.novo.push({ x: px, y: py, w: Math.min(this.c.width, Math.ceil((this.x + w + 4) * k)) - px, h: Math.min(this.c.height, Math.ceil((this.y + h + 4) * k)) - py });
    // Prvi red piksela je gore, pa je v = 0 vrh sličice na platnu.
    const o: Isjecak = {
      u0: (this.x + 2.5) / this.sirina, u1: (this.x + 1.5 + w) / this.sirina,
      v1: (this.y + 2.5) / this.visina, v0: (this.y + 1.5 + h) / this.visina,
    };
    this.x += w + 4;
    this.red = Math.max(this.red, h);
    this.imena.set(ime, o);
    return o;
  }

  /** Pošalje najviše toliko novih sličica; vraća true kad je sve na kartici. */
  posalji(rn: THREE.WebGLRenderer, najvise = Infinity): boolean {
    if (!this.novo.length) return true;
    if (!this.poslano && najvise === Infinity) {
      // Sve odjednom: jedno veliko slanje je jeftinije od mnogo malih.
      this.novo.length = 0;
      this.poslano = true;
      napuni(this.tex, new Uint8Array(this.g.getImageData(0, 0, this.c.width, this.c.height).data.buffer));
      rn.initTexture(this.tex);
      this.tex.image.data = null as unknown as Uint8Array;
      this.tex.source.dataReady = false;
      return true;
    }
    if (!this.poslano) rn.initTexture(this.tex);
    this.poslano = true;
    while (this.novo.length && najvise-- > 0) {
      const d = this.novo.shift()!;
      const px = new Uint8Array(this.g.getImageData(d.x, d.y, d.w, d.h).data.buffer);
      posalji(rn, new THREE.DataTexture(px, d.w, d.h), this.tex, null, MJESTO.set(d.x, d.y, 0), !this.novo.length);
    }
    return !this.novo.length;
  }

  /** Kartica je sve zaboravila: pošalji ponovo cijelo platno. */
  iznova() {
    this.poslano = false;
    this.novo = [{ x: 0, y: 0, w: this.c.width, h: this.c.height }];
  }

  unisti() {
    this.tex.dispose();
    this.novo.length = 0;
    this.c.width = this.c.height = 1;
  }
}

interface Dio {
  o: Oblik;
  m: THREE.Matrix4;
  b: THREE.Color;
  tama: number;
  sara: number;
  vrsta: Vrsta;
  /** Grublji oblik za sjenku; null = ne baca je. */
  sjena: Oblik | null;
  du: number;
  dv: number;
  isj?: Isjecak;
}

/** Osnovna boja oraha: sama šara je svijetla. */
const ORAH = new THREE.Color('#8a4a28');
/** Ove vrste nikad ne bacaju sjenku. */
const BEZ_SJENE: ReadonlySet<Vrsta> = new Set(['svijetli', 'slika', 'staklo', 'sjena', 'sjaji']);

const grubiTok = (p: readonly (readonly [number, number])[]) => izGeometrije(new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), 10));

/** Vidi li se iz nekog kadra dio koji zauzima toliko po širini i dubini. */
export type Vidljiv = (x0: number, x1: number, z0: number, z1: number) => boolean;

/** Kolika je mreža u pogledu `k` (po redu iz `gotovo`); `null` = cijela. Ne dodaje nijedan poziv crtanja. */
export function samoPogled(grupa: THREE.Object3D, k: number | null) {
  for (const o of grupa.children) {
    const d = (o as THREE.Mesh).geometry?.userData.pogledi as { od: number; koliko: number }[] | undefined;
    if (!d) continue;
    const r = k === null ? null : d[k];
    (o as THREE.Mesh).geometry.setDrawRange(r?.od ?? 0, r?.koliko ?? Infinity);
  }
}

const EUL = new THREE.Euler();
const KVA = new THREE.Quaternion();
const POZ = new THREE.Vector3();
const SKA = new THREE.Vector3();

/** Odakle se prostorija otprilike gleda (u njenim koordinatama). */
const OKO = new THREE.Vector3(0, 8, 15);
/** Kod njih redoslijed mijenja sliku, pa ostaje kako su složene. */
const PROVIDNE: ReadonlySet<VrstaMreze> = new Set(['sjena', 'sjaji', 'staklo']);

/** Toliko tačaka se složi prije nego što posao smije stati. */
const KOMAD = 1500;

export class Gradnja {
  private dijelovi = new Map<VrstaMreze, Dio[]>();
  private stek: THREE.Matrix4[] = [new THREE.Matrix4()];
  readonly r = new Slucaj(23);

  constructor(readonly mat: Materijali, readonly atlas: Atlas | null = null) {}

  private udaljeno = false;

  /** Sve što `f` doda je daleko od kamere: manje trouglova, sitne kutije bez skošenja i bez prave sjenke. */
  daleko(f: () => void) {
    const p = this.uDaljini(true);
    f();
    this.udaljeno = p;
  }

  /** Isto za gradnju po komadima; vraća kako je bilo prije. */
  uDaljini(da: boolean): boolean {
    const p = this.udaljeno;
    this.udaljeno = da;
    return p;
  }

  private seg(n: number): number {
    return this.udaljeno ? Math.max(5, Math.round(n * 0.55)) : n;
  }

  /** Sve što `f` doda stoji u novom ishodištu. */
  na(x: number, y: number, z: number, ry: number, f: () => void, s = 1, rx = 0, rz = 0) {
    const m = new THREE.Matrix4().compose(POZ.set(x, y, z), KVA.setFromEuler(EUL.set(rx, ry, rz, 'YXZ')), SKA.set(s, s, s));
    this.stek.push(m.premultiply(this.stek[this.stek.length - 1]!));
    f();
    this.stek.pop();
  }

  stavi(vrsta: Vrsta, o: Oblik, x: number, y: number, z: number, op: Opis = {}, isj?: Isjecak, grubo: () => Oblik = () => o) {
    const s = op.s ?? 1;
    const m = new THREE.Matrix4().compose(
      POZ.set(x, y, z), KVA.setFromEuler(EUL.set(op.rx ?? 0, op.ry ?? 0, op.rz ?? 0, 'YXZ')),
      typeof s === 'number' ? SKA.set(s, s, s) : SKA.set(s[0], s[1], s[2]),
    ).premultiply(this.stek[this.stek.length - 1]!);
    const baca = !this.udaljeno && (op.baca ?? !BEZ_SJENE.has(vrsta));
    const kljuc: VrstaMreze = OSOBINE[vrsta] ? 'sve' : vrsta;
    let red = this.dijelovi.get(kljuc);
    if (!red) this.dijelovi.set(kljuc, (red = []));
    const b = new THREE.Color(op.boja ?? '#ffffff');
    // Nijedna dva komada nisu potpuno iste boje.
    if (vrsta !== 'svijetli' && vrsta !== 'slika' && vrsta !== 'sjena') b.multiplyScalar(this.r.od(0.95, 1.04));
    if (vrsta === 'orah') b.multiply(ORAH);
    red.push({ o, m, b, vrsta, sjena: baca ? grubo() : null, tama: op.tama ?? 0.28, sara: op.sara ?? 1, du: this.r.n(), dv: this.r.n(), isj });
  }

  kut(v: Vrsta, w: number, h: number, d: number, x: number, y: number, z: number, op: Opis = {}) {
    const prosta = this.udaljeno && Math.min(w, h, d) < 0.7 && Math.max(w, h, d) < 3.4;
    this.stavi(v, prosta ? kutija(w, h, d) : kvadar(w, h, d, op.ivica ?? 0.05), x, y, z, op);
  }

  valj(v: Vrsta, gore: number, dolje: number, h: number, x: number, y: number, z: number, op: Opis = {}, seg = 20) {
    this.stavi(v, izGeometrije(new THREE.CylinderGeometry(gore, dolje, h, this.seg(seg))), x, y, z, op, undefined, () => izGeometrije(new THREE.CylinderGeometry(gore, dolje, h, Math.min(seg, 9))));
  }

  /** Tokareno, glatkog profila: [poluprečnik, visina] odozdo prema gore. */
  tok(v: Vrsta, p: readonly (readonly [number, number])[], x: number, y: number, z: number, op: Opis = {}, seg = 28, gustina = 4) {
    const t = new THREE.SplineCurve(p.map(([a, b]) => new THREE.Vector2(a, b))).getPoints(p.length * (this.udaljeno ? Math.min(2, gustina) : gustina));
    for (const q of t) q.x = Math.max(0, q.x);
    this.stavi(v, izGeometrije(new THREE.LatheGeometry(prorijedi(t), this.seg(seg))), x, y, z, op, undefined, () => grubiTok(p));
  }

  /** Tokareno, s oštrim prelomima. */
  tokOstro(v: Vrsta, p: readonly (readonly [number, number])[], x: number, y: number, z: number, op: Opis = {}, seg = 28) {
    const pov: THREE.Vector2[] = [];
    // Svaki prelom ima dvije bliske tačke, pa ivica ostane oštra i osvijetljena.
    for (let k = 0; k < p.length; k++) {
      const [a, b] = p[k]!;
      const pr = p[k - 1];
      const sl = p[k + 1];
      if (pr) pov.push(new THREE.Vector2(a + (pr[0] - a) * 0.04, b + (pr[1] - b) * 0.04));
      if (!pr || !sl) pov.push(new THREE.Vector2(a, b));
      if (sl) pov.push(new THREE.Vector2(a + (sl[0] - a) * 0.04, b + (sl[1] - b) * 0.04));
    }
    this.stavi(v, izGeometrije(new THREE.LatheGeometry(pov, this.seg(seg))), x, y, z, op, undefined, () => grubiTok(p));
  }

  cijev(v: Vrsta, t: readonly (readonly [number, number, number])[], r: number, op: Opis = {}, duzina = 24, krug = 8) {
    const k = new THREE.CatmullRomCurve3(t.map((q) => new THREE.Vector3(...q)));
    // Vrlo tanke žice ne bacaju sjenku.
    this.stavi(v, izGeometrije(new THREE.TubeGeometry(k, duzina, r, krug)), 0, 0, 0, r < 0.05 ? { ...op, baca: false } : op, undefined, () => izGeometrije(new THREE.TubeGeometry(k, Math.min(10, duzina), r, 4)));
  }

  kugla(v: Vrsta, r: number, x: number, y: number, z: number, op: Opis = {}, seg = 18) {
    const op2 = r < 0.2 ? { ...op, baca: false } : op;
    seg = this.seg(seg);
    this.stavi(v, izGeometrije(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7))), x, y, z, op2, undefined, () => izGeometrije(new THREE.SphereGeometry(r, 9, 6)));
  }

  obruc(v: Vrsta, r: number, deb: number, x: number, y: number, z: number, op: Opis = {}, seg = 28, krug = 8, luk = Math.PI * 2) {
    this.stavi(v, izGeometrije(new THREE.TorusGeometry(r, deb, this.seg(krug), this.seg(seg), luk)), x, y, z, { ...op, baca: false });
  }

  ravan(v: Vrsta, w: number, h: number, x: number, y: number, z: number, op: Opis = {}) {
    this.stavi(v, izGeometrije(new THREE.PlaneGeometry(w, h)), x, y, z, op);
  }

  krug(v: Vrsta, r: number, x: number, y: number, z: number, op: Opis = {}, seg = 24) {
    this.stavi(v, izGeometrije(new THREE.CircleGeometry(r, seg)), x, y, z, op);
  }

  /** Sličica s atlasa na ravnoj ploči. */
  slika(ime: string, pw: number, ph: number, crtaj: Crtac, w: number, h: number, x: number, y: number, z: number, op: Opis = {}) {
    if (!this.atlas) return;
    this.stavi('slika', izGeometrije(new THREE.PlaneGeometry(w, h)), x, y, z, { tama: 0, ...op }, this.atlas.slika(ime, pw, ph, crtaj));
  }

  /** Meka dodirna sjenka na vodoravnoj podlozi visine `y`. */
  sjena(x: number, y: number, z: number, w: number, d: number, ry = 0) {
    this.stavi('sjena', izGeometrije(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2)), x, y + 0.012, z, { ry, tama: 0 });
  }

  /**
   * Bliže kameri prvo: ono iza toga kartica tada preskoči prije nego što mu izračuna svjetlo. Mjeri se najdalja
   * tačka, da zidovi i pod dođu na kraj.
   */
  private *odBlizeg(d: Dio[]): Generator<void> {
    const dalje = new Map<Dio, number>();
    const v = new THREE.Vector3();
    let radi = 0;
    for (const x of d) {
      if ((radi += x.o.p.length) > KOMAD * 6) {
        radi = 0;
        yield;
      }
      let n = 0;
      for (let q = 0; q < x.o.p.length; q += 3) n = Math.max(n, v.set(x.o.p[q]!, x.o.p[q + 1]!, x.o.p[q + 2]!).applyMatrix4(x.m).distanceToSquared(OKO));
      dalje.set(x, n);
    }
    d.sort((x, y) => dalje.get(x)! - dalje.get(y)!);
  }

  /** Prvo ono što se vidi samo iz prvog pogleda, pa iz oba, pa samo iz drugog: svaki je tako jedan raspon. */
  private *poredaj(d: Dio[], pogledi: readonly Vidljiv[]): Generator<void, Map<Dio, boolean[]>> {
    const vidi = new Map<Dio, boolean[]>();
    const v = new THREE.Vector3();
    let radi = 0;
    for (const x of d) {
      if ((radi += x.o.p.length) > KOMAD * 6) {
        radi = 0;
        yield;
      }
      const b = [Infinity, -Infinity, Infinity, -Infinity] as [number, number, number, number];
      for (let q = 0; q < x.o.p.length; q += 3) {
        v.set(x.o.p[q]!, x.o.p[q + 1]!, x.o.p[q + 2]!).applyMatrix4(x.m);
        b[0] = Math.min(b[0], v.x);
        b[1] = Math.max(b[1], v.x);
        b[2] = Math.min(b[2], v.z);
        b[3] = Math.max(b[3], v.z);
      }
      vidi.set(x, pogledi.map((f) => f(...b)));
    }
    const mjesto = (x: Dio) => {
      const [a, b] = vidi.get(x)!;
      return a ? (b ? 1 : 0) : b ? 2 : 3;
    };
    d.sort((x, y) => mjesto(x) - mjesto(y));
    return vidi;
  }

  /**
   * Spoji sve u mreže po materijalu. Sjenku baca samo jedna dodatna mreža bez boje na sloju `SLOJ_SJENE`
   * (vidi je samo kamera svjetla), pa cijela grupa u crtanju sjenki košta jedan poziv.
   * @param pogledi najviše dva susjedna kadra: komadi se poredaju tako da se iz svakog crta samo ono što se vidi.
   */
  gotovo(sjenka = true, pogledi: readonly Vidljiv[] = []): THREE.Group {
    return dovrsi(this.slozi(sjenka, pogledi, false));
  }

  /** Isto kao `gotovo`, ali po komadima: svaki `yield` je mjesto gdje posao može stati do sljedećeg kadra. */
  *slozi(sjenka = true, pogledi: readonly Vidljiv[] = [], polako = true): Generator<void, THREE.Group> {
    if (polako && this.atlas) while (!this.atlas.posalji(this.mat.rn, 3)) yield;
    let radi = 0;
    const grupa = new THREE.Group();
    const sp: Float32Array[] = [];
    const si: { i: Uint32Array | Uint16Array; od: number }[] = [];
    let st = 0;
    let sn = 0;
    const v = new THREE.Vector3();
    const nm = new THREE.Matrix3();
    for (const [vrsta, d] of this.dijelovi) {
      let nt = 0;
      let ni = 0;
      const dio = pogledi.map(() => ({ od: 0, koliko: 0 }));
      if (!PROVIDNE.has(vrsta)) yield* this.odBlizeg(d);
      const vidi = pogledi.length ? yield* this.poredaj(d, pogledi) : null;
      for (const x of d) {
        nt += x.o.p.length / 3;
        ni += x.o.i.length;
      }
      const p = new Float32Array(nt * 3);
      const n = new Float32Array(nt * 3);
      const u = new Float32Array(nt * 2);
      const c = new Float32Array(nt * 3);
      const os = vrsta === 'sve' ? new Float32Array(nt * 4) : null;
      const idx = nt > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
      let t = 0;
      let k = 0;
      for (const x of d) {
        const { o, m, b, isj } = x;
        const osob = OSOBINE[x.vrsta];
        const pon = PONAVLJANJE[x.vrsta];
        const br = o.p.length / 3;
        if ((radi += br) > KOMAD) {
          radi = 0;
          yield;
        }
        nm.getNormalMatrix(m);
        let y0 = Infinity;
        let y1 = -Infinity;
        for (let q = 0; q < br; q++) {
          v.set(o.p[q * 3]!, o.p[q * 3 + 1]!, o.p[q * 3 + 2]!).applyMatrix4(m).toArray(p, (t + q) * 3);
          y0 = Math.min(y0, v.y);
          y1 = Math.max(y1, v.y);
        }
        const obrnut = m.determinant() < 0;
        for (let q = 0; q < br; q++) {
          v.set(o.n[q * 3]!, o.n[q * 3 + 1]!, o.n[q * 3 + 2]!).applyMatrix3(nm).normalize();
          v.toArray(n, (t + q) * 3);
          const vis = y1 - y0 > 1e-4 ? (p[(t + q) * 3 + 1]! - y0) / (y1 - y0) : 1;
          const s = (1 - x.tama * Math.max(0, 1 - vis) ** 1.6) * (v.y < -0.5 ? 0.72 : 1);
          c[(t + q) * 3] = b.r * s;
          c[(t + q) * 3 + 1] = b.g * s;
          c[(t + q) * 3 + 2] = b.b * s;
          if (os && osob) os.set(osob, (t + q) * 4);
          const uu = o.u[q * 2]!;
          const vv = o.u[q * 2 + 1]!;
          if (isj) {
            u[(t + q) * 2] = isj.u0 + (isj.u1 - isj.u0) * uu;
            u[(t + q) * 2 + 1] = isj.v0 + (isj.v1 - isj.v0) * vv;
          } else if (pon) {
            u[(t + q) * 2] = ((uu * x.sara) / 9 + x.du) * pon;
            u[(t + q) * 2 + 1] = (vv * x.sara) / 6 + x.dv;
          } else {
            u[(t + q) * 2] = uu;
            u[(t + q) * 2 + 1] = vv;
          }
        }
        for (let q = 0; q < o.i.length; q += 3) {
          idx[k + q] = o.i[q]! + t;
          idx[k + q + 1] = o.i[q + (obrnut ? 2 : 1)]! + t;
          idx[k + q + 2] = o.i[q + (obrnut ? 1 : 2)]! + t;
        }
        if (x.sjena && sjenka) {
          const so = x.sjena;
          const pp = new Float32Array(so.p.length);
          for (let q = 0; q < so.p.length; q += 3) v.set(so.p[q]!, so.p[q + 1]!, so.p[q + 2]!).applyMatrix4(m).toArray(pp, q);
          sp.push(pp);
          si.push({ i: so.i, od: st });
          st += so.p.length / 3;
          sn += so.i.length;
        }
        dio.forEach((q, w) => {
          if (!vidi!.get(x)![w]) return;
          if (!q.koliko) q.od = k;
          q.koliko = k + o.i.length - q.od;
        });
        t += br;
        k += o.i.length;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      if (os) g.setAttribute('osob', new THREE.BufferAttribute(os, 4));
      g.setIndex(new THREE.BufferAttribute(idx, 1));
      if (vidi) g.userData.pogledi = dio;
      yield;
      g.computeBoundingSphere();
      const o = new THREE.Mesh(g, this.mat.uzmi(vrsta, this.atlas));
      o.name = vrsta;
      o.receiveShadow = vrsta !== 'staklo' && vrsta !== 'sjena' && vrsta !== 'sjaji';
      if (vrsta === 'sjena') o.renderOrder = 1;
      if (vrsta === 'staklo') o.renderOrder = 4;
      if (vrsta === 'sjaji') o.renderOrder = 6;
      grupa.add(o);
    }
    this.dijelovi.clear();
    yield;
    if (st) {
      const p = new Float32Array(st * 3);
      const i = st > 65535 ? new Uint32Array(sn) : new Uint16Array(sn);
      let a = 0;
      let b = 0;
      for (const x of sp) {
        p.set(x, a);
        a += x.length;
      }
      for (const x of si) for (let q = 0; q < x.i.length; q++) i[b++] = x.i[q]! + x.od;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      g.setIndex(new THREE.BufferAttribute(i, 1));
      g.computeBoundingSphere();
      const o = new THREE.Mesh(g, this.mat.sjenka);
      o.name = 'sjenka';
      o.layers.set(SLOJ_SJENE);
      o.castShadow = true;
      grupa.add(o);
    }
    return grupa;
  }
}

/** Zaboravi zapamćene kutije (pri izlasku iz igre). */
export const zaboraviOblike = () => kvadri.clear();
