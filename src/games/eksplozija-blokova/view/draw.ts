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
  return rgbToHex(mix(r), mix(g), mix(b));
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** Siva iste svjetline (za crno-bijeli stil), malo pojačanog kontrasta. */
function grayscale(hex: string): string {
  const [r, g, b] = hexToRgb(hex);
  const l = 0.3 * r + 0.59 * g + 0.11 * b;
  const v = Math.max(40, Math.min(225, Math.round((l - 128) * 1.5 + 128)));
  return rgbToHex(v, v, v);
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

type DrawFn = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) => void;

export interface Skin {
  id: string;
  /** Ime koje igrač vidi. */
  name: string;
  emoji: string;
  /** Kako se crta jedan blok. */
  draw: DrawFn;
  /** Preslikavanje boje; jednobojni stilovi uvijek vraćaju istu boju. */
  tint?: (color: string) => string;
}

/** Svi blokovi iste boje. */
const mono = (hex: string) => () => hex;

/*
 * Redoslijed je bitan: indeks stila se pamti u localStorage (`slozi.skin`),
 * pa nove stilove dodaji samo na kraj.
 */
export const SKINS: readonly Skin[] = [
  { id: 'bombone', name: 'Bombone', emoji: '🍬', draw: drawCandy },
  { id: 'zele', name: 'Žele', emoji: '🍮', draw: drawJelly },
  { id: 'kristali', name: 'Kristali', emoji: '💎', draw: drawCrystal },
  { id: 'pikseli', name: 'Pikseli', emoji: '👾', draw: drawPixel },
  { id: 'zlato', name: 'Zlato', emoji: '🏆', draw: drawMetal, tint: mono('#f2b420') },
  { id: 'neon', name: 'Neon', emoji: '🌈', draw: drawNeon },
  { id: 'led', name: 'Led', emoji: '🧊', draw: drawIce, tint: mono('#7fd4ff') },
  { id: 'pastel', name: 'Pastel', emoji: '🧁', draw: drawCandy, tint: (c) => shade(c, 0.42) },
  { id: 'drvo', name: 'Drvo', emoji: '🪵', draw: drawWood, tint: mono('#c4834a') },
  { id: 'mjehurici', name: 'Mjehurići', emoji: '🫧', draw: drawBubble },
  { id: 'smaragdi', name: 'Smaragdi', emoji: '💚', draw: drawCrystal, tint: mono('#14b866') },
  { id: 'crno-bijelo', name: 'Crno-bijelo', emoji: '🎞️', draw: drawPixel, tint: grayscale },
  { id: 'cigle', name: 'Cigle', emoji: '🧱', draw: drawBrick, tint: mono('#c2472e') },
  { id: 'lava', name: 'Lava', emoji: '🌋', draw: drawLava, tint: mono('#ff6a10') },
  { id: 'srebro', name: 'Srebro', emoji: '🥈', draw: drawMetal, tint: mono('#b8c2cc') },
  { id: 'malina', name: 'Malina', emoji: '🍓', draw: drawJelly, tint: mono('#f0306e') },
];

/** Boja kojom se blok zaista prikazuje u datom stilu (i za konfete). */
export function skinColor(color: string, skin: number): string {
  const t = SKINS[skin]?.tint;
  return t ? t(color) : color;
}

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

/** Metal (zlato, srebro): ukošena ivica i dijagonalni odsjaj. */
function drawMetal(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  const inset = size * 0.05;
  const s = size - inset * 2;
  const px = x + inset;
  const py = y + inset;
  const r = s * 0.12;
  ctx.fillStyle = shade(color, -0.42);
  roundRect(ctx, px, py, s, s, r);
  ctx.fill();
  const grad = ctx.createLinearGradient(px, py, px + s, py + s);
  grad.addColorStop(0, shade(color, 0.55));
  grad.addColorStop(0.45, color);
  grad.addColorStop(0.55, shade(color, -0.15));
  grad.addColorStop(1, shade(color, 0.2));
  ctx.fillStyle = grad;
  roundRect(ctx, px + s * 0.04, py + s * 0.04, s * 0.92, s * 0.88, r);
  ctx.fill();
  // Udubljena sredina
  const b = s * 0.2;
  const inner = ctx.createLinearGradient(px, py + b, px, py + s - b);
  inner.addColorStop(0, shade(color, -0.12));
  inner.addColorStop(1, shade(color, 0.3));
  ctx.fillStyle = inner;
  roundRect(ctx, px + b, py + b, s - b * 2, s - b * 2.2, r * 0.6);
  ctx.fill();
  // Odsjaj
  ctx.save();
  roundRect(ctx, px, py, s, s, r);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.moveTo(px + s * 0.55, py);
  ctx.lineTo(px + s * 0.75, py);
  ctx.lineTo(px + s * 0.2, py + s);
  ctx.lineTo(px, py + s);
  ctx.fill();
  ctx.restore();
}

