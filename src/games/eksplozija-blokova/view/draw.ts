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

// ---------- Stilovi blokova (mijenjaju se nakon čiste table) ----------

export interface Skin {
  id: string;
  /** Ime koje igrač vidi. */
  name: string;
  emoji: string;
}

export const SKINS: readonly Skin[] = [
  { id: 'bombone', name: 'Bombone', emoji: '🍬' },
  { id: 'zele', name: 'Žele', emoji: '🍮' },
  { id: 'kristali', name: 'Kristali', emoji: '💎' },
  { id: 'pikseli', name: 'Pikseli', emoji: '👾' },
];

/** Žele: mekana okrugla kapljica s velikim sjajem. */
function drawJelly(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  const inset = size * 0.06;
  const s = size - inset * 2;
  const px = x + inset;
  const py = y + inset;
  const r = s * 0.42;

  ctx.fillStyle = shade(color, -0.28);
  roundRect(ctx, px, py + s * 0.06, s, s * 0.94, r);
  ctx.fill();

  const grad = ctx.createRadialGradient(px + s * 0.35, py + s * 0.3, s * 0.05, px + s * 0.5, py + s * 0.5, s * 0.75);
  grad.addColorStop(0, shade(color, 0.45));
  grad.addColorStop(0.55, color);
  grad.addColorStop(1, shade(color, -0.12));
  ctx.fillStyle = grad;
  roundRect(ctx, px, py, s, s * 0.9, r);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.beginPath();
  ctx.ellipse(px + s * 0.34, py + s * 0.26, s * 0.17, s * 0.09, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(px + s * 0.62, py + s * 0.2, s * 0.045, 0, Math.PI * 2);
  ctx.fill();
}

/** Kristal: brušeni dragulj — svjetlija gornja i lijeva strana, tamnija donja i desna. */
function drawCrystal(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  const inset = size * 0.05;
  const s = size - inset * 2;
  const px = x + inset;
  const py = y + inset;
  const b = s * 0.22; // širina ivice
  const face = (pts: number[], fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
    ctx.fill();
  };
  const x1 = px + s;
  const y1 = py + s;
  face([px, py, x1, py, x1 - b, py + b, px + b, py + b], shade(color, 0.42));
  face([px, py, px + b, py + b, px + b, y1 - b, px, y1], shade(color, 0.2));
  face([x1, py, x1, y1, x1 - b, y1 - b, x1 - b, py + b], shade(color, -0.18));
  face([px, y1, px + b, y1 - b, x1 - b, y1 - b, x1, y1], shade(color, -0.34));
  const grad = ctx.createLinearGradient(px + b, py + b, x1 - b, y1 - b);
  grad.addColorStop(0, shade(color, 0.22));
  grad.addColorStop(1, color);
  ctx.fillStyle = grad;
  ctx.fillRect(px + b, py + b, s - b * 2, s - b * 2);
  // Iskra
  const cx = px + s * 0.36;
  const cy = py + s * 0.36;
  const k = s * 0.11;
  face([cx, cy - k, cx + k * 0.35, cy, cx, cy + k, cx - k * 0.35, cy], 'rgba(255, 255, 255, 0.85)');
  face([cx - k, cy, cx, cy - k * 0.35, cx + k, cy, cx, cy + k * 0.35], 'rgba(255, 255, 255, 0.85)');
}

/** Pikseli: oštra kockica kao u starim igricama. */
function drawPixel(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  const inset = size * 0.06;
  const s = size - inset * 2;
  const px = Math.round(x + inset);
  const py = Math.round(y + inset);
  const S = Math.round(s);
  const e = Math.max(2, Math.round(s * 0.14));
  ctx.fillStyle = color;
  ctx.fillRect(px, py, S, S);
  ctx.fillStyle = shade(color, 0.4);
  ctx.fillRect(px, py, S, e);
  ctx.fillRect(px, py, e, S);
  ctx.fillStyle = shade(color, -0.32);
  ctx.fillRect(px, py + S - e, S, e);
  ctx.fillRect(px + S - e, py, e, S);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillRect(px + e, py + e, e, e);
}

/** Jedan blok u datom stilu (indeks u SKINS). */
export function drawBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  skin: number,
) {
  switch (SKINS[skin]?.id) {
    case 'zele':
      return drawJelly(ctx, x, y, size, color);
    case 'kristali':
      return drawCrystal(ctx, x, y, size, color);
    case 'pikseli':
      return drawPixel(ctx, x, y, size, color);
    default:
      return drawCandy(ctx, x, y, size, color);
  }
}
