import { Color } from 'three';
import type { Niz } from '../sto/list';

/** Slike zidova. Crtaju se u radniku (`sto/slike.radnik.ts`), pa ovdje nema DOM-a ni ostatka three.js-a. */

/** Pet izgleda zidova; koji važi, zavisi od broja otvorenih šaltera. */
export type Stil = 'podrum' | 'ured' | 'arhiva' | 'uprava' | 'palata';

export const stilZa = (otvorenih: number): Stil =>
  otvorenih <= 1 ? 'podrum' : otvorenih <= 3 ? 'ured' : otvorenih <= 5 ? 'arhiva' : otvorenih <= 7 ? 'uprava' : 'palata';

/** Koliko je prostorija napredovala: 0 = zatečeno stanje, 4 = palata. */
export const nivoStila = (s: Stil): number => STILOVI.indexOf(s);
const STILOVI: readonly Stil[] = ['podrum', 'ured', 'arhiva', 'uprava', 'palata'];

export type G = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Crtez = (g: G, w: number, h: number, r: Niz) => void;

/** Slika zida pokriva 20 × 20 (dm): dno je na y = −8, vrh na y = 12. */
export const POLJE = 20;
export const Y0 = -8;
/** Visina na kojoj se završava tamniji donji dio zida. */
export const DONJI_ZID = 0.6;

export const uY = (h: number, y: number) => h - ((y - Y0) / POLJE) * h;

export const mrlje = (g: G, w: number, h: number, r: Niz, n: number, svijetla: string, tamna: string) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = r.n() > 0.5 ? svijetla : tamna;
    g.beginPath();
    g.arc(r.n() * w, r.n() * h, r.od(6, 64), 0, 7);
    g.fill();
  }
};

/** Zastava Bosne i Hercegovine, `L` duga i `V` visoka (omjer 2 : 1), od gornjeg lijevog ugla. */
export const crtajZastavu = (c: G, L: number, V: number) => {
  c.fillStyle = '#002395';
  c.fillRect(0, 0, L, V);
  const x0 = L * 0.266;
  c.fillStyle = '#fecb00';
  c.beginPath();
  c.moveTo(x0, 0);
  c.lineTo(x0 + V, 0);
  c.lineTo(x0 + V, V);
  c.fill();
  c.save();
  c.beginPath();
  c.rect(0, 0, L, V);
  c.clip();
  c.fillStyle = '#ffffff';
  for (let i = 0; i < 9; i++) {
    const t = -0.035 + i * 0.131;
    const cx = x0 - V * 0.115 + t * V;
    const cy = t * V;
    c.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      const q = (k % 2 ? 0.026 : 0.068) * V;
      c.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
    }
    c.fill();
  }
  c.restore();
};

/** Tama uz strop i pod: zid nikad nije ravnomjerno osvijetljen. */
export const uglovi = (g: G, w: number, h: number, j = 0.4) => {
  const l = g.createLinearGradient(0, 0, 0, h);
  l.addColorStop(0, `rgba(20,10,4,${j})`);
  l.addColorStop(0.28, 'rgba(20,10,4,0)');
  l.addColorStop(0.68, 'rgba(20,10,4,0)');
  l.addColorStop(1, `rgba(20,10,4,${j * 1.3})`);
  g.fillStyle = l;
  g.fillRect(0, 0, w, h);
};

const cigle = (g: G, x0: number, y0: number, w: number, h: number, r: Niz) => {
  g.fillStyle = '#57483c';
  g.fillRect(x0, y0, w, h);
  const cv = 17;
  const cs = 40;
  for (let y = 0; y < h; y += cv)
    for (let x = -cs; x < w; x += cs) {
      g.fillStyle = r.iz(['#8c4a34', '#7a3c2a', '#9a5a40', '#6d3a2c', '#a4664a']);
      g.fillRect(x0 + x + ((y / cv) % 2 ? cs / 2 : 0) + 1.5, y0 + y + 1.5, cs - 3, cv - 3);
      g.fillStyle = '#ffffff14';
      g.fillRect(x0 + x + ((y / cv) % 2 ? cs / 2 : 0) + 1.5, y0 + y + 1.5, cs - 3, 2);
    }
};

