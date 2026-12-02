/**
 * Crtanje table iz nivoa i stanja (SVG kao tekst, 1 polje = 100 jedinica). Blok se crta oko
 * svog ishodišta, pa ga prevlačenje pomjera samo promjenom `transform`.
 */
import { doorColor, isOpen } from '../logic/game';
import { OUT } from '../logic/level';
import type { Level, Pos, State } from '../logic/types';
import { bell, line, mid, mix, outline, path, sign } from './art';
import type { World } from './themes';

/** Prostor oko table za okvir i vrata. */
export const MARGIN = 68;
export const viewBox = (l: Level) => `${-MARGIN} ${-MARGIN} ${l.cols * 100 + 2 * MARGIN} ${l.rows * 100 + 2 * MARGIN}`;
export const boardSize = (l: Level): [number, number] => [l.cols * 100 + 2 * MARGIN, l.rows * 100 + 2 * MARGIN];

const isFloor = (l: Level, r: number, c: number) => r >= 0 && c >= 0 && r < l.rows && c < l.cols && l.floor[r * l.cols + c];
const bells = (l: Level) => new Set(l.barriers.flatMap((b) => ('block' in b.opens ? [b.opens.block] : [])));

export function floorSvg(l: Level, s: State, w: World): string {
  let all = '', fill = '', deco = '';
  for (let r = 0; r < l.rows; r++) for (let c = 0; c < l.cols; c++) {
    const cell = `M${c * 100} ${r * 100}h100v100h-100Z`;
    if (!isFloor(l, r, c)) {
      // uzak usjek između dva dijela poda popunjava okvir
      if ((isFloor(l, r - 1, c) && isFloor(l, r + 1, c)) || (isFloor(l, r, c - 1) && isFloor(l, r, c + 1))) fill += cell;
      continue;
    }
    all += cell;
    deco += w.floor(c * 100, r * 100, r, c);
  }
  const clip = `be-floor-${l.id}`;
  let out = `<g stroke-linejoin="round">${path(all + fill, w.rimEdge, `stroke="${w.rimEdge}" stroke-width="84" transform="translate(0 11)"`)}${path(all + fill, w.rim, `stroke="${w.rim}" stroke-width="84"`)}`;
  if (w.rimTex) out += path(all + fill, `url(#${w.rimTex})`, `stroke="url(#${w.rimTex})" stroke-width="84"`);
  out += line(all, w.rimLine, 13) + '</g>' + path(all, w.ground, `stroke="${w.ground}" stroke-width="1"`);
  out += `<clipPath id="${clip}"><path d="${all}"/></clipPath><g clip-path="url(#${clip})">${deco}</g>`;
  if (l.paint) {
    // ravna mrlja s kapljicama, bez materijala bloka, da se s njim ne zamijeni
    const { color, cells } = l.paint, c = w.K[color].c;
    let blob = line('M' + cells.map((q) => mid(q).join(' ')).join('L'), c, 56, 'stroke-linecap="round"');
    for (const q of cells) blob += [[-17, -14, 25], [16, -18, 22], [20, 14, 24], [-15, 18, 23], [-38, 5, 8], [39, -6, 7], [3, 41, 6]].map(([dx, dy, rad]) => `<circle cx="${mid(q)[0] + dx}" cy="${mid(q)[1] + dy}" r="${rad}" fill="${c}"/>`).join('');
    out += `<g opacity=".78">${blob}</g>` + cells.map((q) => sign(color, ...mid(q), 40, w.K[color].ink)).join('');
  }
  // šine: koliko se blok najdalje može kretati po praznoj tabli
  l.blocks.forEach((b, i) => {
    const p = s.pos[i];
    if (!b.axis || !p) return;
    const v = b.axis === 'v', cells = b.shape.map(([r, c]) => [p[0] + r, p[1] + c] as Pos);
    const fits = (d: number) => cells.every(([r, c]) => isFloor(l, r + (v ? d : 0), c + (v ? 0 : d)));
    let lo = 0, hi = 0;
    while (fits(lo - 1)) lo--;
    while (fits(hi + 1)) hi++;
    const main = cells.map((q) => q[v ? 0 : 1]), side = cells.map((q) => q[v ? 1 : 0]);
    const m0 = (Math.min(...main) + lo) * 100 + 6, m1 = (Math.max(...main) + hi + 1) * 100 - 6, s0 = Math.min(...side) * 100 + 10, s1 = Math.max(...side) * 100 + 90;
    const seg = (x1: number, y1: number, x2: number, y2: number, t: number) => line(v ? `M${y1} ${x1}L${y2} ${x2}` : `M${x1} ${y1}L${x2} ${y2}`, w.rail, t, 'stroke-linecap="round"');
    out += '<g opacity=".8">' + seg(m0, s0, m1, s0, 6) + seg(m0, s1, m1, s1, 6);
    for (let m = m0 + 19; m < m1; m += 25) out += seg(m, s0, m, s1, 3);
    out += '</g>';
  });
  return out;
}

