/** Boje bombončića; indeks odgovara broju boje u logici (0 = prazno). */
export const CANDY = [
  '#000000',
  '#ff2e63', // jagoda
  '#1fdc8a', // menta
  '#ffc21a', // limun
  '#2f7bff', // borovnica
  '#ff7417', // narandža
  '#a43dff', // grožđe
  '#00c8f0', // akva
] as const;

export interface CanvasTheme {
  board: string;
  boardShadow: string;
  cell: string;
  ink: string;
  textStroke: string;
  dragShadow: string;
}

const LIGHT: CanvasTheme = {
  board: '#f6dfcf',
  boardShadow: '#e9c9b4',
  cell: '#fdf0e6',
  ink: '#5a3d4a',
  textStroke: '#ffffff',
  dragShadow: 'rgba(90, 61, 74, 0.25)',
};

const DARK: CanvasTheme = {
  board: '#2e2736',
  boardShadow: '#16121a',
  cell: '#3b3245',
  ink: '#f3e6ee',
  textStroke: '#1c1822',
  dragShadow: 'rgba(0, 0, 0, 0.5)',
};

/** Boje table prema temi launchera (<html data-theme>); tamna je podrazumijevana. */
export function canvasTheme(): CanvasTheme {
  return document.documentElement.dataset.theme === 'light' ? LIGHT : DARK;
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** amount > 0 posvjetljava prema bijeloj, < 0 potamnjuje prema crnoj. */
export function shade(hex: string, amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  const target = amount > 0 ? 255 : 0;
  const t = Math.abs(amount);
  const mix = (v: number) => Math.round(v + (target - v) * t);
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Jedna kockica-bombončić: zaobljena, s tamnijim dnom i sjajem gore. */
export function drawCandy(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
) {
  const inset = size * 0.05;
  const s = size - inset * 2;
  const r = s * 0.3;
  const px = x + inset;
  const py = y + inset;

  // Tamnije dno (daje volumen)
  ctx.fillStyle = shade(color, -0.2);
  roundRect(ctx, px, py, s, s, r);
  ctx.fill();

  // Tijelo s blagim prelivom
  const grad = ctx.createLinearGradient(0, py, 0, py + s);
  grad.addColorStop(0, shade(color, 0.18));
  grad.addColorStop(1, color);
  ctx.fillStyle = grad;
  roundRect(ctx, px, py, s, s * 0.9, r);
  ctx.fill();

  // Sjaj
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  roundRect(ctx, px + s * 0.16, py + s * 0.12, s * 0.38, s * 0.13, s * 0.07);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(px + s * 0.66, py + s * 0.185, s * 0.06, 0, Math.PI * 2);
  ctx.fill();
}
