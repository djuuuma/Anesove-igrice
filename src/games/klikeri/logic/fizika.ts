/**
 * Fizika klikera: stalan korak 1/240 s, bez slučajnosti. Koristi samo + − × ÷ i korijen, koje svaki procesor računa
 * potpuno isto, pa isti udarac na svakom telefonu daje isti ishod. Ne dodavati Math.sin, atan2, pow i slično:
 * njihov zadnji bit zavisi od pregledača.
 */

/** Dužine su u jedinicama terena (teren je širok 390), brzine u jedinicama u sekundi. */
export const KORAK = 1 / 240;
/** Usporavanje: stalni dio + dio koji raste s brzinom. */
export const TRENJE = 440;
const OTPOR = 0.32;
/** Trava usporava ovoliko puta jače. */
const TRAVA = 3.4;
const ODBIJANJE = 0.86;
const ODBIJANJE_ZIDA = 0.72;
/** Tijelo koje se odmakne ovoliko od sredine terena više ne može uticati ni na šta. */
const DALEKO = 1200;

export interface Tijelo {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  /** Nije u igri: ne miče se i ništa ga ne dira. */
  van: boolean;
}

/** Zid je crta debljine 2·r sa zaobljenim krajevima. */
export type Zid = readonly [x1: number, y1: number, x2: number, y2: number, r: number];
/** Trava je krug. */
export type Trava = readonly [x: number, y: number, r: number];

export interface Teren {
  zidovi?: readonly Zid[];
  trava?: readonly Trava[];
  /** Nizbrdica: ubrzanje dok se kliker kotrlja. Manje od TRENJE, pa kliker koji stoji ostaje na mjestu. */
  nagib?: readonly [ax: number, ay: number];
}

export interface Sudar {
  /** Najveća brzina sudara dva klikera u ovom koraku (0 = nije ga bilo). */
  staklo: number;
  /** Najveća brzina udarca u zid. */
  zid: number;
}

/** Jedan korak; `s` skuplja najjače sudare (za zvuk i vibraciju). */
export function korak(tijela: readonly Tijelo[], teren: Teren, s?: Sudar): void {
  const { zidovi, trava, nagib } = teren;
  for (const m of tijela) {
    if (m.van || (m.vx === 0 && m.vy === 0)) continue;
    if (nagib) { m.vx += nagib[0] * KORAK; m.vy += nagib[1] * KORAK; }
    const v = Math.sqrt(m.vx * m.vx + m.vy * m.vy);
    let k = TRENJE + v * OTPOR;
    if (trava) for (const t of trava) {
      const dx = m.x - t[0], dy = m.y - t[1];
      if (dx * dx + dy * dy < t[2] * t[2]) { k *= TRAVA; break; }
    }
    const n = v - k * KORAK;
    if (n <= 0) { m.vx = 0; m.vy = 0; continue; }
    m.vx *= n / v;
    m.vy *= n / v;
    m.x += m.vx * KORAK;
    m.y += m.vy * KORAK;
    if (m.x < -DALEKO || m.x > DALEKO || m.y < -DALEKO || m.y > DALEKO) { m.vx = 0; m.vy = 0; continue; }
    if (zidovi) for (const z of zidovi) odZida(m, z, s);
  }
  for (let i = 0; i < tijela.length; i++) {
    const a = tijela[i]!;
    if (a.van) continue;
    for (let j = i + 1; j < tijela.length; j++) {
      const b = tijela[j]!;
      if (b.van) continue;
      const dx = b.x - a.x, dy = b.y - a.y, R = a.r + b.r, d2 = dx * dx + dy * dy;
      if (d2 >= R * R || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      const ma = a.r * a.r * a.r, mb = b.r * b.r * b.r, p = (R - d) / (ma + mb);
      a.x -= nx * p * mb; a.y -= ny * p * mb;
      b.x += nx * p * ma; b.y += ny * p * ma;
      const v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (v <= 0) continue;
      const J = ((1 + ODBIJANJE) * v) / (ma + mb);
      a.vx -= J * mb * nx; a.vy -= J * mb * ny;
      b.vx += J * ma * nx; b.vy += J * ma * ny;
      if (s && v > s.staklo) s.staklo = v;
    }
  }
}

function odZida(m: Tijelo, [x1, y1, x2, y2, r]: Zid, s?: Sudar) {
  const ux = x2 - x1, uy = y2 - y1, L = ux * ux + uy * uy;
  let t = L === 0 ? 0 : ((m.x - x1) * ux + (m.y - y1) * uy) / L;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const dx = m.x - (x1 + ux * t), dy = m.y - (y1 + uy * t), R = m.r + r, d2 = dx * dx + dy * dy;
  if (d2 >= R * R || d2 === 0) return;
  const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
  m.x += nx * (R - d); m.y += ny * (R - d);
  const v = m.vx * nx + m.vy * ny;
  if (v >= 0) return;
  m.vx -= (1 + ODBIJANJE_ZIDA) * v * nx; m.vy -= (1 + ODBIJANJE_ZIDA) * v * ny;
  if (s && -v > s.zid) s.zid = -v;
}

export function miruju(tijela: readonly Tijelo[]): boolean {
  for (const m of tijela) if (!m.van && (m.vx !== 0 || m.vy !== 0)) return false;
  return true;
}

/** Odigraj do kraja (za protivnika, provjeru nivoa i testove). Vraća broj koraka. */
export function doKraja(tijela: readonly Tijelo[], teren: Teren, najvise = 4000): number {
  let n = 0;
  while (n < najvise && !miruju(tijela)) { korak(tijela, teren); n++; }
  return n;
}
