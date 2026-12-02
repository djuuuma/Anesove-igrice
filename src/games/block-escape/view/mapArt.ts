/**
 * Crteži mape putovanja (odobren mockup `mockups/block-escape-mapa.html`). Svaki crtež je par
 * [dnevni crtež, svjetla koja se vide noću].
 */
import { circ, ell, flower, line, path, rect, times } from './art';

export type Art = [string, string];
const pair = (a: string | Art): Art => (Array.isArray(a) ? a : [a, '']);
export const join = (...arts: (string | Art)[]): Art => arts.map(pair).reduce<Art>((s, a) => [s[0] + a[0], s[1] + a[1]], ['', '']);
export const put = (x: number, y: number, s: number, art: string | Art): Art =>
  pair(art).map((g) => (g ? `<g transform="translate(${x} ${y}) scale(${s})">${g}</g>` : '')) as Art;

const shadow = (rx: number, x = 0) => ell(x, 1, rx, rx * 0.16, '#0d2433', 'opacity=".22"');
const halo = (x: number, y: number, r: number, c = '#ffd57a') => circ(x, y, r * 2.4, c, 'opacity=".16"') + circ(x, y, r * 1.5, c, 'opacity=".25"');
const win = (x: number, y: number, w = 10, h = 13): Art => [rect(x, y, w, h, 2, '#47788f', 'stroke="#fff6e2" stroke-width="2"'), halo(x + w / 2, y + h / 2, 9) + rect(x, y, w, h, 2, '#ffe08a')];
const dk = (c: string, t: number) => {
  const v = [1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - t)).toString(16).padStart(2, '0'));
  return '#' + v.join('');
};
const lt = (c: string, t: number) => {
  const v = [1, 3, 5].map((i) => { const n = parseInt(c.slice(i, i + 2), 16); return Math.round(n + (255 - n) * t).toString(16).padStart(2, '0'); });
  return '#' + v.join('');
};

const tree = (c = '#3d8f4c', fruit = '') => shadow(24) + rect(-5, -30, 10, 31, 3, '#7a4d2c') + circ(-15, -42, 18, dk(c, 0.14)) + circ(15, -42, 18, dk(c, 0.08)) + circ(0, -57, 22, c) + circ(-7, -62, 9, lt(c, 0.25))
  + (fruit ? [[-18, -40], [12, -36], [2, -55], [17, -50], [-6, -70]].map(([x, y]) => circ(x, y, 4, fruit)).join('') : '');
const pine = () => shadow(22) + rect(-4, -14, 8, 15, 2, '#6b4a35') + [[0, 30], [-20, 25], [-39, 19]].map(([y, w]) => path(`M0 ${y - 48}L${w} ${y - 10}H${-w}Z`, '#3c7b7c') + path(`M0 ${y - 48}L${w * 0.55} ${y - 27}l-7 4-7-5-8 5-7-4-6 1Z`, '#fff')).join('');
const house = (wall: string, roof: string, w = 34, h = 44): Art => join(shadow(w + 8), rect(-w, -h, 2 * w, h, 2, wall), rect(-w, -7, 2 * w, 7, 0, dk(wall, 0.16)), path(`M${-w - 8} ${-h}L${-w * 0.45} ${-h - 27}H${w * 0.45}L${w + 8} ${-h}Z`, roof), line(`M${-w} ${-h - 9}H${w}M${-w * 0.7} ${-h - 18}H${w * 0.7}`, dk(roof, 0.22), 2), rect(-6, -22, 12, 22, 5, '#70452c'), win(-w + 7, -h + 10), win(w - 17, -h + 10));
const boat = (hull: string, sail: string) => `<g class="be-bob">${ell(0, 2, 38, 5, '#d7f7fa', 'opacity=".8"')}${line('M0-6V-74', '#6d4428', 4)}${path('M4-72Q40-42 34-17H4Z', sail)}${path('M-4-62Q-29-38-26-17H-4Z', '#fffaf0')}${path('M-38-13H38L26 3H-25Z', hull)}${line('M-34-9H34', '#fff3d8', 3)}</g>`;
const buoy = (c: string): Art => [`<g class="be-bob">${ell(0, 1, 14, 3, '#d7f7fa')}${path('M-10 0L-5-24H5L10 0Z', c)}${path('M-7.5-12L-6-19H6L7.5-12Z', '#fff')}${circ(0, -27, 4, '#ffd54a')}</g>`, halo(0, -27, 8) + circ(0, -27, 4, '#fff0a8')];
const lantern = (): Art => [shadow(6) + line('M0 0V-40', '#3c2b24', 4) + rect(-6, -54, 12, 15, 3, '#3c2b24') + rect(-3, -51, 6, 9, 1, '#ffd98a'), halo(0, -46, 17) + rect(-4, -52, 8, 11, 2, '#fff0a8')];
const penguin = () => shadow(10) + ell(0, -15, 10, 16, '#24364a') + ell(0, -12, 6.5, 12, '#fff') + circ(0, -28, 8, '#24364a') + circ(-3, -29, 1.8, '#fff') + circ(3, -29, 1.8, '#fff') + path('M-3-26h6l-3 5Z', '#f5a13c') + path('M-9 0h7l-3-4ZM2 0h7l-4-4Z', '#f5a13c');
export const dome = (r: number, c: string) => path(`M${-r} 0A${r} ${r} 0 0 1 ${r} 0Z`, c) + path(`M${-r * 0.7}-3A${r * 0.8} ${r * 0.85} 0 0 1 ${-r * 0.1} ${-r * 0.85}`, 'none', 'stroke="#fff" stroke-width="3" opacity=".4"') + line(`M0 ${-r}v-10`, '#b88a2c', 3) + circ(0, -r - 11, 3, '#e2b64a');

