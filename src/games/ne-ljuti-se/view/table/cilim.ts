import type { Mjesto, Tabla } from '../../logic/table';
import { dvorista, kuce, startovi, X } from './crtez';

const ZLATNA = '#e6a52c', KREM = '#f7e8cb', CRNA = '#241019', ZELENA = '#2f7a5c';
const kvadrat = (m: Mjesto, s: number, a: string) => `<rect x="${X(m[0]) - s}" y="${X(m[1]) - s}" width="${2 * s}" height="${2 * s}" ${a}/>`;
/** Stepenasti romb, osnova bosanskog ćilima: `n` redova od sredine, `u` je veličina čvora. */
const sara = (x: number, y: number, n: number, u: number, boje: readonly string[]) => boje.map((boja, k) => {
  const m = n - k;
  if (m <= 0) return '';
  let d = '';
  for (let i = -m; i <= m; i++) {
    const w = (m - Math.abs(i) + 0.5) * u;
    d += `M${x - w} ${y + (i - 0.5) * u}h${2 * w}v${u}h${-2 * w}z`;
  }
  return `<path d="${d}" fill="${boja}"/>`;
}).join('');
const TIHA = ['#5c1026', '#98294a', '#5c1026'], ZLATNI = [ZLATNA, CRNA, KREM];

export function cilim(t: Tabla): string {
  return '<rect x="-2400" y="-900" width="5700" height="3100" fill="#7d1a34"/>'
    + `<path d="${Array.from({ length: 92 }, (_, i) => `M-2400 ${-994 + i * 26}h5700v12h-5700z`).join('')}" fill="#74172f"/>`
    + `<path d="${Array.from({ length: 130 }, (_, i) => `M${-2400 + i * 44} 1322v64`).join('')}" stroke="${KREM}" stroke-width="9" stroke-linecap="round"/><path d="M-2400 1300H3300V1326H-2400Z" fill="${ZLATNA}"/><path d="M-2400 1300H3300V1308H-2400Z" fill="${CRNA}"/>`
    + [350, 550].flatMap((x) => [350, 450, 550, 750, 850, 950].map((y) => sara(x, y, 3, 17, TIHA))).join('')
    + [250, 650].flatMap((x) => [550, 750].map((y) => sara(x, y, 3, 17, TIHA))).join('')
    + [[300, 60], [600, 60], [300, 1240], [600, 1240], [-10, 480], [910, 480], [-10, 820], [910, 820]].map(([x, y]) => sara(x!, y!, 3, 14, ZLATNI)).join('')
    // isti ćilim ide i pored table na širokom ekranu
    + [-1400, -1050, -700, -350, 1250, 1600, 1950, 2300].flatMap((x) => [250, 650, 1050].map((y) => sara(x, y, 5, 22, [ZLATNA, CRNA, KREM, '#98294a', CRNA]))).join('')
    + dvorista(t, 14, 0.42)
    + t.put.map((m) => kvadrat(m, 50, `fill="${CRNA}"`)).join('')
    + t.put.map((m, p) => (t.sigurna!.includes(p)
      ? kvadrat(m, 44, `fill="${ZLATNA}"`) + sara(X(m[0]), X(m[1]), 4, 9, [CRNA, KREM, ZELENA, KREM, CRNA])
      : kvadrat(m, 44, `fill="${KREM}"`) + `<path d="M${X(m[0]) - 30} ${X(m[1])}h60M${X(m[0])} ${X(m[1]) - 30}v60" stroke="#e4cfa4" stroke-width="10"/>`)).join('')
    + startovi(t, '<rect x="-46" y="-46" width="92" height="92" fill="var(--b)"/>')
    + kuce(t, (m) => kvadrat(m, 42, `fill="${CRNA}"`) + kvadrat(m, 37, 'fill="var(--b)"') + kvadrat(m, 22, 'fill="var(--s)"'));
}
