import * as THREE from 'three';
import type { Lik, LikId } from '../../ugovor';
import { Slucaj, type Alat, type Crtac } from '../alat';
import { Glava, type OpisGlave } from './glava';
import { Modelar, type Gradja, type ImeMat } from './modelar';
import { dokraja, radi, type Posao } from './posao';
import { Trup, type OpisTrupa } from './odjeca';
import { Zivot, type OpisZivota, type Poza } from './zivot';

/** Sve što opis lika dobije da bi se obukao. */
export interface Krojac {
  m: Modelar;
  g: Glava;
  t: Trup;
  koza: string;
  mk: ImeMat;
}

export interface OpisUzorka {
  w: number;
  h: number;
  crtaj: Crtac;
  /** Pletivo umjesto tkanja. */
  pletivo?: boolean;
  sjajno?: boolean;
}

export interface OpisLika {
  glava: OpisGlave;
  trup: OpisTrupa;
  zivot?: Partial<Omit<OpisZivota, 'rameX' | 'oko' | 'obrva' | 'sjeme'>>;
  uzorak?: OpisUzorka;
  uzorak2?: OpisUzorka;
  obuci(k: Krojac): void;
  /** Početne poze (lijeva, desna). */
  poze: readonly [Poza, Poza];
  /** Vraća funkciju koja svaki kadar bira poze i pomake. */
  posao(z: Zivot): (dt: number) => void;
  signal?(z: Zivot, s: Parameters<Lik['signal']>[0]): void;
  /** Umjesto čovjeka samo predmet koji se njiše (Adnanov sako): bez glave, ruku i izraza. */
  njihanje?(kosti: readonly THREE.Bone[], t: number, jacina: number): void;
}

const pletivo: Crtac = (g, w, h) => {
  g.fillStyle = '#3a3a3a';
  g.fillRect(0, 0, w, h);
  const n = 8;
  const a = w / n;
  for (let j = -1; j <= n; j++)
    for (let i = 0; i < n; i++)
      for (const s of [-1, 1]) {
        g.save();
        g.translate((i + 0.5 + s * 0.23) * a, (j + 0.5) * (h / n));
        g.rotate(s * -0.5);
        const l = g.createRadialGradient(0, 0, 0, 0, 0, a * 0.62);
        l.addColorStop(0, '#ffffff');
        l.addColorStop(0.6, '#a8a8a8');
        l.addColorStop(1, '#3a3a3a');
        g.fillStyle = l;
        g.beginPath();
        g.ellipse(0, 0, a * 0.23, a * 0.62, 0, 0, 7);
        g.fill();
        g.restore();
      }
};

const vlasi: Crtac = (g, w, h, r) => {
  g.fillStyle = '#808080';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const x = r.n() * w;
    g.strokeStyle = r.n() > 0.5 ? `rgba(255,255,255,${r.od(0.08, 0.35)})` : `rgba(0,0,0,${r.od(0.08, 0.4)})`;
    g.lineWidth = r.od(0.6, 2.6);
    for (const dx of [-w, 0, w]) {
      g.beginPath();
      g.moveTo(x + dx, -4);
      g.bezierCurveTo(x + dx + r.od(-3, 3), h * 0.3, x + dx + r.od(-3, 3), h * 0.7, x + dx, h + 4);
      g.stroke();
    }
  }
};

/** Koža nije zajednička: svaki lik u kadru može pocrvenjeti. Zauzete se vraćaju u `unisti`. */
const zauzete = new WeakMap<THREE.Material, true>();
const BIJELA = new THREE.Color(1, 1, 1);
const CRVENA = new THREE.Color(1, 0.56, 0.47);

function slobodnaKoza(alat: Alat, id: LikId, o: OpisLika, g: Glava): THREE.MeshStandardMaterial {
  for (let i = 0; ; i++) {
    const m = materijal(alat, id, 'koza', o, g, i) as THREE.MeshStandardMaterial;
    if (zauzete.has(m)) continue;
    zauzete.set(m, true);
    m.color.copy(BIJELA);
    return m;
  }
}

