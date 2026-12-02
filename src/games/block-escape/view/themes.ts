/**
 * Pet dizajna prijedloga „Putovanje“, po jedan na svakih 20 nivoa (vrt, luka, čaršija, led,
 * svemir). Prenešeno iz odobrenog mockupa `mockups/block-escape.html`.
 */
import { COLORS, type ColorId, type Pos } from '../logic/types';
import { bevel, circ, clipTo, corners, flower, line, mix, outline, path, per, rect, shade, times } from './art';

export interface Tones { c: string; hi: string; lo: string; ink: string; eye: string; yarn: string }

/** Boje ekrana: [pozadina, tekst, dugme, linija]. */
export type Page = [string, string, string, string];

export interface World {
  name: string;
  /** Kratko ime za sliku na mapi i čitač ekrana. */
  emblem: string;
  page: { light: Page; dark: Page };
  main: string;
  rim: string;
  rimEdge: string;
  rimLine: string;
  rimTex?: string;
  ground: string;
  rail: string;
  floor(x: number, y: number, r: number, c: number): string;
  /** Blok: `rest` = polja bez znaka boje (za ukrase). */
  block(cells: readonly Pos[], K: Tones, rest: readonly Pos[]): string;
  /** Gornja vrata: x od 0 do L, y od -62 do 4. */
  door(L: number, K: Tones): string;
  K: Record<ColorId, Tones>;
  wallK: Tones;
}

const tones = (c: string, pale = false, bright = false): Tones => ({
  c, hi: mix(c, '#ffffff', 0.45), lo: mix(c, '#000000', 0.3), ink: mix(c, '#000000', 0.78),
  eye: bright ? '#b87514' : '#ffe58a', yarn: pale ? '#b79767' : mix(c, '#fff1cf', 0.82),
});

type Raw = Omit<World, 'K' | 'wallK'> & { colors: string[]; wall: string };