const podrum: Crtez = (g, w, h, r) => {
  g.fillStyle = '#a3a38d';
  g.fillRect(0, 0, w, h);
  mrlje(g, w, h, r, 700, '#ffffff0b', '#3c40280f');
  // Donji dio: stara uljana farba koja se ljušti.
  const d = uY(h, DONJI_ZID);
  g.fillStyle = '#5a6b58';
  g.beginPath();
  g.moveTo(0, h);
  for (let x = 0; x <= w; x += 12) g.lineTo(x, d + Math.sin(x * 0.05) * 2 + (r.n() > 0.85 ? r.od(4, 26) : r.od(0, 3)));
  g.lineTo(w, h);
  g.fill();
  // Vlaga koja se slijeva s vrha.
  for (let i = 0; i < 15; i++) {
    const x = r.n() * w;
    const dz = r.od(0.18, 0.62) * h;
    const s = r.od(26, 90);
    const l = g.createLinearGradient(0, 0, 0, dz);
    l.addColorStop(0, '#3d3b22aa');
    l.addColorStop(0.7, '#4a472a44');
    l.addColorStop(1, '#4a472a00');
    g.fillStyle = l;
    g.beginPath();
    g.moveTo(x - s, 0);
    g.quadraticCurveTo(x - s * 0.5, dz * 0.6, x - s * 0.18, dz);
    g.quadraticCurveTo(x, dz * 1.04, x + s * 0.18, dz);
    g.quadraticCurveTo(x + s * 0.5, dz * 0.6, x + s, 0);
    g.fill();
  }
  for (let i = 0; i < 6; i++) {
    const x = r.n() * w;
    const y = r.od(0.2, 0.66) * h;
    const q = r.od(40, 100);
    const s = g.createRadialGradient(x, y, q * 0.3, x, y, q);
    s.addColorStop(0, '#4a4c2a66');
    s.addColorStop(0.8, '#3d3f2255');
    s.addColorStop(1, '#3d3f2200');
    g.fillStyle = s;
    g.fillRect(x - q, y - q, q * 2, q * 2);
  }
  // Otpao malter: vide se cigle.
  for (const [cx, cy, s] of [[0.2, 0.44, 0.15], [0.66, 0.3, 0.11], [0.9, 0.53, 0.13], [0.46, 0.62, 0.09]] as const) {
    const t: [number, number][] = [];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const q = s * w * r.od(0.62, 1.05);
      t.push([cx * w + Math.cos(a) * q, cy * h + Math.sin(a) * q * 0.72]);
    }
    g.save();
    g.beginPath();
    t.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.clip();
    cigle(g, cx * w - s * w * 1.2, cy * h - s * w, s * w * 2.4, s * w * 2, r);
    g.shadowColor = '#000000cc';
    g.shadowBlur = 16;
    g.shadowOffsetX = -5;
    g.shadowOffsetY = 6;
    g.lineWidth = 9;
    g.strokeStyle = '#c0bca4';
    g.stroke();
    g.restore();
    g.strokeStyle = '#d3cfb8';
    g.lineWidth = 3;
    g.beginPath();
    t.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.stroke();
  }
  // Pukotine.
  g.strokeStyle = '#3b3a2caa';
  for (let i = 0; i < 9; i++) {
    let x = r.n() * w;
    let y = r.od(0, 0.7) * h;
    g.lineWidth = r.od(0.8, 2.2);
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 9; k++) g.lineTo((x += r.od(-22, 26)), (y += r.od(6, 26)));
    g.stroke();
  }
  uglovi(g, w, h, 0.55);
};

