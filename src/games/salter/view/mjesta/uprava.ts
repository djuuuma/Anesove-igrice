import * as THREE from 'three';
import type { Posao } from '../likovi/posao';
import type { Paleta } from './doba';
import type { Gradja } from './gradja';
import type { OpisPjesaka } from './prolaznici';
import type { OpisSlike, Slikar } from './slike';
import type { OpisVozila } from './vozila';

/**
 * Zajednički dijelovi zgrada uprave u dolasku: opis jednog dolaska, natpisi, prozori, hodnik iza vrata,
 * lampe i klupe. Mjere su u metrima, ulaz je u (0, `POD`, 0) i gleda prema +z.
 */
export type T3 = readonly [number, number, number];
export const SNIJEG = '#f1f6fa';
export const SJENA = '#aebfd2';
/** Visina na kojoj je hodnik nacrtan; zgrada s drugim podom ga pomjeri (`hodnik(g, pod)`). */
export const POD = 0.85;

export interface OpisDolaska {
  /** Svjetlo: sat u paleti mjesta i smjer sunca; `boji` ga po potrebi popravi. */
  paleta: Paleta;
  sat: number;
  smjer: T3;
  boji?(p: Record<'uSunce' | 'uNebo' | 'uTlo' | 'uMagla', THREE.IUniform<THREE.Color>>): void;
  prozori: number;
  zvijezde?: number;
  oblacno?: number;
  /** Koliko je izmaglice na početku i na kraju dolaska (1 = koliko piše u gradnji). */
  izmaglica?: readonly [number, number];
  /** Slika terena: ključ, veličina i slikar. */
  slika: OpisSlike;
  natpisi: OpisNatpisa;
  pod: number;
  /** Boja okvira ulaznih vrata; `papir` = list s radnim vremenom na desnom krilu, `z` = ravan vrata. */
  vrata: { boja: string; kvaka?: string; papir?: boolean; z?: number };
  /** Šta se gradi: ono sa slikom terena (brda, krošnje) i sve ostalo. */
  pozadina(g: Gradja): Posao<void>;
  zgrada(g: Gradja): Posao<void>;
  vozilo: OpisVozila;
  /** Zastave: [x, y, z, strana, nagib, dužina štapa]. */
  zastave: readonly (readonly [number, number, number, 1 | -1, number, number])[];
  /** Prolaznici: odakle kreću i koliko metara u sekundi idu. `kopa` čisti snijeg u mjestu. */
  ljudi: readonly { opis: OpisPjesaka; x: number; z: number; vx: number; vz: number; okret?: number; kopa?: boolean }[];
  odsjaj?: readonly (readonly [number, number, number, number])[];
  dim?: readonly (readonly [number, number, number, number])[];
  snijeg?: boolean;
  /** Put kamere i tačke u koje gleda; zadnje dvije su uvijek pred vratima i u hodniku. */
  put: readonly T3[];
  cilj: readonly T3[];
}

/* ───────────── natpisi ───────────── */

export const V = 1024;
export type R4 = readonly [number, number, number, number];
/** Pikseli atlasa (gore lijevo) u uv. */
const uv = (x: number, y: number, w: number, h: number): R4 => [x / V, 1 - (y + h) / V, (x + w) / V, 1 - y / V];
export const TABLA = uv(0, 0, 384, 480);
export const STUB = uv(384, 0, 256, 640);
export const PRAVAC = uv(640, 0, 384, 96);
export const SAT = uv(645, 101, 246, 246);
export const PODRUM = uv(640, 352, 384, 160);
export const BOK = uv(640, 512, 384, 80);
export const LIST = uv(384, 640, 256, 340);
export const ZASTAVA = uv(0, 500, 384, 192);
export const OGLASI = uv(640, 640, 384, 256);
export const MJESTO = uv(0, 720, 384, 142);
/** Slobodan prostor za natpis koji ima samo jedna zgrada (npr. „OPĆINA NEUM“ na nadstrešnici). */
export const SVOJ = uv(0, 880, 384, 96);

export interface OpisNatpisa {
  /** Službena tabla: mali redovi gore i veliki ispod grba. */
  tabla: { redovi: readonly string[]; veliki: readonly (readonly [string, number])[] };
  /** Stub ispred zgrade: dva reda ispod grba. */
  stub?: readonly [string, string];
  pravac: string;
  bok?: string;
  /** Tabla naselja: jedan ili dva reda. */
  mjesto: readonly string[];
  sat?: readonly [number, number];
  /** Boja zida oko sata. */
  zid?: string;
  svoj?: (g: CanvasRenderingContext2D) => void;
}