function materijal(alat: Alat, id: LikId, ime: ImeMat, o: OpisLika, g: Glava, redni = 0): THREE.Material {
  const S = THREE.MeshStandardMaterial;
  const P = THREE.MeshPhysicalMaterial;
  const fino = alat.kvalitet > 0;
  const tkanje = () => alat.tekstura('lik-tkanje', 128, 128, (c, w, h) => {
    c.fillStyle = '#777';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i += 8)
      for (let j = 0; j < h; j += 8) {
        c.fillStyle = (i + j) % 16 ? '#b4b4b4' : '#4a4a4a';
        c.fillRect(i, j, 6.5, 6.5);
      }
  }, { rx: 13, ry: 13, boja: false });
  /**
   * Shader zavisi od toga šta materijal ima, a ne od brojeva u njemu. Zato svi imaju i sliku i neravninu
   * (prazne gdje ne trebaju), pa cijela odjeća, kosa i metal dijele jedan program, a lak i koža drugi.
   */
  const prazna = (boja: string, podaci: boolean) => alat.tekstura(`lik-prazna${boja}`, 4, 4, (c, w, h) => {
    c.fillStyle = boja;
    c.fillRect(0, 0, w, h);
  }, { boja: !podaci });
  const bijela = () => prazna('#ffffff', false);
  const ravno = () => prazna('#808080', true);
  const pleteno = () => alat.tekstura('lik-pletivo', 128, 128, pletivo, { rx: 3, ry: 3, boja: false });
  const mat = (kljuc: string, p: THREE.MeshStandardMaterialParameters) =>
    alat.materijal(kljuc, () => new S({ vertexColors: true, map: bijela(), bumpMap: ravno(), bumpScale: 0, ...p }));
  const lak = (kljuc: string, p: THREE.MeshPhysicalMaterialParameters) =>
    alat.materijal(kljuc, () => new P({ vertexColors: true, bumpMap: ravno(), bumpScale: 0, ...p }));
  switch (ime) {
    case 'koza': {
      const map = () => alat.tekstura(`lik-koza-${id}`, KOZA, KOZA, (c, w, h, r) => {
        // Slika nacrtana unaprijed se samo prenese.
        const gotova = slike.get(id);
        if (gotova) c.drawImage(gotova, 0, 0, w, h);
        else dokraja(g.slikaj(c, w, h, r));
        slike.delete(id);
      });
      return fino
        ? alat.materijal(`lik-koza-${id}-${redni}`, () => new P({
          vertexColors: true, map: map(), roughness: 0.56, sheen: 0.4, sheenColor: new THREE.Color('#e8a088'), sheenRoughness: 0.5, envMapIntensity: 0.9,
        }))
        : mat(`lik-koza-${id}-${redni}`, { map: map(), roughness: 0.6 });
    }
    case 'tkanina': return mat('lik-tkanina', { roughness: 0.88, bumpMap: tkanje(), bumpScale: 0.9 });
    case 'pletivo': return mat('lik-pletivo', { roughness: 0.95, bumpMap: pleteno(), bumpScale: 5 });
    case 'kosa': return mat('lik-kosa', { roughness: 0.58, bumpMap: alat.tekstura('lik-kosa', 256, 64, vlasi, { boja: false }), bumpScale: 2.4 });
    case 'metal': return mat('lik-metal', { roughness: 0.24, metalness: 1, envMapIntensity: 1.3 });
    case 'papir': return mat('lik-papir', { roughness: 0.9 });
    case 'leder': return lak('lik-leder', { roughness: 0.42, bumpMap: alat.zrno, bumpScale: 0.8, clearcoat: 0.35, clearcoatRoughness: 0.4 });
    case 'sjaj': return lak('lik-sjaj', { roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 });
    case 'staklo': return alat.materijal('lik-staklo', () => new P({
      vertexColors: true, roughness: 0.04, transparent: true, opacity: 0.16, envMapIntensity: 2.6, depthWrite: false,
    }));
    case 'uzorak':
    case 'uzorak2': {
      const u = (ime === 'uzorak' ? o.uzorak : o.uzorak2)!;
      return mat(`lik-${ime}-${id}`, {
        map: alat.tekstura(`lik-${ime}-${id}`, u.w, u.h, u.crtaj), roughness: u.sjajno ? 0.45 : 0.88,
        bumpMap: u.pletivo ? pleteno() : tkanje(), bumpScale: u.pletivo ? 5 : 0.7,
      });
    }
  }
}

/** Puna i lagana mreža jednog materijala; lagane nema za staklo i ono što se u njoj spojilo s drugim. */
interface Mreza {
  mat: ImeMat;
  puna: THREE.BufferGeometry | null;
  laka: THREE.BufferGeometry | null;
}

interface Skrojen {
  mreze: Mreza[];
  g: Glava;
  t: Trup;
  /** Koliko živih likova koristi mreže; kad padne na nulu, brišu se s grafičke kartice. */
  korisnika: number;
}