const ured: Crtez = (g, w, h, r) => {
  g.fillStyle = '#cdcfb2';
  g.fillRect(0, 0, w, h);
  mrlje(g, w, h, r, 600, '#ffffff0d', '#4d5a3d0c');
  // Valjak sa šarom iz osamdesetih.
  g.fillStyle = '#8f9a6d26';
  for (let y = 0; y < h; y += 34)
    for (let x = (y / 34) % 2 ? 17 : 0; x < w; x += 34) {
      g.beginPath();
      g.ellipse(x, y, 4, 9, 0.5, 0, 7);
      g.ellipse(x + 8, y + 6, 3, 7, -0.6, 0, 7);
      g.fill();
    }
  const d = uY(h, DONJI_ZID);
  g.fillStyle = '#6f8a76';
  g.fillRect(0, d, w, h);
  g.fillStyle = '#48624f';
  g.fillRect(0, d, w, 7);
  g.fillStyle = '#ffffff30';
  g.fillRect(0, d + 8, w, 2);
  for (let i = 0; i < 300; i++) {
    g.fillStyle = r.n() > 0.5 ? '#ffffff10' : '#1e2f2412';
    g.fillRect(r.n() * w, d + 10 + r.n() * (h - d), r.od(10, 90), r.od(2, 18));
  }
  uglovi(g, w, h, 0.34);
};

export const daske = (g: G, w: number, h: number, r: Niz, d: number, a: string, b: string, sirina: number) => {
  for (let x = 0; x < w; x += sirina) {
    const c = new Color(a).lerp(new Color(b), r.od(0, 0.55));
    g.fillStyle = `#${c.getHexString()}`;
    g.fillRect(x, d, sirina, h - d);
    g.globalAlpha = 0.18;
    g.strokeStyle = b;
    for (let i = 0; i < 7; i++) {
      const xx = x + r.n() * sirina;
      g.lineWidth = r.od(0.6, 2);
      g.beginPath();
      g.moveTo(xx, d);
      g.bezierCurveTo(xx + r.od(-5, 5), d + (h - d) * 0.3, xx + r.od(-5, 5), d + (h - d) * 0.6, xx, h);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.fillStyle = '#1d0d05b0';
    g.fillRect(x, d, 2.5, h - d);
    g.fillStyle = '#ffe0b022';
    g.fillRect(x + 2.5, d, 2, h - d);
  }
};

const arhiva: Crtez = (g, w, h, r) => {
  g.fillStyle = '#dcd0ab';
  g.fillRect(0, 0, w, h);
  mrlje(g, w, h, r, 400, '#ffffff0d', '#7a5a2a0a');
  for (let x = 0; x < w; x += 32) {
    g.fillStyle = '#b89c5e22';
    g.fillRect(x, 0, 12, h);
    g.fillStyle = '#8a6a3a30';
    g.fillRect(x + 12, 0, 1.5, h);
  }
  const d = uY(h, DONJI_ZID);
  daske(g, w, h, r, d, '#9a6238', '#6a3d20', 51.2);
  g.fillStyle = '#5a3219';
  g.fillRect(0, d - 6, w, 16);
  g.fillStyle = '#d99a60';
  g.fillRect(0, d - 6, w, 3);
  uglovi(g, w, h, 0.36);
};

const uprava: Crtez = (g, w, h, r) => {
  g.fillStyle = '#93a48c';
  g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 64) {
    g.fillStyle = '#7d917a';
    g.fillRect(x, 0, 32, h);
    g.fillStyle = '#d6c48a55';
    g.fillRect(x, 0, 1.5, h);
    g.fillRect(x + 32, 0, 1.5, h);
  }
  g.fillStyle = '#d6c48a4a';
  for (let y = 24; y < h; y += 56)
    for (let x = 16; x < w; x += 64) {
      g.beginPath();
      g.moveTo(x, y - 9);
      g.quadraticCurveTo(x + 8, y, x, y + 9);
      g.quadraticCurveTo(x - 8, y, x, y - 9);
      g.fill();
    }
  const d = uY(h, DONJI_ZID);
  daske(g, w, h, r, d, '#6b3a20', '#3a1d0f', 256);
  // Kasete u orahu.
  for (let x = 14; x < w; x += 128) {
    g.strokeStyle = '#24100799';
    g.lineWidth = 6;
    g.strokeRect(x, d + 30, 100, (h - d) * 0.8);
    g.strokeStyle = '#d18f5a55';
    g.lineWidth = 2;
    g.strokeRect(x + 5, d + 35, 90, (h - d) * 0.8 - 10);
  }
  g.fillStyle = '#4a2512';
  g.fillRect(0, d - 8, w, 18);
  g.fillStyle = '#c99a4a';
  g.fillRect(0, d - 9, w, 3);
  uglovi(g, w, h, 0.34);
};

