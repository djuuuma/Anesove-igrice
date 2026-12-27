import type * as THREE from 'three';
import { Slucaj, type Alat } from '../alat';
import type { Posao } from '../likovi/posao';

/** Slike terena po mjestima; crtaju se u koracima, da prozor ne zaustavi igru. */
export type Slikar = (g: CanvasRenderingContext2D, w: number, h: number, r: Slucaj) => Posao<void>;

/** Ključ, veličina i slikar, za `naslikaj`. */
export type OpisSlike = readonly [string, number, number, Slikar];

const nacrtane = new WeakMap<Alat, Set<string>>();

/** Isto što i `alat.tekstura`, samo u koracima. */
export function* naslikaj(alat: Alat, kljuc: string, w: number, h: number, slikar: Slikar): Posao<THREE.Texture> {
  let s = nacrtane.get(alat);
  if (!s) nacrtane.set(alat, (s = new Set()));
  let c: HTMLCanvasElement | null = null;
  if (!s.has(kljuc)) {
    c = document.createElement('canvas');
    const k = alat.kvalitet === 0 ? 0.5 : 1;
    c.width = Math.round(w * k);
    c.height = Math.round(h * k);
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.scale(k, k);
    // Preglednik crtanje odlaže i uradi ga odjednom na kraju; čitanje jedne tačke ga natjera da ga uradi odmah.
    for (const _ of slikar(g, w, h, new Slucaj(7))) {
      g.getImageData(0, 0, 1, 1);
      yield;
    }
    s.add(kljuc);
    yield;
  }
  return alat.tekstura(kljuc, w, h, (g) => c && g.drawImage(c, 0, 0, w, h));
}

/** Smrekova šuma na snijegu, sa čistinama: ponavlja se vodoravno. */
export function* suma(g: CanvasRenderingContext2D, w: number, h: number, r: Slucaj): Posao<void> {
  g.fillStyle = '#edf3f8';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) {
    const x = r.n() * w, y = r.n() * h, R = r.od(30, 110);
    const s = g.createRadialGradient(x, y, 2, x, y, R);
    s.addColorStop(0, 'rgba(150,176,205,.32)');
    s.addColorStop(1, 'rgba(150,176,205,0)');
    g.fillStyle = s;
    g.fillRect(x - R, y - R, R * 2, R * 2);
    if (i % 12 === 11) yield;
  }
  const drvo = (x: number, y: number, v: number) => {
    const t = r.n();
    // Sjena na snijegu.
    g.fillStyle = 'rgba(70,96,130,.30)';
    g.beginPath();
    g.ellipse(x + v * 0.22, y, v * 0.34, v * 0.09, 0.15, 0, 7);
    g.fill();
    const boja = t < 0.33 ? '#1f3b33' : t < 0.66 ? '#29493e' : '#33564a';
    for (let k = 0; k < 4; k++) {
      const y0 = y - v * (0.08 + k * 0.22), y1 = y0 - v * 0.38, sir = v * (0.27 - k * 0.058);
      g.fillStyle = boja;
      g.beginPath();
      g.moveTo(x, y1);
      g.lineTo(x + sir, y0);
      g.lineTo(x + sir * 0.45, y0 - v * 0.03);
      g.lineTo(x, y0 + v * 0.02);
      g.lineTo(x - sir * 0.45, y0 - v * 0.03);
      g.lineTo(x - sir, y0);
      g.fill();
      g.fillStyle = 'rgba(240,247,252,.86)';
      g.beginPath();
      g.moveTo(x, y1);
      g.lineTo(x - sir * 0.9, y0 - v * 0.02);
      g.lineTo(x - sir * 0.35, y0 - v * 0.1);
      g.lineTo(x + sir * 0.12, y1 + v * 0.17);
      g.fill();
    }
  };
  const cistina = (x: number, y: number) => Math.sin((x / w) * Math.PI * 4 + Math.sin(y * 0.013) * 1.6) + Math.sin((x / w) * Math.PI * 10 + y * 0.024) * 0.6;
  for (let red = 0; red < 40; red++) {
    const y = 14 + (red / 39) * (h - 10);
    const v = 26 + (red / 39) * 26;
    for (let x = r.n() * 12; x < w; x += v * r.od(0.26, 0.5)) {
      if (cistina(x, y) > 0.72 && r.n() > 0.1) continue;
      const yy = y + r.od(-5, 5), vv = v * r.od(0.75, 1.25);
      drvo(x, yy, vv);
      if (x < 40) drvo(x + w, yy, vv);
      if (x > w - 40) drvo(x - w, yy, vv);
    }
    if (red % 2) yield;
  }
}