/** Izračunata građa po liku: stranke se stalno smjenjuju, pa se oblik računa samo prvi put. */
const gradja = new Map<LikId, Skrojen>();

function geometrija(d: Gradja): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const at = (ime: string, a: THREE.TypedArray, n: number) => geo.setAttribute(ime, new THREE.BufferAttribute(a, n));
  at('position', d.p, 3);
  at('normal', d.n, 3);
  at('color', d.c, 3);
  at('uv', d.uv, 2);
  at('skinIndex', d.k, 4);
  at('skinWeight', d.t, 4);
  geo.setIndex(new THREE.BufferAttribute(d.i, 1));
  geo.boundingSphere = sfera;
  return geo;
}

const KOZA = 512;
/** Slike kože nacrtane u `pripremi`, dok ih ne preuzme prvi materijal. */
const slike = new Map<LikId, HTMLCanvasElement>();

/**
 * Izračuna obje mreže lika.
 * @param iza lik je uvijek uz pult (radnik), pa lagani model nema donji dio tijela.
 */
export const skroji = (o: OpisLika, iza: boolean): Skrojen => dokraja(kroji(o, iza));

export function* kroji(o: OpisLika, iza: boolean): Posao<Skrojen> {
  const m = new Modelar(iza ? ISPOD_PULTA : undefined);
  const g = new Glava(o.glava);
  const t = new Trup(o.trup);
  if (!o.njihanje) g.napravi(m, 'koza');
  yield;
  o.obuci({ m, g, t, koza: o.glava.koza, mk: 'koza' });
  yield;
  yield* m.radi();
  const mreze: Mreza[] = [];
  for (const d of m.zavrsi()) {
    mreze.push({ mat: d.mat, puna: geometrija(d), laka: null });
    yield;
  }
  for (const d of m.zavrsi(true)) {
    yield;
    const laka = geometrija(d);
    const x = mreze.find((y) => y.mat === d.mat);
    if (x) x.laka = laka;
    else mreze.push({ mat: d.mat, puna: null, laka });
  }
  return { mreze, g, t, korisnika: 0 };
}

const sfera = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0.4), 6.6);
const kutija = new THREE.Box3(new THREE.Vector3(-2.1, -5, -1.4), new THREE.Vector3(2.1, 6.1, 1.8));
const zraka = new THREE.Ray();
const nazad = new THREE.Matrix4();
const tacka = new THREE.Vector3();
/** Radnik sjedi uz pult, pa mu se s kamere ne vidi ništa ispod ove visine. */
const ISPOD_PULTA = -1.5;

/** Započeti likovi i oni koji su za taj alat (scenu) već spremni. */
interface Spremno {
  upola: Map<LikId, Posao<Skrojen>>;
  gotovi: Set<LikId>;
}
const poAlatu = new WeakMap<Alat, Spremno>();
function spremno(alat: Alat): Spremno {
  let s = poAlatu.get(alat);
  if (!s) poAlatu.set(alat, (s = { upola: new Map(), gotovi: new Set() }));
  return s;
}

/** Kroj, slika kože i materijali: sve što traje. */
function* pripremi(id: LikId, o: OpisLika, alat: Alat, iza: boolean): Posao<Skrojen> {
  const kroj = gradja.get(id) ?? (yield* kroji(o, iza));
  gradja.set(id, kroj);
  if (!o.njihanje) {
    const c = document.createElement('canvas');
    c.width = c.height = KOZA;
    yield;
    // Isti niz slučajnih brojeva kao u `platno`, pa je slika ista i kad se crta odjednom.
    yield* kroj.g.slikaj(c.getContext('2d', { willReadFrequently: true })!, KOZA, KOZA, new Slucaj(7));
    slike.set(id, c);
  }
  for (const d of kroj.mreze) {
    yield;
    materijal(alat, id, d.mat, o, kroj.g);
  }
  spremno(alat).gotovi.add(id);
  return kroj;
}

/** Radi na liku najviše oko `ms` milisekundi. Vraća true kad je sve spremno. */
export function pripremaj(id: LikId, o: OpisLika, alat: Alat, iza: boolean, ms: number): boolean {
  const s = spremno(alat);
  if (s.gotovi.has(id)) return true;
  let p = s.upola.get(id);
  if (!p) s.upola.set(id, (p = pripremi(id, o, alat, iza)));
  if (!radi(p, ms)) return false;
  s.upola.delete(id);
  return true;
}

