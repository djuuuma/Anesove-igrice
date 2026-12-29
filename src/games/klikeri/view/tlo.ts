/**
 * Podloge i kreda. Nacrta se jednom, pa postane tekstura iza klikera. Zrno su dva mala uzorka koji se ponavljaju, a
 * kreda je obična crta kojoj uzorak pojede dio boje. Bez ctx.filter, jer ga stariji iPhone nema.
 */
import { Rng } from '../../../lib/rng';
import type { Trava, Zid } from '../logic/fizika';
import type { Dvoriste } from '../logic/izazov';

export const BIJELA = '#f4f1e8';
export const ZUTA = '#ffe27a';
const TAU = Math.PI * 2;

type G = CanvasRenderingContext2D;
/** Crta u jedinicama terena, a platno je već namješteno. */
export type Crtez = (g: G) => void;

function platno(w: number, h: number): [HTMLCanvasElement, G] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext('2d')!];
}

const UZORAK = 256;
/** Tačke zrna: `f` vraća [sivo 0–255, providnost 0–255] za slučajan broj. */
function uzorak(seed: number, f: (r: number, r2: number) => readonly [number, number]): HTMLCanvasElement {
  const [c, g] = platno(UZORAK, UZORAK), d = g.createImageData(UZORAK, UZORAK), rng = new Rng(seed);
  for (let i = 0; i < d.data.length; i += 4) {
    const [s, a] = f(rng.next(), rng.next());
    d.data[i] = d.data[i + 1] = d.data[i + 2] = s;
    d.data[i + 3] = a;
  }
  g.putImageData(d, 0, 0);
  return c;
}
let zrnoTla: HTMLCanvasElement | undefined, zrnoKrede: HTMLCanvasElement | undefined;
const tamnoSvijetlo = () => (zrnoTla ??= uzorak(5, (r, q) => (r < 0.32 ? [14, 20 + q * 58] : r > 0.8 ? [225, 6 + q * 30] : [0, 0])));
const pojedeno = () => (zrnoKrede ??= uzorak(9, (r, q) => [255, r < 0.24 ? 20 + q * 60 : 150 + q * 105]));

/** Sve crte jedne boje odjednom: sloj, crta, zrno, pa na tlo. */
export function kreda(g: G, crtez: Crtez, boja: string, deb = 4.2): void {
  const { width, height } = g.canvas, [sloj, s] = platno(width, height), t = g.getTransform();
  s.setTransform(t);
  s.strokeStyle = s.fillStyle = boja;
  s.lineCap = 'round';
  s.lineJoin = 'round';
  // široka blijeda crta i uža jača: rub krede nije oštar
  for (const [d, a] of [[deb * 1.5, 0.35], [deb, 0.75], [deb * 0.5, 0.6]] as const) { s.lineWidth = d; s.globalAlpha = a; crtez(s); }
  s.globalAlpha = 1;
  s.globalCompositeOperation = 'destination-in';
  s.setTransform(t.a * 0.42, 0, 0, t.a * 0.42, 0, 0);
  s.fillStyle = s.createPattern(pojedeno(), 'repeat')!;
  s.fillRect(0, 0, width / (t.a * 0.42), height / (t.a * 0.42));
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 0.92;
  g.drawImage(sloj, 0, 0);
  g.restore();
}

/** Krug nacrtan rukom: malo krivudav i s krajevima koji se ne poklope. */
export function krugKredom(s: G, x: number, y: number, r: number): void {
  s.beginPath();
  for (let i = 0; i <= 96; i++) {
    const u = -0.5 + (i / 96) * (TAU + 0.16), k = r + Math.sin(u * 5) * r * 0.009 + (i / 96) * r * 0.012;
    s.lineTo(x + Math.cos(u) * k, y + Math.sin(u) * k);
  }
  s.stroke();
}

export function strelica(s: G, x: number, y: number, dx: number, dy: number, d: number): void {
  const n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n, X = x + (ux * d) / 2, Y = y + (uy * d) / 2;
  s.beginPath();
  s.moveTo(x - (ux * d) / 2, y - (uy * d) / 2);
  s.lineTo(X, Y);
  s.moveTo(X - ux * 10 - uy * 8, Y - uy * 10 + ux * 8);
  s.lineTo(X, Y);
  s.lineTo(X - ux * 10 + uy * 8, Y - uy * 10 - ux * 8);
  s.stroke();
}

// ---------- podloge ----------
interface Podloga {
  boje: readonly [string, string, string];
  sara?(g: G, w: number, h: number, rng: Rng): void;
}