export interface OpisKrosnji {
  tlo: string;
  mrlje: readonly string[];
  /** Krošnje: [tamna, svijetla]. */
  krosnje: readonly (readonly [string, string])[];
  /** Veličina krošnje i koliko ih je (0–1). */
  vel: number;
  gusto: number;
  /** Koliko je crnogorice među njima. */
  smreka?: number;
  /** Kamen koji viri: boja i koliko. */
  kamen?: readonly [string, number];
}

/** Šuma ili makija odozgo: krošnje sa sjenom i svjetlom slijeva, ponavlja se vodoravno. */
export const krosnje = (o: OpisKrosnji): Slikar => function* (g, w, h, r) {
  g.fillStyle = o.tlo;
  g.fillRect(0, 0, w, h);
  const svuda = (x: number, R: number, f: (x: number) => void) => {
    f(x);
    if (x < R) f(x + w);
    if (x > w - R) f(x - w);
  };
  for (let i = 0; i < 90; i++) {
    const y = r.n() * h, R = r.od(20, 90), b = r.iz(o.mrlje);
    svuda(r.n() * w, R, (x) => {
      const s = g.createRadialGradient(x, y, 2, x, y, R);
      s.addColorStop(0, b);
      s.addColorStop(1, `${b}00`);
      g.globalAlpha = 0.5;
      g.fillStyle = s;
      g.fillRect(x - R, y - R, R * 2, R * 2);
    });
    if (i % 15 === 14) yield;
  }
  g.globalAlpha = 1;
  yield;
  if (o.kamen) {
    const [boja, kom] = o.kamen;
    for (let i = 0; i < 620 * kom; i++) {
      const y = r.n() * h, a = r.od(3, 16), b = r.od(1.5, 5), n = r.od(-0.3, 0.3);
      svuda(r.n() * w, 20, (x) => {
        g.fillStyle = 'rgba(60,60,50,.35)';
        g.beginPath();
        g.ellipse(x + 1.5, y + b * 0.7, a, b, n, 0, 7);
        g.fill();
        g.fillStyle = boja;
        g.beginPath();
        g.ellipse(x, y, a, b, n, 0, 7);
        g.fill();
      });
      if (i % 60 === 59) yield;
    }
  }
  const redova = Math.round((h / o.vel) * 1.9);
  const cistina = (x: number, y: number) => 0.5 + 0.28 * Math.sin((x / w) * Math.PI * 4 + Math.sin(y * 0.013) * 1.6) + 0.22 * Math.sin((x / w) * Math.PI * 10 + y * 0.03);
  for (let red = 0; red < redova; red++) {
    const y = (red / (redova - 1)) * h;
    for (let x = r.n() * o.vel; x < w; x += o.vel * r.od(0.45, 0.85)) {
      if (cistina(x, y) > o.gusto + 0.25 * r.n()) continue;
      const yy = y + r.od(-0.3, 0.3) * o.vel, v = o.vel * r.od(0.35, 0.68);
      const [t, s] = r.iz(o.krosnje);
      const crno = r.n() < (o.smreka ?? 0);
      svuda(x, o.vel, (q) => {
        g.fillStyle = 'rgba(20,34,24,.34)';
        g.beginPath();
        g.ellipse(q + v * 0.35, yy + v * 0.45, v * 0.95, v * 0.5, 0, 0, 7);
        g.fill();
        if (crno) {
          g.fillStyle = '#24452f';
          g.beginPath();
          g.moveTo(q, yy - v * 1.7);
          g.lineTo(q + v * 0.62, yy + v * 0.5);
          g.lineTo(q - v * 0.62, yy + v * 0.5);
          g.fill();
          g.fillStyle = 'rgba(150,190,130,.25)';
          g.beginPath();
          g.moveTo(q, yy - v * 1.7);
          g.lineTo(q - v * 0.62, yy + v * 0.5);
          g.lineTo(q - v * 0.1, yy + v * 0.4);
          g.fill();
          return;
        }
        g.fillStyle = t;
        g.beginPath();
        g.arc(q, yy, v, 0, 7);
        g.fill();
        g.fillStyle = s;
        g.beginPath();
        g.arc(q - v * 0.24, yy - v * 0.3, v * 0.62, 0, 7);
        g.fill();
      });
    }
    if (red % 3 === 2) yield;
  }
};
