import * as THREE from 'three';
import { Rng } from '../../../../lib/rng';

/** Crta na platno; `r` je uvijek isti niz slučajnih brojeva, pa je slika svaki put ista. */
export type Crtac = (g: CanvasRenderingContext2D, w: number, h: number, r: Slucaj) => void;

export class Slucaj {
  private rng: Rng;
  constructor(sjeme: number) {
    this.rng = new Rng(sjeme);
  }
  /** [0, 1) */
  n(): number {
    return this.rng.next();
  }
  od(a: number, b: number): number {
    return a + this.rng.next() * (b - a);
  }
  iz<T>(niz: readonly T[]): T {
    return niz[Math.floor(this.rng.next() * niz.length)]!;
  }
}

export function platno(w: number, h: number, crtaj: Crtac, sjeme = 7): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  crtaj(c.getContext('2d')!, w, h, new Slucaj(sjeme));
  return c;
}

export interface OpisTeksture {
  /** Ponavljanje. */
  rx?: number;
  ry?: number;
  /** false = podaci (hrapavost, bump), a ne boja. */
  boja?: boolean;
}

export function teksturaOd(c: HTMLCanvasElement, o: OpisTeksture = {}): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  if (o.boja !== false) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(o.rx ?? 1, o.ry ?? 1);
  t.anisotropy = 8;
  return t;
}

/** Godovi u daskama: `a` svijetla, `b` tamna boja, `gustina` linija, `dasaka` po visini. */
export const drvo = (a: string, b: string, gustina: number, dasaka: number): Crtac => (g, w, h, r) => {
  const d = h / dasaka;
  const ca = new THREE.Color(a);
  const cb = new THREE.Color(b);
  for (let i = 0; i < dasaka; i++) {
    g.save();
    g.beginPath();
    g.rect(0, i * d, w, d);
    g.clip();
    g.fillStyle = `#${ca.clone().lerp(cb, r.od(0, 0.4)).getHexString()}`;
    g.fillRect(0, i * d, w, d);
    const cx = r.od(0.1, 0.9) * w;
    const cy = i * d + r.od(0.2, 0.8) * d;
    for (let k = 0; k < gustina / dasaka; k++) {
      const y = i * d + r.n() * d;
      g.strokeStyle = r.n() > 0.35 ? b : a;
      g.globalAlpha = r.od(0.06, 0.4);
      g.lineWidth = r.od(0.6, 3);
      g.beginPath();
      for (let x = 0; x <= w; x += 32) {
        const cvor = Math.exp(-((x - cx) ** 2) / 14000) * (y > cy ? 1 : -1) * 24 * Math.exp(-Math.abs(y - cy) / 70);
        g.lineTo(x, y + cvor + Math.sin(x * 0.006 + k) * 4);
      }
      g.stroke();
    }
    g.globalAlpha = 0.8;
    g.fillStyle = '#1d0d05';
    if (dasaka > 1) g.fillRect(0, i * d, w, 3);
    g.restore();
  }
};

/** Sivi šum za neravninu (bump). */
export const sum = (sredina: number, jacina: number): Crtac => (g, w, h, r) => {
  const d = g.createImageData(w, h);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = sredina + (r.n() - 0.5) * jacina;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
    d.data[i + 3] = 255;
  }
  g.putImageData(d, 0, 0);
};

/** Tkanje za neravninu odjeće. */
export const tkanje: Crtac = (g, w, h) => {
  g.fillStyle = '#777';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < w; i += 4)
    for (let j = 0; j < h; j += 4) {
      g.fillStyle = (i + j) % 8 ? '#aaa' : '#444';
      g.fillRect(i, j, 3, 3);
    }
};

/** Meka okrugla mrlja: za dodirnu sjenu (tamna) i čestice (bijela). */
export const mrlja = (boja: string): Crtac => (g, w, h) => {
  const s = g.createRadialGradient(w / 2, h / 2, w * 0.04, w / 2, h / 2, w * 0.49);
  s.addColorStop(0, `${boja}cc`);
  s.addColorStop(0.55, `${boja}66`);
  s.addColorStop(1, `${boja}00`);
  g.fillStyle = s;
  g.fillRect(0, 0, w, h);
};