/** Neon: taman blok sa svijetlećim obrubom u boji. */
function drawNeon(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  const inset = size * 0.1;
  const s = size - inset * 2;
  const px = x + inset;
  const py = y + inset;
  const r = s * 0.22;
  const a = ctx.globalAlpha;
  ctx.fillStyle = shade(color, -0.78);
  roundRect(ctx, px, py, s, s, r);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.globalAlpha = a * 0.3;
  ctx.lineWidth = s * 0.2;
  roundRect(ctx, px, py, s, s, r);
  ctx.stroke();
  ctx.globalAlpha = a;
  ctx.lineWidth = s * 0.08;
  roundRect(ctx, px, py, s, s, r);
  ctx.stroke();
  ctx.strokeStyle = shade(color, 0.65);
  ctx.lineWidth = s * 0.03;
  roundRect(ctx, px, py, s, s, r);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.globalAlpha = a * 0.35;
  roundRect(ctx, px + s * 0.3, py + s * 0.3, s * 0.4, s * 0.4, s * 0.1);
  ctx.fill();
  ctx.globalAlpha = a;
}

/** Led: providna kocka s injem po ivicama i pukotinom. */
function drawIce(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  const inset = size * 0.05;
  const s = size - inset * 2;
  const px = x + inset;
  const py = y + inset;
  const r = s * 0.14;
  const a = ctx.globalAlpha;
  const grad = ctx.createLinearGradient(px, py, px + s, py + s);
  grad.addColorStop(0, shade(color, 0.6));
  grad.addColorStop(0.5, color);
  grad.addColorStop(1, shade(color, -0.25));
  ctx.fillStyle = grad;
  ctx.globalAlpha = a * 0.85;
  roundRect(ctx, px, py, s, s, r);
  ctx.fill();
  ctx.globalAlpha = a;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = s * 0.07;
  roundRect(ctx, px + s * 0.05, py + s * 0.05, s * 0.9, s * 0.9, r * 0.8);
  ctx.stroke();
  // Pukotina
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.lineWidth = Math.max(1, s * 0.03);
  ctx.beginPath();
  ctx.moveTo(px + s * 0.62, py + s * 0.2);
  ctx.lineTo(px + s * 0.5, py + s * 0.45);
  ctx.lineTo(px + s * 0.68, py + s * 0.6);
  ctx.lineTo(px + s * 0.58, py + s * 0.8);
  ctx.moveTo(px + s * 0.5, py + s * 0.45);
  ctx.lineTo(px + s * 0.3, py + s * 0.52);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  roundRect(ctx, px + s * 0.15, py + s * 0.14, s * 0.22, s * 0.08, s * 0.04);
  ctx.fill();
}