/** Sjena krošnje preko ugla: nacrta se sitno pa razvuče, i tako se sama zamuti. */
function krosnja(g: G, w: number, h: number, rng: Rng) {
  const S = 9, [c, e] = platno(w / S, h / S);
  e.scale(1 / S, 1 / S);
  e.fillStyle = '#0c1219';
  for (let i = 0; i < 520; i++) {
    const a = rng.next() * TAU, d = (1 - rng.next() ** 2) * 220;
    e.beginPath();
    e.ellipse(w * 1.05 + Math.cos(a) * d, h * 0.02 + Math.sin(a) * d * 1.15, 11 + rng.next() * 5, 5 + rng.next() * 3, rng.next() * 3.1, 0, TAU);
    e.fill();
  }
  g.save();
  g.globalAlpha = 0.34;
  g.imageSmoothingQuality = 'high';
  g.drawImage(c, 0, 0, c.width * S, c.height * S);
  g.restore();
}

function pukotina(g: G, x: number, y: number, dx: number, dy: number, n: number, rng: Rng) {
  g.beginPath();
  g.moveTo(x, y);
  for (let i = 0; i < n; i++) g.lineTo((x += dx * 8 + (rng.next() - 0.5) * 11), (y += dy * 8 + (rng.next() - 0.5) * 6));
  for (const [boja, d, p] of [['rgba(12,16,20,.55)', 1.5, 0], ['rgba(255,255,255,.07)', 1, 1.4]] as const) { g.save(); g.translate(p, p); g.strokeStyle = boja; g.lineWidth = d; g.stroke(); g.restore(); }
}

/** Stariji iPhone nema roundRect. */
function kamen(g: G, x: number, y: number, w: number, h: number, r = 6.5) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.fill();
}

const PODLOGE: Readonly<Record<Dvoriste, Podloga>> = {
  skola: {
    boje: ['#56616b', '#434e58', '#323b44'],
    sara(g, w, h, rng) { pukotina(g, w * 0.72, h, 0.25, -1, 24, rng); krosnja(g, w, h, rng); },
  },
  garaze: {
    boje: ['#6a6a68', '#565755', '#434443'],
    sara(g, w, h, rng) {
      // betonske ploče i mrlja od ulja
      for (const [boja, p] of [['rgba(18,18,18,.5)', 0], ['rgba(255,255,255,.08)', 1.6]] as const) {
        g.strokeStyle = boja; g.lineWidth = 1.8; g.beginPath();
        for (let y = h * 0.31; y < h; y += 236) { g.moveTo(0, y + p); g.lineTo(w, y + p); }
        for (let x = w / 2 - 118; x < w; x += 236) { g.moveTo(x + p, 0); g.lineTo(x + p, h); }
        g.stroke();
      }
      const u = g.createRadialGradient(w * 0.16, h * 0.86, 4, w * 0.16, h * 0.86, 58);
      u.addColorStop(0, 'rgba(14,14,18,.42)'); u.addColorStop(0.7, 'rgba(14,14,18,.2)'); u.addColorStop(1, 'rgba(14,14,18,0)');
      g.fillStyle = u; g.fillRect(0, h * 0.7, w * 0.5, h * 0.3);
      pukotina(g, w * 0.86, h * 0.02, -0.3, 1, 12, rng);
    },
  },
  park: {
    boje: ['#7a6349', '#66513b', '#4f3e2d'],
    sara(g, w, h, rng) {
      // utabana zemlja: kamenčići i ponešto lišća
      for (let i = 0; i < 90; i++) {
        const x = rng.next() * w, y = rng.next() * h, r = 1 + rng.next() * 2.4;
        g.fillStyle = 'rgba(20,14,8,.4)'; g.beginPath(); g.ellipse(x + 0.8, y + 1, r, r * 0.8, 0, 0, TAU); g.fill();
        g.fillStyle = `rgba(${190 + rng.int(40)},${170 + rng.int(30)},140,.55)`; g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0, 0, TAU); g.fill();
      }
      krosnja(g, w, h, rng);
    },
  },
  carsija: {
    boje: ['#77706a', '#625b56', '#4b4541'],
    sara(g, w, h, rng) {
      // kaldrma: redovi zaobljenih kamenova, svaki malo drugačiji
      g.fillStyle = 'rgba(24,20,18,.5)'; g.fillRect(0, 0, w, h);
      const v = 21;
      for (let red = 0, y = -4; y < h; red++, y += v) for (let x = -(rng.next() * 20) - (red % 2) * 12; x < w; ) {
        const s = 22 + rng.next() * 13, t = rng.next();
        g.fillStyle = `rgb(${96 + t * 26},${89 + t * 24},${83 + t * 21})`;
        kamen(g, x + 1, y + 1, s - 2, v - 2);
        g.fillStyle = 'rgba(255,255,255,.075)'; g.beginPath(); g.ellipse(x + s * 0.42, y + v * 0.36, s * 0.32, v * 0.2, 0, 0, TAU); g.fill();
        x += s;
      }
    },
  },
};