export const tekst = (g: CanvasRenderingContext2D, t: string, x: number, y: number, vel: number, boja: string, o: { deb?: string; font?: string; sir?: number } = {}) => {
  g.font = `${o.deb ?? '700'} ${vel}px ${o.font ?? 'Georgia, serif'}`;
  g.fillStyle = boja;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(t, x, y, o.sir);
};
const ARIAL = { font: 'Arial, sans-serif' };

export const natpisi = (o: OpisNatpisa): Slikar => function* (g, w, h, r) {
  g.fillStyle = '#8f9296';
  g.fillRect(0, 0, w, h);
  // Službena tabla uz ulaz.
  g.fillStyle = '#f3f1ea';
  g.fillRect(0, 0, 384, 480);
  g.strokeStyle = '#27406f';
  g.lineWidth = 8;
  g.strokeRect(12, 12, 360, 456);
  o.tabla.redovi.forEach((t, i) => tekst(g, t, 192, 50 + i * 32, 21, '#1f2a3c', { sir: 330 }));
  o.tabla.veliki.forEach(([t, v], i) => tekst(g, t, 192, 378 + i * 52, v, '#1f2a3c', { sir: 330 }));
  if (o.stub) {
    g.fillStyle = '#2f4a78';
    g.fillRect(384, 0, 256, 640);
    g.fillStyle = '#27406a';
    g.fillRect(384, 0, 256, 26);
    tekst(g, o.stub[0], 512, 360, 48, '#f6f4ec', ARIAL);
    tekst(g, o.stub[1], 512, 416, 58, '#f6f4ec', ARIAL);
    tekst(g, 'ŠALTER SALA', 512, 500, 28, '#dfe7f2', ARIAL);
    tekst(g, '←  →  ↓', 512, 556, 46, '#f2d63c', ARIAL);
  }
  // Pravac na vozilu.
  g.fillStyle = '#120d08';
  g.fillRect(640, 0, 384, 96);
  tekst(g, o.pravac, 832, 50, 58, '#ffb52e', { font: 'Consolas, monospace', sir: 360 });
  yield;
  if (o.sat) sat(g, o.zid ?? '#d3d2cc', o.sat[0], o.sat[1]);
  // U hodniku.
  g.fillStyle = '#f4ecd6';
  g.fillRect(640, 352, 384, 160);
  tekst(g, 'ŠALTERI 1–8', 832, 400, 46, '#7a1d18', { sir: 350 });
  tekst(g, '↓ podrum ↓', 832, 462, 44, '#2c2a26', { deb: 'italic 700', sir: 350 });
  if (o.bok) {
    g.fillStyle = '#8a2a2a';
    g.fillRect(640, 512, 384, 80);
    tekst(g, o.bok, 832, 553, 42, '#f3e6c6', { deb: 'italic 700' });
  }
  // Papir na vratima.
  g.fillStyle = '#fbf7ea';
  g.fillRect(384, 640, 256, 340);
  tekst(g, 'RADNO VRIJEME', 512, 684, 26, '#1f2a3c', { sir: 230 });
  tekst(g, '8–16', 512, 734, 54, '#1f2a3c');
  tekst(g, 'PAUZA', 512, 800, 26, '#8a1f1a');
  tekst(g, '10–14', 512, 848, 54, '#8a1f1a');
  tekst(g, 'pauza se', 512, 910, 24, '#4b3a8c', { deb: 'italic 400' });
  tekst(g, 'može produžiti', 512, 938, 24, '#4b3a8c', { deb: 'italic 400' });
  yield;
  // Oglasna ploča.
  g.fillStyle = '#4c6a57';
  g.fillRect(640, 640, 384, 256);
  for (let i = 0; i < 9; i++) {
    const x = 662 + (i % 5) * 70, y = 660 + Math.floor(i / 5) * 116;
    g.save();
    g.translate(x + 28, y + 42);
    g.rotate(r.od(-0.12, 0.12));
    g.fillStyle = r.iz(['#fbf7ea', '#f6eccb', '#eef3f6']);
    g.fillRect(-29, -40, 58, 82);
    g.fillStyle = '#7c8290';
    for (let k = 0; k < 7; k++) g.fillRect(-22, -30 + k * 9, r.od(24, 44), 3);
    if (r.n() > 0.4) {
      g.strokeStyle = '#4b3a8c';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(12, 26, 9, 0, 7);
      g.stroke();
    }
    g.fillStyle = '#b3261e';
    g.beginPath();
    g.arc(0, -36, 4, 0, 7);
    g.fill();
    g.restore();
  }
  yield;
  // Tabla naselja.
  g.fillStyle = '#f0c32a';
  g.fillRect(0, 720, 384, 142);
  g.strokeStyle = '#1c1c1c';
  g.lineWidth = 7;
  g.strokeRect(9, 729, 366, 124);
  if (o.mjesto.length > 1) o.mjesto.forEach((t, i) => tekst(g, t, 192, 764 + i * 56, 52, '#1c1c1c', { ...ARIAL, sir: 340 }));
  else tekst(g, o.mjesto[0]!, 192, 794, 84, '#1c1c1c', { ...ARIAL, sir: 340 });
  // Zastava BiH.
  g.save();
  g.translate(0, 500);
  g.beginPath();
  g.rect(0, 0, 384, 192);
  g.clip();
  g.fillStyle = '#002395';
  g.fillRect(0, 0, 384, 192);
  g.fillStyle = '#fecb00';
  g.beginPath();
  g.moveTo(102, 0);
  g.lineTo(294, 0);
  g.lineTo(294, 192);
  g.fill();
  g.fillStyle = '#ffffff';
  for (let i = 0; i < 9; i++) {
    const x = 60 + i * 24, y = -6 + i * 24;
    g.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5, q = k % 2 ? 5.4 : 14;
      g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    g.fill();
  }
  g.restore();
  if (o.svoj) {
    yield;
    o.svoj(g);
  }
};