export function sastavi(id: LikId, o: OpisLika, alat: Alat, sjeme: number, iza = false): Lik {
  const { upola, gotovi } = spremno(alat);
  // Ono što je već započeto se dovrši; ostatak se napravi odmah.
  const kroj = (gotovi.has(id) && gradja.get(id)) || dokraja(upola.get(id) ?? pripremi(id, o, alat, iza));
  upola.delete(id);
  kroj.korisnika++;
  const { g, t } = kroj;
  const grupa = new THREE.Group();
  grupa.name = id;
  const z = new Zivot(grupa, {
    spusti: 0, kapci: 0.42, obrveNagib: 0, glavaNaprijed: 0, osmijeh: 0, zubi: 0, ...o.zivot,
    rameX: t.rameX, oko: g.oko, obrva: { y: g.obrvaY(), z: g.obrvaZ() }, sjeme,
  }, o.poze);
  const mreze: THREE.SkinnedMesh[] = [];
  const jedinica = new THREE.Matrix4();
  let koza: THREE.MeshStandardMaterial | null = null;
  for (const d of kroj.mreze) {
    if (d.mat === 'koza') koza = slobodnaKoza(alat, id, o, g);
    const s = new THREE.SkinnedMesh(d.puna ?? d.laka!, d.mat === 'koza' ? koza! : materijal(alat, id, d.mat, o, g));
    s.visible = !!d.puna;
    s.name = d.mat;
    s.bind(z.skelet, jedinica);
    s.boundingSphere = sfera;
    s.boundingBox = kutija;
    const sjena = d.mat !== 'staklo';
    s.castShadow = sjena;
    s.receiveShadow = sjena;
    if (!sjena) s.renderOrder = 3;
    // Dodir: dovoljna je kutija oko tijela, a ne 9.000 trouglova s kostima.
    s.raycast = mreze.length
      ? () => {}
      : (rc, pogoci) => {
        nazad.copy(grupa.matrixWorld).invert();
        zraka.copy(rc.ray).applyMatrix4(nazad);
        if (!zraka.intersectBox(kutija, tacka)) return;
        const p = tacka.clone().applyMatrix4(grupa.matrixWorld);
        const distance = rc.ray.origin.distanceTo(p);
        if (distance >= rc.near && distance <= rc.far) pogoci.push({ distance, point: p, object: s });
      };
    grupa.add(s);
    mreze.push(s);
  }
  z.posao = o.posao(z);
  let sat = sjeme;
  let trzaj = 0;
  let blizuJe = true;
  let unisten = false;
  o.njihanje?.(z.kosti, 0, 0);
  return {
    id, grupa,
    zivi: o.njihanje
      ? (dt) => {
        sat += dt;
        trzaj = Math.max(0, trzaj - dt * 0.5);
        o.njihanje!(z.kosti, sat, 0.012 + trzaj * 0.06);
      }
      : (dt) => {
        z.zivi(dt);
        koza?.color.lerpColors(BIJELA, CRVENA, z.ljut * (1 - z.spava) * (0.85 + 0.15 * Math.sin(z.t * 4)));
      },
    signal(s) {
      if (s.tip === 'pecat') trzaj = Math.max(trzaj, 0.3);
      else if (s.tip === 'celnik') trzaj = 1;
      z.signal(s);
      o.signal?.(z, s);
    },
    gledaj(p) {
      z.imaCilj = !!p;
      if (p) z.cilj.copy(p);
    },
    raspolozenje(v) { z.volja = v; },
    hoda(da) { z.hoda(da); },
    radi(tempo) {
      if (z.tempo < 0.02 && tempo >= 0.02) z.probudi();
      z.tempo = tempo;
    },
    detalj(blizu) {
      if (blizu === blizuJe) return;
      blizuJe = blizu;
      // Kosti i materijali ostaju isti; mijenja se samo mreža na njima.
      for (let i = 0; i < mreze.length; i++) {
        const d = kroj.mreze[i]!;
        const geo = blizu ? d.puna : d.laka;
        mreze[i]!.visible = !!geo;
        if (geo) mreze[i]!.geometry = geo;
      }
    },
    unisti() {
      if (unisten) return;
      unisten = true;
      if (--kroj.korisnika === 0)
        for (const d of kroj.mreze) {
          d.puna?.dispose();
          d.laka?.dispose();
        }
      if (koza) zauzete.delete(koza);
      z.unisti();
      grupa.removeFromParent();
    },
  };
}