/** Podloga preko cijelog ekrana (w × h jedinica terena; g je već skaliran). */
export function podloga(g: G, dvoriste: Dvoriste, w: number, h: number): void {
  const { boje, sara } = PODLOGE[dvoriste], q = g.createLinearGradient(0, 0, w, h);
  boje.forEach((b, i) => q.addColorStop(i / 2, b));
  g.fillStyle = q;
  g.fillRect(0, 0, w, h);
  const zrno = () => { g.save(); g.scale(0.62, 0.62); g.fillStyle = g.createPattern(tamnoSvijetlo(), 'repeat')!; g.fillRect(0, 0, w / 0.62, h / 0.62); g.restore(); };
  if (dvoriste === 'carsija') { sara?.(g, w, h, new Rng(7)); g.globalAlpha = 0.6; zrno(); g.globalAlpha = 1; const s = g.createLinearGradient(0, 0, w, h); s.addColorStop(0, 'rgba(255,240,210,.08)'); s.addColorStop(1, 'rgba(10,8,10,.34)'); g.fillStyle = s; g.fillRect(0, 0, w, h); }
  else { zrno(); sara?.(g, w, h, new Rng(7)); }
}

/** Zid od cigle, svjetlo odozgo lijevo. */
export function zid(g: G, [x1, y1, x2, y2, r]: Zid): void {
  const crta = (pomak: number, deb: number, boja: string, kraj: CanvasLineCap = 'round') => { g.strokeStyle = boja; g.lineWidth = deb; g.lineCap = kraj; g.beginPath(); g.moveTo(x1 + pomak, y1 + pomak); g.lineTo(x2 + pomak, y2 + pomak); g.stroke(); };
  for (const [p, a] of [[9, 0.12], [7, 0.16], [5, 0.2]] as const) crta(p, r * 2, `rgba(8,8,10,${a})`);
  crta(1.6, r * 2, '#5c2a1c');
  crta(0, r * 2 - 1, '#a8543a');
  const d = Math.hypot(x2 - x1, y2 - y1), n = Math.max(1, Math.round(d / 22)), ux = (x2 - x1) / d, uy = (y2 - y1) / d;
  g.strokeStyle = 'rgba(232,214,194,.62)'; g.lineWidth = 1.7; g.lineCap = 'butt';
  g.beginPath();
  for (let i = 0; i <= n; i++) { const x = x1 + (ux * d * i) / n, y = y1 + (uy * d * i) / n; g.moveTo(x - uy * r, y + ux * r); g.lineTo(x + uy * r, y - ux * r); }
  g.stroke();
  g.save(); g.translate(-r * 0.32, -r * 0.32); crta(0, r * 0.45, 'rgba(255,220,190,.24)'); g.restore();
}

/** Busen trave: gdje je trava, tu usporava, pa se rub mora jasno vidjeti. */
export function travnjak(g: G, busen: readonly Trava[]): void {
  const rng = new Rng(31);
  for (const [x, y, r] of busen) { g.fillStyle = 'rgba(16,24,8,.42)'; g.beginPath(); g.arc(x + 2, y + 2.5, r + 1.5, 0, TAU); g.fill(); }
  for (const [x, y, r] of busen) { g.fillStyle = '#3f6a2c'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  g.lineCap = 'round';
  const boje = ['#2f5522', '#4f8034', '#6a9c42', '#86b554'];
  boje.forEach((boja, i) => {
    g.strokeStyle = boja;
    g.lineWidth = 1.5;
    g.beginPath();
    for (const [x, y, r] of busen) for (let j = 0; j < r * r * 0.07; j++) {
      const a = rng.next() * TAU, d = Math.sqrt(rng.next()) * r * 0.97, X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d;
      g.moveTo(X, Y);
      g.lineTo(X + (rng.next() - 0.5) * 7, Y - 4 - rng.next() * (3 + i));
    }
    g.stroke();
  });
}