/** Blok oko ishodišta oblika; pozicija ide u `transform` grupe. */
export function blockSvg(l: Level, s: State, i: number, w: World): string {
  const b = l.blocks[i], cells = b.shape, color = s.colors[i], K = w.K[color], last = cells[cells.length - 1];
  const rs = cells.map((p) => p[0]), cs = cells.map((p) => p[1]);
  const top = Math.min(...rs) * 100, bot = Math.max(...rs) * 100 + 100, left = Math.min(...cs) * 100, right = Math.max(...cs) * 100 + 100;
  let out = w.block(cells, K, cells.filter((p) => p !== last)) + sign(color, ...mid(last), cells.length === 1 || b.axis ? 44 : 54, K.ink);
  if (b.axis) {
    const h = b.axis === 'h';
    const knob = (x: number, y: number) => `<rect x="${x - (h ? 12 : 6)}" y="${y - (h ? 6 : 12)}" width="${h ? 24 : 12}" height="${h ? 12 : 24}" rx="4" fill="${w.rail}" stroke="#fff" stroke-width="2.5"/>`;
    const ch = (x: number, y: number, a: number) => `<g transform="translate(${x} ${y}) rotate(${a})">${line('M-5-10 5 0-5 10', '#fffdf6', 11, 'stroke-linecap="round" stroke-linejoin="round"')}${line('M-5-10 5 0-5 10', '#241d18', 6, 'stroke-linecap="round" stroke-linejoin="round"')}</g>`;
    const my = (top + bot) / 2, mx = (left + right) / 2;
    out += h ? [left + 32, right - 32].map((x) => knob(x, top + 5) + knob(x, bot - 5)).join('') + ch(left + 17, my, 180) + ch(right - 17, my, 0)
      : [top + 32, bot - 32].map((y) => knob(left + 5, y) + knob(right - 5, y)).join('') + ch(mx, top + 17, -90) + ch(mx, bot - 17, 90);
  }
  if (bells(l).has(b.id)) {
    const p = [...cells].sort((a, c) => c[1] - a[1] || a[0] - c[0])[0];
    out += bell(p[1] * 100 + 76, p[0] * 100 + 25, 22);
  }
  return out;
}

export function wallsSvg(l: Level, s: State, w: World): string {
  return l.barriers.filter((b) => !isOpen(l, s, b)).map((b) => {
    const cells = b.cells, K = w.wallK, n = cells.length;
    const mx = cells.reduce((t, p) => t + mid(p)[0], 0) / n, my = cells.reduce((t, p) => t + mid(p)[1], 0) / n;
    const dist = (p: Pos) => Math.hypot(mid(p)[0] - mx, mid(p)[1] - my);
    const near = [...cells].sort((a, c) => dist(a) - dist(c))[0], square = n === 4 && cells.every((p) => Math.abs(dist(p) - dist(near)) < 1);
    const [x, y] = square ? [mx, my] : mid(near);
    let out = `<g class="be-wall" data-id="${b.id}">`;
    if ('after' in b.opens) {
      const d = outline(cells, 4, 6), left = b.opens.after - s.pos.filter((p) => !p).length;
      out += path(d, '#000', 'opacity=".35" transform="translate(0 6)"') + path(d, K.c) + (w.rimTex ? path(d, `url(#${w.rimTex})`) : '') + line(d, K.ink, 5);
      out += `<circle cx="${x}" cy="${y}" r="33" fill="#fffdf6" stroke="#241d18" stroke-width="5"/><text x="${x}" y="${y + 17}" text-anchor="middle" font-size="50" font-weight="800" fill="#241d18" font-family="inherit">${left}</text>`;
    } else {
      out += cells.map(([r, c]) => {
        const X = c * 100, Y = r * 100;
        return [14, 42, 70].map((dx) => `<rect x="${X + dx}" y="${Y + 3}" width="16" height="94" rx="4" fill="${K.c}" stroke="${K.ink}" stroke-width="4"/>`).join('')
          + `<rect x="${X}" y="${Y + 22}" width="100" height="11" fill="${K.ink}"/><rect x="${X}" y="${Y + 67}" width="100" height="11" fill="${K.ink}"/>`;
      }).join('') + bell(x, y, 31);
    }
    return out + '</g>';
  }).join('');
}

/** Vrata; `glow` = blok koji se vuče može kroz njih. */
export function doorSvg(l: Level, s: State, i: number, w: World, glow = false): string {
  const d = l.doors[i], [r, c] = d.cells[0], L = d.cells.length * 100, col = doorColor(l, s, i);
  const at = { up: [c * 100, r * 100, 0], down: [c * 100 + L, r * 100 + 100, 180], left: [c * 100, r * 100 + L, -90], right: [c * 100 + 100, r * 100, 90] }[d.side];
  const badge = (color: typeof col, x: number, rad: number) => `<g transform="translate(${x} -29) rotate(${-at[2]})"><circle r="${rad}" fill="${mix(w.K[color].c, '#ffffff', 0.72)}" stroke="#241d18" stroke-width="4"/>${sign(color, 0, 0, rad * 1.5, w.K[color].ink)}</g>`;
  let out = `<g class="be-door" data-door="${i}" transform="translate(${at[0]} ${at[1]}) rotate(${at[2]})">`;
  if (glow) out += `<rect class="be-door-glow" x="-8" y="-72" width="${L + 16}" height="84" rx="20" fill="#fff6a8"/>`;
  out += w.door(L, w.K[col]);
  if (d.colors.length > 1) {
    const next = d.colors[(s.doorTurn[i] + 1) % d.colors.length];
    const f = d.side === 'down' || d.side === 'left' ? -1 : 1, m = L / 2, arrow = `M${m + f * 8} -38l${f * 9} 9l${-f * 9} 9`;
    out += badge(col, m - f * 32, 28) + badge(next, m + f * 52, 20);
    out += line(arrow, '#fffdf6', 11, 'stroke-linecap="round" stroke-linejoin="round"') + line(arrow, '#241d18', 6, 'stroke-linecap="round" stroke-linejoin="round"');
  } else out += badge(col, L / 2, 28);
  return out + '</g>';
}

/** Smjer prema van za vrata (red, kolona). */
export const outward = (l: Level, door: number): Pos => OUT[l.doors[door].side];
