import { zrake } from './dijelovi';
import type { ScenaIgre } from './tip';

const MOZAK = `<path d="M47 26C40 22 31 25 30 31 23 32 19 40 22 46 17 51 19 60 25 62 25 69 33 73 39 70 42 74 47 73 47 70ZM49 26C56 22 65 25 66 31 73 32 77 40 74 46 79 51 77 60 71 62 71 69 63 73 57 70 54 74 49 73 49 70Z" fill="#ff8fb1"/><path d="M66 31C73 32 77 40 74 46 79 51 77 60 71 62 71 69 63 73 57 70 54 74 49 73 49 70V64C60 68 68 58 68 48 68 40 68 36 62 27Z" fill="#c93f73" opacity=".3"/><path d="M30 31C34 34 33 38 37 40M22 46C27 46 30 50 34 49M25 62C29 59 33 61 35 58M42 33C38 40 44 44 40 50 37 54 42 58 39 64M66 31C62 34 63 38 59 40M74 46C69 46 66 50 62 49M71 62C67 59 63 61 61 58M54 33C58 40 52 44 56 50 59 54 54 58 57 64" fill="none" stroke="#d8487a" stroke-width="2.4" stroke-linecap="round"/><path d="M30 38l3.500-5M63 33l4 4.500" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".75"/>`;

const slovo = (x: number, y: number, u: number, c: string, i: number) =>
  `<g transform="rotate(${u} ${x + 13} ${y + 13})"><g class="r-sl-slovo" style="--i:${i}"><rect x="${x}" y="${y + 3.5}" width="27" height="27" rx="6" fill="#b78a52"/><rect x="${x}" y="${y}" width="27" height="27" rx="6" fill="#fff1d6"/><path d="M${x + 5} ${y + 1.6}h17" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/><text x="${x + 13.5}" y="${y + 20.6}" font-size="21" font-weight="900" text-anchor="middle" fill="#5b1f9a">${c}</text></g></g>`;

/** Slagalica: mozak i pločice L-A-S. Radnja: mozak poskoči, slova se okrenu. */
export const sestoboj: ScenaIgre = {
  a: '#a03cf0',
  b: '#43127a',
  rub: '#320c5e',
  pozadina: `<circle cx="126" cy="36" r="62" fill="#ff8fb1" opacity=".16"/><circle cx="126" cy="36" r="42" fill="#ffd23f" opacity=".16"/><g fill="#fff" opacity=".12" font-weight="900" font-size="24"><text x="-90" y="50">Ž</text><text x="-50" y="98">7</text><text x="-14" y="62">Š</text><text x="22" y="72">+</text><text x="52" y="60">?</text><text x="4" y="104">12</text><text x="70" y="26">Đ</text></g>`,
  junak: `<g class="r-sl-isk">${zrake(66, 38, 34, 50, 12, '#ffd66b', 3)}</g><g transform="translate(66 38) scale(1.180) translate(-48 -49)"><g class="r-sl-mozak">${MOZAK}</g></g>${slovo(19, 72, -10, 'L', 0)}${slovo(46, 88, 5, 'A', 1)}${slovo(74, 77, 11, 'S', 2)}`,
};