/** Sat pri vrhu pročelja. */
function sat(g: CanvasRenderingContext2D, zid: string, h: number, min: number) {
  g.fillStyle = zid;
  g.fillRect(640, 96, 256, 256);
  g.fillStyle = '#e9e6dc';
  g.beginPath();
  g.arc(768, 224, 122, 0, 7);
  g.fill();
  g.strokeStyle = '#3c4048';
  g.lineWidth = 9;
  g.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, k = i % 3 ? 100 : 92;
    g.lineWidth = i % 3 ? 5 : 10;
    g.beginPath();
    g.moveTo(768 + Math.sin(a) * k, 224 - Math.cos(a) * k);
    g.lineTo(768 + Math.sin(a) * 112, 224 - Math.cos(a) * 112);
    g.stroke();
  }
  const kaz = (a: number, l: number, d: number) => {
    g.lineWidth = d;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(768, 224);
    g.lineTo(768 + Math.sin(a) * l, 224 - Math.cos(a) * l);
    g.stroke();
  };
  kaz(((h + min / 60) / 12) * Math.PI * 2, 58, 13);
  kaz((min / 60) * Math.PI * 2, 88, 8);
}

/** Grb se učita kao slika i docrta na tablu i stub. */
export function dodajGrb(t: THREE.Texture, url: string, stub: boolean) {
  const slika = new Image();
  slika.onload = () => {
    const c = t.image as HTMLCanvasElement;
    const g = c.getContext('2d');
    if (!g) return;
    const k = c.width / V;
    const om = slika.width / slika.height || 0.74;
    g.setTransform(k, 0, 0, k, 0, 0);
    // Najveći grb koji stane u polje `w` × `h` oko tačke (x, y); trebinjski je širi nego viši.
    const stavi = (x: number, y: number, w: number, h: number) => {
      const v = Math.min(h, w / om);
      g.drawImage(slika, x - (v * om) / 2, y - v / 2, v * om, v);
    };
    stavi(192, 247, 300, 210);
    if (stub) stavi(512, 184, 230, 260);
    t.needsUpdate = true;
  };
  slika.src = url;
}

/* ───────────── dijelovi zgrade ───────────── */

export const obrni = (t: T3[]) => t.reverse();
export const cetvorougao = (x0: number, y0: number, x1: number, y1: number, z: number): [T3, T3, T3, T3] => [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]];

