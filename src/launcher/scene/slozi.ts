import { C, kocka, zrake } from './dijelovi';
import type { ScenaIgre } from './tip';

/** Block Blast: žuti prasak i složene kocke. Radnja: komad padne, a donji red bljesne i nestane. */
export const slozi: ScenaIgre = {
  redovi: ['Block', 'Blast'],
  a: '#2f5be8',
  b: '#141f6b',
  rub: '#0e1650',
  pozadina: `<path d="M-200 2h400M-200 24h400M-200 46h400M-200 68h400M-200 90h400M${Array.from({ length: 18 }, (_, i) => `${-187 + i * 22}-20v140`).join('M')}" stroke="#fff" stroke-width="1.400" opacity=".09"/><path transform="translate(68 -14) scale(1.180)" fill="#ffb01f" d="M48 8l8 17 17-9-5 19 19 4-15 12 13 14-19 1 1 19-15-11-9 17-6-18-18 7 7-18-18-6 16-11-11-15 19 2-1-19 16 10z"/>`,
  junak: `<g class="r-bb-hrpa">${kocka(44, 86, C.pl)}${kocka(64, 86, C.cr)}${kocka(84, 86, C.cr)}${kocka(84, 66, C.cr)}<g class="r-bb-red">${([[24, C.ze], [44, C.ze], [64, C.na], [84, C.na]] as const).map(([x, b], i) => kocka(x, 106, b, 20, `style="--i:${i}"`)).join('')}</g></g><g class="r-bb-isk">${zrake(64, 112, 14, 40, 14, '#fff3c9', 3)}</g><g transform="rotate(-9 64 40)"><g class="r-bb-pada"><g>${kocka(42, 14, C.lj)}${kocka(62, 14, C.lj)}${kocka(82, 14, C.lj)}${kocka(62, 34, C.lj)}</g></g></g>`,
};