const RAW: Raw[] = [
  {
    name: 'Vrt', emblem: 'vrt', colors: ['#e23d55', '#f48a32', '#f8cf39', '#9bd13c', '#36c0a5', '#4b7df0', '#a65bdb', '#fff8ea'],
    page: { light: ['#dff0f4', '#1d3d2c', '#ffffff', '#93bda1'], dark: ['#13251c', '#e9f6e6', '#213a2c', '#4a6f58'] }, main: '#27703f',
    rim: '#c9bfae', rimEdge: '#81786a', rimLine: '#ece5d8', rimTex: 'be-stone', ground: '#7fb355', rail: '#5d4029', wall: '#8a8178',
    floor: (x, y, r, c) => ((r + c) % 2 ? rect(x, y, 100, 100, 0, '#8cc060') : '') + line(`M${x + 30} ${y + 62}l-5-12m5 12l5-14M${x + 70} ${y + 36}l-4-10m4 10l5-11`, '#5b8f3b', 3, 'stroke-linecap="round"'),
    block: (s, K, rest) => {
      const d = outline(s, 5, 20), bed = mix(K.lo, '#2c5a2e', 0.5);
      return shade(d, 5, 0.3) + path(d, '#6d4528') + path(outline(s, 12, 14), bed)
        + per(rest, (x, y) => [[29, 29], [71, 28], [50, 51], [28, 73], [72, 72]].map(([a, b]) => flower(x + a, y + b, K.c, K.eye)).join(''))
        + per(s.filter((p) => !rest.includes(p)), (x, y) => rect(x + 18, y + 18, 64, 64, 14, K.hi, `stroke="${K.c}" stroke-width="6"`));
    },
    door: (L, K) => times(Math.round(L / 25), (i) => path(`M${i * 25 + 2} 2V-48l10.5-12 10.5 12V2Z`, K.c, `stroke="${K.lo}" stroke-width="3"`)) + rect(0, -46, L, 9, 3, K.lo) + rect(0, -16, L, 9, 3, K.lo),
  },
  {
    name: 'Luka', emblem: 'luka', colors: ['#d8423f', '#ee8a3c', '#f4c846', '#69a84a', '#28b39b', '#2f5fb8', '#8c5fb5', '#f5eee0'],
    page: { light: ['#fbead2', '#17384a', '#fffaf0', '#d0ad7d'], dark: ['#0e2230', '#e8f5f8', '#1a3646', '#3f6577'] }, main: '#b8402f',
    rim: '#a5774c', rimEdge: '#5c3c21', rimLine: '#d6aa78', rimTex: 'be-planks', ground: '#4bb3c5', rail: '#f7eed6', wall: '#77818a',
    floor: (x, y, r, c) => line(`M${x + 14 + (r % 2) * 20} ${y + 36}q12-10 24 0t24 0M${x + 40 - (c % 2) * 20} ${y + 74}q10-8 20 0t20 0`, '#86d3dd', 4, 'stroke-linecap="round"'),
    block: (s, K) => {
      const d = outline(s, 8, 12);
      return line(outline(s, 5, 15), '#e7fbfb', 8, 'opacity=".75"') + path(d, K.c) + path(d, 'url(#be-planks)') + line(outline(s, 12, 9), '#6a4324', 7) + line(outline(s, 12, 9), '#f0d6a0', 5, 'stroke-dasharray="9 4"')
        + corners(s, 17).map((p) => circ(p.x, p.y, 7, '#fff4d8', 'stroke="#5c3c21" stroke-width="3"')).join('');
    },
    door: (L, K) => rect(2, -58, L - 4, 60, 22, '#fffaf0', `stroke="${K.lo}" stroke-width="5"`) + clipTo(`M24-56H${L - 24}Q${L - 5}-56 ${L - 5}-36V-20Q${L - 5} 0 ${L - 24} 0H24Q5 0 5-20V-36Q5-56 24-56Z`, times(Math.round(L / 50) + 1, (i) => path(`M${i * 50 - 14}-60h28v66h-28Z`, K.c))),
  },
  {
    name: 'Čaršija', emblem: 'carsija', colors: ['#a92c36', '#d6702f', '#dfa92f', '#657f36', '#2c8580', '#28528d', '#713f77', '#efe2c7'],
    page: { light: ['#f5dfbd', '#402218', '#fff4df', '#c99d6b'], dark: ['#271912', '#f8e6cd', '#3c291f', '#75533c'] }, main: '#8c2f2a',
    rim: '#d9b683', rimEdge: '#8c6439', rimLine: '#f4dcb3', rimTex: 'be-stone', ground: '#8f877d', rail: '#402a20', wall: '#6b5547',
    floor: (x, y, r, c) => [[4, 5, 42, 40], [52, 3, 44, 34], [3, 52, 34, 43], [43, 43, 53, 52]].map(([a, b, w, h], i) => rect(x + a, y + b, w, h, 14, ['#aba296', '#b5ada1', '#a1988c'][(r + c + i) % 3])).join(''),
    block: (s, K, rest) => {
      const d = outline(s, 5, 3);
      return shade(d, 5, 0.3) + path(d, K.c) + line(outline(s, 12), K.yarn, 5) + line(outline(s, 20), K.yarn, 5, 'stroke-dasharray="5 6"')
        + per(rest, (x, y) => path(`M${x + 50} ${y + 26}l24 24-24 24-24-24Z`, K.yarn) + path(`M${x + 50} ${y + 36}l14 14-14 14-14-14Z`, K.lo) + path(`M${x + 50} ${y + 44}l6 6-6 6-6-6Z`, K.yarn))
        + per(s.filter((p) => !rest.includes(p)), (x, y) => rect(x + 24, y + 24, 52, 52, 2, K.yarn));
    },
    door: (L, K) => rect(2, -60, L - 4, 64, 3, K.c) + times(Math.round(L / 50), (i) => path(`M${i * 50 + 9} 4V-24Q${i * 50 + 9}-40 ${i * 50 + 25}-50Q${i * 50 + 41}-40 ${i * 50 + 41}-24V4Z`, K.ink, 'opacity=".5"')) + rect(2, -60, L - 4, 7, 0, K.yarn),
  },
  {
    name: 'Led', emblem: 'led', colors: ['#e85a73', '#f79a58', '#f7d45c', '#75c46b', '#3cc9bd', '#4f93ee', '#a57be8', '#f4fbff'],
    page: { light: ['#e5f3fb', '#14324c', '#ffffff', '#9bc3dc'], dark: ['#0c1d2e', '#e8f6ff', '#17324a', '#416681'] }, main: '#17659a',
    rim: '#bddcec', rimEdge: '#6f9db8', rimLine: '#ffffff', ground: '#17557c', rail: '#bfe4f5', wall: '#7e99ab',
    floor: (x, y, r, c) => line(`M${x + 20} ${y + 30 + (c % 2) * 24}h34M${x + 50} ${y + 76 - (r % 2) * 14}h28`, '#2f7ba5', 4, 'stroke-linecap="round"'),
    block: (s, K, rest) => {
      const d = outline(s, 6, 25, 'cut');
      return path(d, mix(K.lo, '#0d3c5c', 0.35), 'transform="translate(0 9)"') + path(d, K.c) + clipTo(d, bevel(s, 6, 19, 1.1) + per(rest, (x, y) => line(`M${x + 24} ${y + 30}l22 14 8 26 24 10M${x + 46} ${y + 44}l26-14`, '#fff', 4, 'opacity=".75" stroke-linejoin="round"')))
        + line(d, '#f5fcff', 6, 'stroke-linejoin="round"');
    },
    door: (L, K) => path(`M16-56H${L - 16}L${L - 3}-40V4H3V-40Z`, K.c, `stroke="${K.lo}" stroke-width="4"`) + path(`M6-42Q14-64 34-58Q${L / 2}-68 ${L - 34}-58Q${L - 14}-64 ${L - 6}-42L${L - 22}-47 ${L - 34}-40 ${L - 50}-47H50L36-40 22-47Z`, '#fff'),
  },
  {
    name: 'Svemir', emblem: 'svemir', colors: ['#e34b55', '#f28a3c', '#f2c83e', '#6dbb4f', '#2bb8b0', '#4683e6', '#9664df', '#e9eef5'],
    page: { light: ['#e5e6ee', '#1c2233', '#ffffff', '#a6adbf'], dark: ['#080b14', '#edf2ff', '#1a2030', '#465069'] }, main: '#c2410c',
    rim: '#aeb7c6', rimEdge: '#5b6577', rimLine: '#e9edf4', rimTex: 'be-stone', ground: '#0c1020', rail: '#8fa2c4', wall: '#5f6a7d',
    floor: (x, y, r, c) => [[23, 31, 2.6], [71, 18, 1.8], [58, 69, 3.2], [16, 82, 1.6], [86, 88, 2]].map(([a, b, q], i) => circ(x + ((a + r * 17) % 96), y + ((b + c * 23) % 96), q, i % 3 ? '#dfe8ff' : '#ffd79a')).join(''),
    block: (s, K, rest) => {
      const d = outline(s, 5, 18, 'cut'), inner = outline(s, 13, 13, 'cut');
      return path(d, '#4b566a', 'transform="translate(0 6)"') + path(d, '#dbe2ec') + path(inner, K.c) + clipTo(inner, per(s, (x, y) => line(`M${x} ${y}h100v100`, K.lo, 4)))
        + per(rest, (x, y) => rect(x + 27, y + 31, 46, 38, 3, '#1b3566', 'stroke="#dbe2ec" stroke-width="5"') + line(`M${x + 42} ${y + 33}v34M${x + 58} ${y + 33}v34M${x + 29} ${y + 50}h42`, '#7fb4ea', 2.5))
        + line(inner, K.hi, 2.5);
    },
    door: (L, K) => rect(2, -60, L - 4, 64, 6, '#4b566a') + rect(8, -54, L - 16, 52, 3, K.c) + rect(8, -54, 22, 52, 2, 'url(#be-hazard)') + rect(L - 30, -54, 22, 52, 2, 'url(#be-hazard)'),
  },
];

export const WORLD_DESIGNS: World[] = RAW.map(({ colors, wall, ...w }) => ({
  ...w,
  K: Object.fromEntries(COLORS.map((n, i) => [n, tones(colors[i], n === 'bijela', n === 'bijela' || n === 'zuta')])) as Record<ColorId, Tones>,
  wallK: tones(wall),
}));