/** Dvokrilni prozor s bijelim okvirom, daskom i, zimi, snijegom na njoj. */
export function prozor(g: Gradja, x: number, y: number, z: number, w: number, h: number, sjaj: number, o: { okvir?: string; daska?: string; snijeg?: boolean } = {}) {
  const okvir = o.okvir ?? '#fbfbf8';
  const X = w / 2, Y = h / 2;
  g.kutija(x, y - Y - 0.1, z, w + 0.3, h + 0.2, 0.06, '#f0f1ee', undefined, { bez: 'zd' });
  g.lice(cetvorougao(x - X - 0.04, y - Y - 0.02, x + X + 0.04, y + Y + 0.04, z + 0.032), '#5b6168');
  g.sjaj = sjaj;
  g.lice(cetvorougao(x - X, y - Y, x + X, y + Y, z + 0.036), ['#3f4f60', '#3f4f60', '#6d8194', '#6d8194']);
  g.sjaj = 0;
  if (sjaj > 0.5) {
    // Zavjese u osvijetljenim prozorima.
    g.sjaj = 0.62;
    g.lice([[x - X, y - Y, z + 0.04], [x - X * 0.72, y - Y, z + 0.04], [x - X * 0.45, y + Y, z + 0.04], [x - X, y + Y, z + 0.04]], '#a5835c');
    g.lice([[x + X * 0.72, y - Y, z + 0.04], [x + X, y - Y, z + 0.04], [x + X, y + Y, z + 0.04], [x + X * 0.45, y + Y, z + 0.04]], '#a5835c');
    g.sjaj = 0;
  }
  const b = 0.075;
  for (const q of [x - X, x, x + X]) g.kutija(q, y - Y, z + 0.05, q === x ? b * 1.5 : b, h, 0.05, okvir, undefined, { bez: 'dzg' });
  for (const q of [y - Y, y + Y * 0.42, y + Y - b]) g.kutija(x, q, z + 0.05, w, b, 0.05, okvir, undefined, { bez: 'dz' });
  g.kutija(x, y - Y - 0.16, z + 0.1, w + 0.34, 0.07, 0.26, o.daska ?? '#d5d6d2', undefined, { bez: 'z' });
  if (o.snijeg) g.kutija(x, y - Y - 0.09, z + 0.11, w + 0.26, 0.1, 0.2, SNIJEG, undefined, { bez: 'dz' });
}

/** Zid od (x0, y0) do (x1, y1) na ravni `z`, s otvorom za ulazna vrata. */
export function zidSUlazom(g: Gradja, x0: number, x1: number, y0: number, y1: number, z: number, boja: string, pod: number) {
  g.lice(cetvorougao(x0, y0, -1.35, y1, z), boja);
  g.lice(cetvorougao(1.35, y0, x1, y1, z), boja);
  g.lice(cetvorougao(-1.35, pod + 2.5, 1.35, y1, z), boja);
}

/** Topao hodnik iza vrata: šahovnica, lampa, klupa, oglasna ploča i natpis za podrum. */
export function hodnik(g: Gradja, pod = POD) {
  const { M, magla } = g;
  // U hodniku nema jutarnje magle.
  g.magla = 0;
  if (pod !== POD) g.M = M.clone().multiply(new THREE.Matrix4().makeTranslation(0, pod - POD, 0));
  const topla = '#d9b27c', tamna = '#8a6238';
  g.sjaj = 3;
  const Z = -5.2;
  g.lice([[-1.35, 0.85, 0], [-1.35, 0.85, Z], [-1.35, 2.0, Z], [-1.35, 2.0, 0]], ['#5d3f22', tamna, tamna, '#5d3f22']);
  g.lice([[1.35, 0.85, Z], [1.35, 0.85, 0], [1.35, 2.0, 0], [1.35, 2.0, Z]], [tamna, '#5d3f22', '#5d3f22', tamna]);
  g.lice([[-1.35, 2.0, 0], [-1.35, 2.0, Z], [-1.35, 3.35, Z], [-1.35, 3.35, 0]], ['#7b8f74', '#b3c6a8', '#9fb596', '#7b8f74']);
  g.lice([[1.35, 2.0, Z], [1.35, 2.0, 0], [1.35, 3.35, 0], [1.35, 3.35, Z]], ['#b3c6a8', '#7b8f74', '#7b8f74', '#9fb596']);
  g.lice([[-1.35, 3.35, Z], [1.35, 3.35, Z], [1.35, 3.35, 0], [-1.35, 3.35, 0]], ['#f0deb4', '#f0deb4', '#b7a27a', '#b7a27a']);
  g.lice(cetvorougao(-1.35, 0.85, 1.35, 3.35, Z), ['#b08a58', '#b08a58', topla, topla]);
  // Pod u šahovnici.
  for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) {
    const x0 = -1.35 + i * 0.675, z1 = -j * 0.743;
    g.lice([[x0, 0.86, z1], [x0 + 0.675, 0.86, z1], [x0 + 0.675, 0.86, z1 - 0.743], [x0, 0.86, z1 - 0.743]], (i + j) % 2 ? '#8d7a5c' : '#5e4a34');
  }
  // Lampa, natpis i klupa u hodniku.
  g.kutija(0, 3.1, -2.2, 0.9, 0.09, 0.3, '#fff1c8', undefined, { bez: 'g' });
  g.slika(cetvorougao(-0.95, 2.12, 0.95, 2.92, Z + 0.03), PODRUM);
  g.kutija(0, 0.86, Z + 0.05, 1.25, 1.15, 0.1, '#2a1c12');
  for (let i = 0; i < 4; i++) g.kutija(0, 0.86, Z + 0.16 + i * 0.02, 1.15 - i * 0.02, 0.06, 0.02, '#8a6a46');
  g.slika([[1.33, 1.75, -1.2], [1.33, 1.75, -3.4], [1.33, 2.95, -3.4], [1.33, 2.95, -1.2]], OGLASI);
  g.kutija(-1.05, 1.28, -2.6, 0.45, 0.08, 1.9, '#6b4526');
  for (const z of [-1.8, -3.4]) g.kutija(-1.05, 0.86, z, 0.4, 0.42, 0.08, '#4a2e18');
  g.sjaj = 0;
  g.M = M;
  g.magla = magla;
}