/** Šest crteža po svijetu, naizmjenično lijevo i desno od staze. */
export const ART: Art[][] = [
  [ // Vrt
    join(shadow(72), path('M-64 0V-54L0-96 64-54V0Z', '#d9f5ef'), [-42, -20, 24, 46].map((x, i) => line(`M${x} 0v${-20 - i * 4}`, '#38834a', 4) + circ(x, -24 - i * 4, 11, ['#e85a73', '#f7c83f', '#9b6bd8', '#f08a3c'][i])).join(''), line('M-64 0V-54L0-96 64-54V0ZM-64-54H64M-32 0V-75M0 0V-96M32 0V-75M-64-27H64', '#ffffff', 4, 'stroke-linejoin="round"'), path('M-58-52L-5-87v12l-40 27Z', '#fff', 'opacity=".5"'), ['', path('M-62-2V-53L0-93 62-53V-2Z', '#ffe9a0', 'opacity=".4"') + halo(0, -44, 30)]),
    join(put(-44, -14, 1, tree('#4b9b48', '#e23d45')), put(42, -22, 1.05, tree('#3d8f4c', '#f6a13a')), put(2, 2, 1.2, tree('#5fae50', '#e23d45'))),
    join(ell(0, -36, 78, 42, '#6aa147'), ell(0, -38, 70, 36, '#4fb4cb'), ell(-8, -46, 50, 20, '#7bd0de', 'opacity=".6"'), [[-34, -26], [26, -22], [40, -50]].map(([x, y]) => ell(x, y, 13, 6, '#3d8f4c') + flower(x, y - 4, '#f29bc0', '#ffe58a')).join(''), `<g class="be-bob">${ell(-4, -48, 14, 8, '#fff')}${circ(8, -59, 7, '#fff')}${path('M14-60l9 3-9 3Z', '#f29a30')}${circ(10, -61, 1.5, '#222')}</g>`),
    join(shadow(76), [0, 1, 2].map((k) => rect(-72, -100 + k * 33, 144, 25, 8, '#70482d') + times(6, (i) => flower(-58 + i * 23, -88 + k * 33, ['#e23d55', '#f8cf39', '#a65bdb'][k], k === 1 ? '#b87514' : '#ffe58a'))).join('')),
    join(shadow(44), path('M-25 0L-16-78H16L25 0Z', '#fff3dc'), path('M4 0L4-78H16L25 0Z', '#dfc9a5'), path('M-20-76Q0-106 20-76Z', '#c94b3c'), rect(-7, -24, 14, 24, 7, '#70452c'), win(-5, -56, 10, 12), `<g class="be-spin">${times(4, (i) => `<g transform="translate(0 -82) rotate(${i * 90 + 20})">${rect(-3, -52, 6, 52, 1, '#6d4428')}${rect(2, -51, 14, 38, 1, '#fffaf0', 'stroke="#6d4428" stroke-width="2"')}${line('M2-39h14M2-26h14', '#6d4428', 2)}</g>`)}${circ(0, -82, 60, 'none')}</g>`, circ(0, -82, 6, '#3c2b24')),
    join(put(-50, -18, 0.95, tree('#4b9b48')), put(6, 0, 1.15, house('#fff0cf', '#d2573f', 38, 42)), put(64, 3, 0.6, tree('#5fae50', '#e23d45'))),
  ],
  [ // Luka
    join(ell(0, -4, 66, 20, '#d7f7fa', 'opacity=".7"'), path('M-60-2Q-50-32-24-28Q0-44 26-28Q52-30 60-2Q0 14-60-2Z', '#8c8377'), path('M-18-28L-12-108H12L18-28Z', '#fffaf0'), path('M-16.5-48L-15-68H15L16.5-48ZM-14-84L-12.5-102H12.5L14-84Z', '#d8423f'), rect(-17, -112, 34, 6, 2, '#39454d'), rect(-9, -128, 18, 17, 2, '#ffe08a'), path('M-14-127Q0-145 14-127Z', '#39454d'), ['', path('M0-120L150-162V-92ZM0-120L-120-150V-100Z', '#fff0a8', 'opacity=".3"') + halo(0, -120, 20) + rect(-9, -128, 18, 17, 2, '#fff7cf')]),
    join(put(6, -6, 1.45, boat('#2f5fb8', '#f4c846'))),
    join(ell(0, -10, 82, 28, '#d7f7fa', 'opacity=".7"'), ell(0, -15, 74, 24, '#f1d49a'), ell(4, -21, 58, 16, '#86b85d'), put(-32, -22, 0.8, house('#e8f1f2', '#3f6fa8')), put(26, -18, 0.95, house('#f7cf8b', '#c94b3c')), put(66, -10, 0.5, tree('#4b9b48'))),
    join(put(-42, -62, 1, buoy('#d8423f')), put(44, -70, 1.1, buoy('#28b39b')), put(2, -8, 0.95, boat('#d8423f', '#fffaf0'))),
    join(`<g class="be-bob">${path('M-56 0Q-50-52 0-52Q48-50 56 0Z', '#315f8d')}${path('M-50 0Q-34-18-6 0Z', '#c8e5ef')}${circ(-30, -20, 3.5, '#10263a')}${path('M42-18Q60-32 62-62Q70-50 84-58Q82-30 54-4Z', '#315f8d')}${line('M-6-54v-18M-6-72q-14-18-24-4M-6-72q14-18 24-4', '#e6fbfd', 5, 'stroke-linecap="round"')}</g>`, line('M-74 2q12-9 24 0t24 0 24 0 24 0 24 0 24 0', '#d7f7fa', 6, 'stroke-linecap="round"')),
    join(`<g class="be-bob">${rect(-30, -66, 52, 24, 4, '#fffaf0')}${rect(-18, -86, 34, 22, 4, '#fffaf0')}${rect(0, -110, 16, 26, 2, '#d8423f')}${rect(0, -104, 16, 7, 0, '#24364a')}${path('M-76-42H76L58-2H-58Z', '#24516f')}${path('M-68-20H68L58-2H-58Z', '#c33f37')}</g>`, circ(6, -118, 7, '#eef6f7', 'class="be-puff"'), win(-24, -59, 9, 9), win(-8, -59, 9, 9), win(8, -59, 9, 9), win(-10, -80, 18, 8), line('M-80 2q13-9 26 0t26 0 26 0 26 0 26 0 26 0', '#d7f7fa', 6, 'stroke-linecap="round"')),
  ],
  [ // Čaršija
    join(ell(0, -2, 66, 14, '#a98a63'), rect(-50, -12, 100, 12, 3, '#e8dcc6'), path('M-30-12V-66H30V-12Z', '#95613c'), times(5, (i) => line(`M${-24 + i * 12}-64V-30`, '#5f3a22', 3)), line('M-30-46H30M-30-30H30', '#5f3a22', 4), path('M-52-64Q-22-78-12-100H12Q22-78 52-64Z', '#467d78'), put(0, -98, 1, dome(14, '#5d9b92')), rect(-5, -26, 10, 4, 1, '#d4a941'), line('M0-22v12', '#6fc5dd', 4), [[-46, 4], [44, 6], [58, -2]].map(([x, y]) => ell(x, y - 7, 8, 5, '#7c8797') + circ(x + 7, y - 13, 4, '#596577') + path(`M${x - 7} ${y - 8}l-8-3 3 7Z`, '#596577')).join(''), put(-68, 0, 0.9, lantern())),
    join(put(-38, -14, 1.05, house('#fff4df', '#a84a34')), put(38, 0, 1.2, house('#f6dfba', '#bb5a3c')), put(-6, 4, 0.8, lantern())),
    join(put(44, 0, 0.95, house('#fff4df', '#a84a34')), shadow(24, -26), path('M-44 0V-108H-8V0Z', '#d8bd91'), path('M-18 0V-108H-8V0Z', '#b99a6d'), rect(-48, -112, 44, 7, 1, '#8c6439'), path('M-46-112L-26-146-6-112Z', '#6f8d87'), circ(-26, -86, 13, '#fffaf0', 'stroke="#6b4a2f" stroke-width="3"'), line('M-26-94v8h7', '#2b241e', 2.5, 'stroke-linecap="round"'), win(-31, -54, 10, 18), ['', halo(-26, -86, 14) + circ(-26, -86, 12, '#ffefb0') + line('M-26-94v8h7', '#2b241e', 2.5)]),
    join(shadow(70), rect(-62, -70, 124, 70, 2, '#9b673f'), rect(-52, -56, 104, 56, 1, '#4b2f22'), ([['#a92c36', -48], ['#28528d', -15], ['#dfa92f', 18]] as [string, number][]).map(([c, x]) => rect(x, -56, 30, 48, 1, c) + line(`M${x + 4}-52h22v40h-22Z`, '#f3dfb5', 2) + path(`M${x + 15}-44l8 12-8 12-8-12Z`, '#f3dfb5') + line(`M${x + 2}-6h26`, '#f3dfb5', 4, 'stroke-dasharray="2 3"')).join(''), path('M-72-66L-60-94H60L72-66Z', '#2c8580'), times(5, (i) => path(`M${-72 + i * 29}-66Q${-58 + i * 29}-50 ${-43 + i * 29}-66Z`, i % 2 ? '#f3dfb5' : '#2c8580')), put(78, 2, 0.8, lantern()), ['', rect(-52, -56, 104, 50, 1, '#ffd98a', 'opacity=".25"')]),
    join(shadow(80), rect(-76, -46, 152, 46, 2, '#d9bd91'), [-50, 0, 50].map((x) => put(x, -46, 1, dome(25, '#6f9a94'))[0]).join(''), [-50, 0, 50].map((x) => path(`M${x - 14} 0V-18Q${x}-42 ${x + 14}-18V0Z`, '#553626')).join(''), line('M-76-44H76', '#fff0d0', 4), ['', [-50, 0, 50].map((x) => halo(x, -14, 14) + path(`M${x - 11} 0V-17Q${x}-36 ${x + 11}-17V0Z`, '#ffd98a', 'opacity=".85"')).join('')]),
    join(path('M-86 2Q0-22 86 2L72 24H-72Z', '#43a9bb'), path('M-86 0V-28Q0-122 86-28V0H64Q50-64 0-66Q-50-64-64 0Z', '#dcc7a2'), line('M-84-27Q0-120 84-27', '#fff0d0', 6), line('M-60-9Q-48-58 0-60Q48-58 60-9', '#a98a63', 5), rect(-88, -64, 20, 64, 1, '#c9ae83'), rect(68, -64, 20, 64, 1, '#c9ae83'), path('M-92-64l14-16 14 16ZM64-64l14-16 14 16Z', '#8a7660'), win(-83, -50, 9, 12), win(74, -50, 9, 12), line('M-34 10h30M8 14h34', '#a8e2e9', 4, 'stroke-linecap="round" class="be-wave"')),
  ],
  [ // Led
    join(shadow(68), path('M-62 0A62 62 0 0 1 62 0Z', '#f4fbff'), path('M14 0A62 62 0 0 0 4-62A62 62 0 0 1 62 0Z', '#c5e2f2'), line('M-57-22H57M-42-44H42M-30-22v22M8-22v22M-14-44v22M24-44v22M-2-62v18M42-22v22', '#8fbfdb', 3), path('M-42 0V-12A21 21 0 0 1 0-12V0Z', '#e5f4fb', 'stroke="#8fbfdb" stroke-width="3"'), path('M-34 0V-10A13 13 0 0 1-8-10V0Z', '#26506d'), ['', halo(-21, -8, 18) + path('M-34 0V-10A13 13 0 0 1-8-10V0Z', '#ffd98a')]),
    join(put(-46, -14, 1.15, pine()), put(44, -22, 1.2, pine()), put(0, 4, 1.45, pine())),
    join(ell(0, 0, 82, 18, '#4ba5cc'), path('M-72 0L-60-26 60-30 74 0 50 10H-52Z', '#f7fcff'), path('M-72 0L-52 12H50L74 0 48 2H-50Z', '#8bc7e2'), put(-30, -14, 1.1, penguin()), put(6, -10, 1.35, penguin()), put(38, -14, 0.8, penguin())),
    join(put(-56, -10, 1, pine()), put(16, 0, 1.15, house('#94613f', '#f7fcff', 40, 42)), rect(36, -92, 12, 24, 1, '#75503a'), circ(42, -98, 7, '#fff', 'class="be-puff"'), circ(48, -106, 5, '#fff', 'class="be-puff" style="animation-delay:-2s"')),
    join(shadow(84), path('M-86 0L-34-92 12 0Z', '#8db6d3'), path('M-30 0L34-128 92 0Z', '#6b9bc0'), path('M34-128L92 0H44L54-38 34-66Z', '#507fa7'), path('M-34-92L-54-57l11 6 9-8 9 9 8-6ZM34-128L8-76l14 8 11-10 12 11 13-9Z', '#fff')),
    join(ell(0, -36, 80, 42, '#fff'), ell(0, -36, 70, 34, '#9ed7ec'), line('M-50-46Q-18-18 26-48M-34-22Q4-56 54-30M-8-60l18 22-4 22', '#e9faff', 3), put(-56, 0, 0.7, pine()), put(58, -2, 0.8, pine()), put(6, -22, 1, penguin())),
  ],
  [ // Svemir
    join(circ(0, -60, 56, '#d9d6cd'), path('M22-112A56 56 0 0 1 22-8Q52-60 22-112Z', '#a7a6ae'), [[-24, -78, 13], [10, -44, 16], [-26, -34, 8], [14, -90, 7]].map(([x, y, r]) => circ(x, y, r, '#aaa9ac') + circ(x + 2, y + 2, r * 0.78, '#c5c3bd')).join(''), line('M-2-112v-30', '#eef2ff', 3), path('M0-142l24 7-24 8Z', '#f2883e')),
    join(path('M-84-42Q-60-86 0-76', 'none', 'stroke="#f7d58b" stroke-width="9"'), circ(0, -64, 44, '#e27a4c'), path('M-41-80Q0-64 42-78M-43-62Q0-44 44-58M-37-42Q0-28 36-40', 'none', 'stroke="#f5b170" stroke-width="7"'), path('M20-103A44 44 0 0 1 20-25Q38-64 20-103Z', '#7d315f', 'opacity=".4"'), line('M-76-34Q-96-10-22-34T80-92Q84-112 36-99', '#f7d58b', 8, 'stroke-linecap="round"')),
    join(`<g class="be-bob">${rect(-82, -82, 56, 36, 2, '#244e91', 'stroke="#c9d9ef" stroke-width="3"')}${rect(26, -82, 56, 36, 2, '#244e91', 'stroke="#c9d9ef" stroke-width="3"')}${line('M-63-82v36M-45-82v36M45-82v36M63-82v36M-82-64h56M26-64h56', '#80aee6', 2)}${rect(-22, -92, 44, 56, 8, '#e6eaf1')}${rect(-22, -70, 44, 13, 0, '#f2883e')}${line('M0-92v-18', '#c9d3e2', 4)}${path('M-20-124A21 21 0 0 0 20-124Z', '#e6eaf1')}</g>`, circ(0, -46, 4, '#5df0a0', 'class="be-tw"')),
    join(`<g class="be-bob">${ell(0, -66, 76, 28, 'none', 'stroke="#aeb9cb" stroke-width="14"')}${ell(0, -66, 76, 28, 'none', 'stroke="#eef2f8" stroke-width="5"')}${line('M-70-66H70M0-92V-38', '#8d9ab0', 7)}${circ(0, -66, 25, '#e6eaf1')}${circ(0, -66, 15, '#34669f')}${line('M-8-70q3-7 10-8', '#bfe0ff', 4, 'stroke-linecap="round"')}${[[-72, -58], [-40, -44], [40, -44], [72, -58]].map(([x, y]) => circ(x, y, 4, '#ffd36a')).join('')}</g>`),
    join(`<g class="be-comet">${path('M-40-40L62-104Q20-58-26-28Z', '#8fc9ff', 'opacity=".5"')}${path('M-38-42L36-84Q4-54-28-32Z', '#dff2ff', 'opacity=".8"')}${circ(-36, -35, 13, '#fff6cf')}</g>`, [[-60, -100], [50, -24], [66, -120]].map(([x, y], i) => path(`M${x} ${y - 10}l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z`, '#fff2b8', `class="be-tw" style="animation-delay:-${i}s"`)).join('')),
    join(circ(0, -64, 58, '#4f93e8', 'opacity=".2"'), circ(0, -64, 50, '#3b83d8'), path('M-42-90Q-20-118 2-108Q8-92-12-86Q-10-70-28-68Q-42-72-42-90ZM8-74Q34-88 46-70Q44-38 22-24Q8-42 14-54Q2-62 8-74Z', '#67b760'), line('M-44-56q24-9 46 0t34-4M-26-34q16-5 32 1', '#fff', 5, 'opacity=".75" stroke-linecap="round"'), path('M18-110A50 50 0 0 1 18-18Q46-64 18-110Z', '#10244e', 'opacity=".4"')),
  ],
];