const palata: Crtez = (g, w, h, r) => {
  g.fillStyle = '#2b5647';
  g.fillRect(0, 0, w, h);
  mrlje(g, w, h, r, 200, '#ffffff07', '#00000010');
  // Damast: list s dva uvojka i zlatnim tragom, naizmjenično po redovima.
  const list = (x: number, y: number, v: number) => {
    g.save();
    g.translate(x, y);
    g.scale(v, v);
    g.strokeStyle = '#c39a4a66';
    g.lineWidth = 1.5;
    for (const s of [-1, 1]) {
      g.fillStyle = '#3a6d59';
      g.beginPath();
      g.moveTo(0, -34);
      g.bezierCurveTo(s * 15, -20, s * 13, -4, 0, 12);
      g.bezierCurveTo(s * 4, -4, s * 5, -18, 0, -34);
      g.fill();
      g.beginPath();
      g.moveTo(0, 14);
      g.bezierCurveTo(s * 16, 10, s * 26, -4, s * 20, -15);
      g.bezierCurveTo(s * 14, -20, s * 8, -12, s * 13, -7);
      g.stroke();
      g.beginPath();
      g.moveTo(0, 14);
      g.bezierCurveTo(s * 18, 16, s * 28, 26, s * 20, 34);
      g.bezierCurveTo(s * 14, 38, s * 8, 30, s * 13, 26);
      g.stroke();
      g.beginPath();
      g.moveTo(0, 16);
      g.quadraticCurveTo(s * 11, 26, 0, 46);
      g.fill();
    }
    g.fillStyle = '#c39a4a77';
    g.beginPath();
    g.arc(0, 14, 2.6, 0, 7);
    g.arc(0, -38, 1.8, 0, 7);
    g.fill();
    g.restore();
  };
  for (let y = 0; y < h; y += 64) for (let x = (y / 64) % 2 ? 32 : 0; x <= w; x += 64) list(x, y + 32, 0.72);
  const d = uY(h, DONJI_ZID);
  daske(g, w, h, r, d, '#5a2e18', '#2c150a', 256);
  for (let x = 14; x < w; x += 128) {
    g.strokeStyle = '#1a0a04b0';
    g.lineWidth = 7;
    g.strokeRect(x, d + 32, 100, (h - d) * 0.8);
    g.strokeStyle = '#c39a4a99';
    g.lineWidth = 2.4;
    g.strokeRect(x + 7, d + 39, 86, (h - d) * 0.8 - 14);
  }
  g.fillStyle = '#3d1e0e';
  g.fillRect(0, d - 10, w, 20);
  g.fillStyle = '#e0b85e';
  g.fillRect(0, d - 12, w, 4);
  g.fillRect(0, d + 9, w, 2);
  uglovi(g, w, h, 0.24);
};

/** Zidovi Vareša; ostala mjesta su u `crtezi-mjesta.ts`. */
export const VARES: Readonly<Record<Stil, Crtez>> = { podrum, ured, arhiva, uprava, palata };