/** Stepenice od poda do tla ispred ulaza; `z` je gdje počinje prva. */
export function stepenice(g: Gradja, pod: number, z: number, w: number, kom: number, boja: string, vrh: string, dubina = 0.34) {
  for (let i = 0; i < kom; i++) g.kutija(0, 0, z + dubina * (i + 0.5), w, pod * (1 - (i + 1) / (kom + 1)), dubina, i % 2 ? boja : vrh, undefined, { bez: 'dz', vrh });
}

/** Tabla mjesta uz cestu, na dva stupa. */
export function tablaMjesta(g: Gradja, tx: number, tz: number, snijeg = false) {
  for (const e of [-1, 1]) {
    g.kutija(tx + e * 0.7, 0, tz, 0.06, 1.6, 0.06, '#8b9298');
    if (snijeg) mrlja(g, tx + e * 0.7, tz + 0.1, 0.3, 0.2, '#dbe5ee', 0.14);
  }
  g.kutija(tx, 0.98, tz + 0.06, 1.8, 0.7, 0.04, '#30353a');
  g.slika(cetvorougao(tx - 0.88, 1.0, tx + 0.88, 1.66, tz + 0.09), MJESTO);
  if (snijeg) g.kutija(tx, 1.68, tz + 0.05, 1.86, 0.11, 0.15, SNIJEG);
}

/** Službena tabla s grbom na zidu; (x, y) je sredina. */
export function tablaUprave(g: Gradja, x: number, y: number, z: number) {
  g.kutija(x, y - 0.56, z + 0.03, 0.88, 1.12, 0.06, '#59606a', undefined, { bez: 'z' });
  g.slika(cetvorougao(x - 0.415, y - 0.53, x + 0.415, y + 0.53, z + 0.075), TABLA);
}

export function mrlja(g: Gradja, x: number, z: number, a: number, b: number, boja: string, y = 0.02) {
  const t: T3[] = [];
  for (let k = 0; k < 14; k++) t.push([x + Math.cos((k / 14) * 6.2832) * a, y, z - Math.sin((k / 14) * 6.2832) * b]);
  g.lice(t, boja);
}

export function klupa(g: Gradja, x: number, z: number, ry: number, snijeg = false) {
  const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z);
  for (const s of [-1, 1]) g.kutija(s * 0.7, 0, 0, 0.09, 0.45, 0.42, '#30353a', m);
  for (let i = 0; i < 3; i++) g.kutija(0, 0.45, -0.16 + i * 0.16, 1.8, 0.06, 0.13, '#7a5232', m);
  for (let i = 0; i < 2; i++) g.kutija(0, 0.68 + i * 0.2, -0.24, 1.8, 0.14, 0.05, '#7a5232', m);
  if (!snijeg) return;
  g.kutija(0, 0.51, 0, 1.76, 0.17, 0.42, SNIJEG, m);
  g.kutija(0, 1.02, -0.24, 1.8, 0.1, 0.12, SNIJEG, m);
}

export function lampa(g: Gradja, x: number, z: number, snijeg = false) {
  const kapa = snijeg ? SNIJEG : '#3a4046';
  g.obrtno(x, 0, z, [[0.13, 0, '#2a2f34'], [0.08, 0.5, '#2a2f34'], [0.05, 0.6, '#2a2f34'], [0.045, 3.7, '#2a2f34'], [0.2, 3.78, '#2a2f34']], 8, undefined, true);
  g.sjaj = 1;
  g.obrtno(x, 3.78, z, [[0.13, 0, '#e8edf0'], [0.21, 0.44, '#e8edf0']], 6, undefined, true);
  g.sjaj = 0;
  g.obrtno(x, 4.22, z, [[0.3, 0, '#2a2f34'], [0.22, 0.12, kapa], [0, 0.3, kapa]], 8);
  if (snijeg) mrlja(g, x, z, 0.7, 0.45, '#b7c6d8');
}