const em = (bg: string, art: string) => `<svg class="be-em" viewBox="-24 -24 48 48" aria-hidden="true">${circ(0, 0, 23, bg, 'stroke="#fffaf0" stroke-width="2"')}${art}</svg>`;
/** Znak svakog svijeta (dno mape, natpis, dolazak). */
export const EMBLEMS = [
  em('#4f9a4b', line('M0 2V18M0 14q8 0 10-7', '#d8f0a8', 3, 'stroke-linecap="round"') + `<g transform="translate(0 -5) scale(.62)">${flower(0, 0, '#ffcf3f', '#8a4a13')}</g>`),
  em('#2b94ac', line('M0 8V-16', '#fff', 2.5) + path('M2-15Q15-4 12 5H2Z', '#ffd25a') + path('M-2-11Q-12-2-10 5H-2Z', '#fff') + path('M-14 7H14L9 14H-9Z', '#d8423f')),
  em('#b65b38', path('M-9 15V1H9V15Z', '#fff0d0') + path('M-15 1Q-5-3-3-9H3Q5-3 15 1Z', '#2f746e') + put(0, -8, 0.4, dome(13, '#57a097'))[0] + path('M-4 15V8Q0 3 4 8V15Z', '#6b3f28')),
  em('#3d7fae', path('M-18 13L-6-8 2 4 8-13 19 13Z', '#cce8f7') + path('M-6-8l-4 8 4 2 4-3ZM8-13L3-1l5 3 5-3Z', '#fff')),
  em('#25235c', circ(0, 0, 9, '#ef8a50') + line('M-16 6Q-8 10 6 2T15-8', '#ffe0a0', 3, 'stroke-linecap="round"') + circ(-11, -11, 1.5, '#fff') + circ(11, 12, 1.3, '#fff')),
];

export const BALLOON = `<svg viewBox="0 0 92 112" aria-hidden="true"><path d="M34 76l4 18M58 76l-4 18" stroke="#5c3c21" stroke-width="3"/><path d="M46 2C18 2 4 22 4 41c0 18 18 28 28 38h28c10-10 28-20 28-38C88 22 74 2 46 2Z" fill="#e2483f"/><path d="M46 2C30 10 24 24 24 41c0 18 8 28 14 38h16c6-10 14-20 14-38C68 24 62 10 46 2Z" fill="#ffd25a"/><path d="M46 2C40 12 38 26 38 41c0 18 3 28 5 38h6c2-10 5-20 5-38C54 26 52 12 46 2Z" fill="#2b94ac"/><path d="M14 30Q19 14 32 9" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/><rect x="33" y="92" width="26" height="18" rx="5" fill="#a56b3b" stroke="#5c3c21" stroke-width="3"/><path d="M35 100h22" stroke="#5c3c21" stroke-width="2"/></svg>`;
export const CLOUD = 'M14 46Q-4 44 4 31Q10 21 22 25Q28 4 52 8Q70 10 72 23Q96 15 104 33Q110 47 92 47Q82 57 67 49Q53 59 39 49Q25 56 14 46Z';
