import { STRANE, type Mjesto, type Tabla } from '../../logic/table';
import { dvorista, krug, kuce, linija, startovi, ugao, X } from './crtez';

const OBALA = 'M95 78H805Q838 78 838 112V1188Q838 1222 805 1222H95Q62 1222 62 1188V112Q62 78 95 78Z';
const talas = ([x, y]: readonly number[]) => `<path d="M${x} ${y}q14-14 28 0t28 0 28 0" fill="none" stroke="#bff0ef" stroke-width="7" stroke-linecap="round"/>`;
const lokvanj = ([x, y, r]: readonly number[]) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0 0 26-14A30 30 0 1 0 28 10Z" fill="#3aa35c"/><circle cx="-8" cy="-4" r="8" fill="#ff9cc0"/></g>`;

/** Isprekidana crta od polja s čamcem do mjesta gdje izlazi. */
function plovidba(a: Mjesto, b: Mjesto): string {
  const na = (t: number): Mjesto => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], vrh = na(0.84);
  return linija([na(0.13), vrh], 'stroke="#fff" stroke-width="11" stroke-dasharray="2 24"', '')
    + `<g transform="translate(${X(vrh[0])} ${X(vrh[1])}) rotate(${ugao(a, b)})"><path d="M-16-19 8 0-16 19" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></g>`;
}
/** Kuća je mol od dasaka. */
function mol(l: readonly Mjesto[]): string {
  const x = l.map((m) => X(m[0])), y = l.map((m) => X(m[1])), x0 = Math.min(...x) - 50, x1 = Math.max(...x) + 50, y0 = Math.min(...y) - 50, y1 = Math.max(...y) + 50;
  let daske = '';
  if (y1 - y0 > x1 - x0) for (let d = y0 + 33; d < y1 - 9; d += 33) daske += `M${x0} ${d}H${x1}`;
  else for (let d = x0 + 33; d < x1 - 9; d += 33) daske += `M${d} ${y0}V${y1}`;
  const ploca = (dx: number, dy: number, a: string) => `<rect x="${x0 + dx}" y="${y0 + dy}" width="${x1 - x0}" height="${y1 - y0}" rx="8" ${a}/>`;
  return `${ploca(7, 12, 'fill="#07566a" opacity=".5"')}${ploca(0, 0, 'fill="#c98a4b"')}<path d="${daske}" stroke="#9a6230" stroke-width="5"/>`;
}

export function jezero(t: Tabla): string {
  const pristan = (p: number) => t.prevoz!.polja[p];
  return '<rect x="-2400" y="-900" width="5700" height="3100" fill="#6db35a"/><rect x="-52" y="-52" width="1004" height="1404" rx="96" fill="#8cc873"/>'
    + linija(t.put, 'stroke="#e2bd7c" stroke-width="112"') + linija(t.put, 'stroke="#f6dfae" stroke-width="96"')
    + `<path d="${OBALA}" fill="#f6dfae"/><path d="M118 100H782Q816 100 816 134V1166Q816 1200 782 1200H118Q84 1200 84 1166V134Q84 100 118 100Z" fill="#d8f6f4"/><path d="M130 110H770Q806 110 806 146V1154Q806 1190 770 1190H130Q94 1190 94 1154V146Q94 110 130 110Z" fill="#23b3c4"/>`
    + '<path d="M200 330Q330 180 520 210T740 420Q800 640 700 860T400 1110Q190 1080 160 850T200 330Z" fill="#159aaf"/><path d="M330 480Q440 380 560 450T640 700Q600 880 460 900T290 760Q250 600 330 480Z" fill="#0d8199"/>'
    + [[480, 640], [620, 800], [330, 640], [250, 200], [560, 1120]].map(talas).join('')
    + [[700, 1140, 0], [180, 140, 40], [470, 760, 200], [280, 860, 90]].map(lokvanj).join('')
    + STRANE.map((s) => plovidba(t.put[s * 10 + 2]!, t.put[(s * 10 + 8) % 40]!)).join('')
    + t.kuca.map(mol).join('')
    + dvorista(t, 26)
    + t.put.map((m, p) => krug(m, 40, `fill="${pristan(p) ? '#0d8199' : '#d2a65e'}"`) + krug(m, 32, 'fill="#fffaf0"')
      + (pristan(p) ? `<path transform="translate(${X(m[0])} ${X(m[1])})" d="M0-17V17M-14 5Q-13 17 0 18 13 17 14 5M-8-8H8" fill="none" stroke="#0d8199" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>` : '')).join('')
    + startovi(t, '<circle r="46" fill="var(--b)"/>')
    + kuce(t, (m) => krug(m, 39, 'fill="var(--b)"') + krug(m, 26, 'fill="var(--s)"'));
}