/** Drvo: daščica s godovima. */
function drawWood(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  const inset = size * 0.05;
  const s = size - inset * 2;
  const px = x + inset;
  const py = y + inset;
  const r = s * 0.1;
  ctx.fillStyle = shade(color, -0.35);
  roundRect(ctx, px, py, s, s, r);
  ctx.fill();
  const grad = ctx.createLinearGradient(px, py, px + s, py);
  grad.addColorStop(0, shade(color, 0.12));
  grad.addColorStop(0.5, color);
  grad.addColorStop(1, shade(color, -0.08));
  ctx.fillStyle = grad;
  roundRect(ctx, px, py, s, s * 0.9, r);
  ctx.fill();
  ctx.save();
  roundRect(ctx, px, py, s, s * 0.9, r);
  ctx.clip();
  ctx.strokeStyle = shade(color, -0.22);
  ctx.lineWidth = Math.max(1, s * 0.035);
  for (const [k, amp] of [[0.22, 0.04], [0.42, 0.06], [0.64, 0.035], [0.8, 0.05]] as const) {
    ctx.beginPath();
    ctx.moveTo(px, py + s * k);
    ctx.bezierCurveTo(px + s * 0.3, py + s * (k - amp), px + s * 0.6, py + s * (k + amp), px + s, py + s * k);
    ctx.stroke();
  }
  // Čvor
  ctx.beginPath();
  ctx.ellipse(px + s * 0.68, py + s * 0.52, s * 0.1, s * 0.055, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.fillRect(px + s * 0.08, py + s * 0.06, s * 0.84, s * 0.05);
}

/** Mjehurić: sjajna kugla. */
function drawBubble(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  const cx = x + size / 2;
  const cy = y + size / 2;
  const rad = size * 0.44;
  const grad = ctx.createRadialGradient(cx - rad * 0.35, cy - rad * 0.4, rad * 0.1, cx, cy, rad);
  grad.addColorStop(0, shade(color, 0.7));
  grad.addColorStop(0.6, color);
  grad.addColorStop(1, shade(color, -0.3));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = Math.max(1, size * 0.03);
  ctx.beginPath();
  ctx.arc(cx, cy, rad * 0.8, Math.PI * 0.1, Math.PI * 0.55);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.ellipse(cx - rad * 0.38, cy - rad * 0.42, rad * 0.22, rad * 0.13, -0.7, 0, Math.PI * 2);
  ctx.fill();
}

/** Cigle: tri cigle u malteru. */
function drawBrick(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  const inset = size * 0.04;
  const s = size - inset * 2;
  const px = x + inset;
  const py = y + inset;
  const m = Math.max(1, s * 0.07); // malter
  ctx.fillStyle = '#d9cfc4';
  roundRect(ctx, px, py, s, s, s * 0.06);
  ctx.fill();
  const h = (s - m * 3) / 2;
  const brick = (bx: number, by: number, w: number) => {
    ctx.fillStyle = shade(color, -0.25);
    ctx.fillRect(bx, by, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(bx, by, w, h * 0.8);
    ctx.fillStyle = shade(color, 0.22);
    ctx.fillRect(bx, by, w, h * 0.16);
  };
  brick(px + m, py + m, s - m * 2);
  const half = (s - m * 3) / 2;
  brick(px + m, py + m * 2 + h, half);
  brick(px + m * 2 + half, py + m * 2 + h, half);
}

/** Lava: tamne kamene ploče kroz čije pukotine svijetli užarena boja. */
const LAVA_PLATES: readonly (readonly number[])[] = [
  [0, 0, 0.55, 0, 0.45, 0.42, 0, 0.5],
  [0.6, 0, 1, 0, 1, 0.55, 0.52, 0.44],
  [0, 0.56, 0.44, 0.48, 0.38, 1, 0, 1],
  [0.5, 0.5, 1, 0.61, 1, 1, 0.44, 1],
];

function drawLava(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  const inset = size * 0.05;
  const s = size - inset * 2;
  const px = x + inset;
  const py = y + inset;
  const r = s * 0.2;
  const glow = ctx.createRadialGradient(px + s / 2, py + s / 2, s * 0.05, px + s / 2, py + s / 2, s * 0.7);
  glow.addColorStop(0, shade(color, 0.5));
  glow.addColorStop(0.5, color);
  glow.addColorStop(1, shade(color, -0.4));
  ctx.fillStyle = glow;
  roundRect(ctx, px, py, s, s, r);
  ctx.fill();
  ctx.save();
  roundRect(ctx, px, py, s, s, r);
  ctx.clip();
  ctx.fillStyle = '#2b2226';
  for (const p of LAVA_PLATES) {
    const cx = (p[0] + p[2] + p[4] + p[6]) / 4;
    const cy = (p[1] + p[3] + p[5] + p[7]) / 4;
    ctx.beginPath();
    for (let i = 0; i < 8; i += 2) {
      // Ploču malo skupi prema njenom središtu da između ostane pukotina
      const vx = px + (p[i] + (cx - p[i]) * 0.14) * s;
      const vy = py + (p[i + 1] + (cy - p[i + 1]) * 0.14) * s;
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  roundRect(ctx, px + s * 0.1, py + s * 0.08, s * 0.3, s * 0.08, s * 0.04);
  ctx.fill();
}

/** Jedan blok u datom stilu (indeks u SKINS); raw = boja se ne preslikava (npr. crveno upozorenje). */
export function drawBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  skin: number,
  raw = false,
) {
  const sk = SKINS[skin] ?? SKINS[0];
  sk.draw(ctx, x, y, size, raw || !sk.tint ? color : sk.tint(color));
}
