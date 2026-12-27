import type { DogadjajId } from '../ugovor';

/**
 * Stvari koje stignu na sto (docs/plan-salter.md §9): svaki događaj je jedan predmet, osvijetljen
 * slijeva kao i scena. Koordinate su 160 × 130, sto je na y = 118. Dijelovi `sa-k-…` se miču u CSS-u.
 * Prelivi su jednom u `PREDMET_DEFS`.
 */
const T = '#1d120a';

const preliv = (id: string, boje: string, smjer = 'x1="0" x2="1" y2=".25"') =>
  `<linearGradient id="sa-g${id}" ${smjer}>${boje.split(' ').map((b, i, s) => `<stop offset="${(i / (s.length - 1)).toFixed(2)}" stop-color="${b}"/>`).join('')}</linearGradient>`;
const kugla = (id: string, boje: string, c = 'cx=".34" cy=".28" r=".8"') =>
  `<radialGradient id="sa-g${id}" ${c}>${boje.split(' ').map((b, i, s) => `<stop offset="${(i / (s.length - 1)).toFixed(2)}" stop-color="${b}"/>`).join('')}</radialGradient>`;

export const PREDMET_DEFS = [
  preliv('m', '#7a5518 #f5dd9c #c39a4a #8a6222 #5a3c0f'),
  preliv('b', '#8a3f1c #f0a878 #c26c3c #8c4420 #55240d'),
  preliv('c', '#6d1410 #e65a4c #b3261e #7e1610 #430906'),
  kugla('ck', '#ff9c8c #c93226 #7e1610 #400805'),
  preliv('p', '#cfc4ad #fffdf6 #f3ead6 #c9bb9d #9c8d70'),
  preliv('s', '#6c706c #f2f4ee #b4b9b2 #7c817c #4d524e'),
  preliv('t', '#2a2320 #6a5e57 #37302c #1f1916 #100b09'),
  preliv('z', '#6f6650 #efe6cc #d3c7a6 #aa9d7c #766b50'),
  preliv('l', '#fffdf5 #f6ecd4 #e2d2ae', 'x1="0" y1="0" x2="1" y2="1"'),
  preliv('zt', '#2b4a39 #7ba48b #4c7560 #2e4e3d #18291f'),
  preliv('o', '#4a2a14 #b87c48 #8a5a34 #5e3a1e #321c0c'),
  kugla('e', '#4f8a72 #2a5444 #12291f #07130e', 'cx=".45" cy=".4" r=".75"'),
  kugla('pl', '#e6f6ff #6fb4ff #2563d8 #0d2a7a', 'cx=".4" cy=".3" r=".8"'),
  kugla('v', '#a05cae #6a2e7c #3a1247 #1e0727'),
].join('');

const F = (id: string) => `fill="url(#sa-g${id})"`;
const sjena = (cx: number, rx: number, y = 118, ry = 6) => `<ellipse cx="${cx}" cy="${y}" rx="${rx}" ry="${ry}" fill="#0f0602" fill-opacity=".42"/><ellipse cx="${cx}" cy="${y - 1}" rx="${rx * 0.86}" ry="${ry * 0.55}" fill="#0f0602" fill-opacity=".5"/>`;
const c = (d: string, w = 1.4, boja = T, o = 1) => `<path d="${d}" fill="none" stroke="${boja}" stroke-width="${w}" stroke-opacity="${o}" stroke-linecap="round" stroke-linejoin="round"/>`;
const slovo = (x: number, y: number, v: number, t: string, boja = T, jos = '') => `<text x="${x}" y="${y}" font-family="Georgia,'Noto Serif',serif" font-weight="700" font-size="${v}" fill="${boja}" text-anchor="middle" ${jos}>${t}</text>`;

/** Fildžan sa zvijezdom i polumjesecom ispod; `nivo` je sloj kafe koji okvir spušta. */
const fildzan = (x: number, y: number, m = 1) => `<g transform="translate(${x} ${y}) scale(${m})"><path d="M-17-24h34c0 13-4 21-9 24H-8c-5-3-9-11-9-24Z" ${F('p')}/><path d="M-16-15c5 4 27 4 32 0" fill="none" stroke="#b3261e" stroke-width="2.200"/><path d="M-15-12c5 4 25 4 30 0" fill="none" stroke="#c39a4a" stroke-width="1"/><path d="M-6-9l2 3-2 3-2-3zM0-8l2 3-2 3-2-3zM6-9l2 3-2 3-2-3z" fill="#2c4f9a"/>
<ellipse cy="-24" rx="17" ry="4.600" fill="#fffdf6"/><ellipse cy="-23.600" rx="14.500" ry="3.500" fill="#2e150a"/><ellipse cx="-3" cy="-23.800" rx="8" ry="1.800" fill="#8a5630" fill-opacity=".8"/></g>`;
const para = (x: number, y: number) => `<g class="sa-k-para" fill="none" stroke="#fff" stroke-linecap="round" stroke-opacity=".6" stroke-width="3.400"><path d="M${x - 5} ${y}c-8-9 8-12 0-24"/><path d="M${x + 6} ${y - 4}c-7-8 7-11 0-21"/></g>`;

const CRTEZ: Readonly<Record<DogadjajId | 'celnik' | 'masina' | 'sanduk', string>> = {
  kafa: `${sjena(80, 74)}<ellipse cx="80" cy="111" rx="74" ry="12" fill="#5a3c0f"/><ellipse cx="80" cy="108" rx="74" ry="12" ${F('m')}/><ellipse cx="80" cy="107" rx="66" ry="9" fill="#a87c30"/><ellipse cx="80" cy="107" rx="66" ry="9" fill="none" stroke="#5a3c0f" stroke-opacity=".5" stroke-dasharray="2 3"/>
<g class="sa-k-dzezva"><path d="M41 106c-13-6-17-17-13-29 2-6 5-9 5-15h34c0 6 3 9 5 15 4 12 0 23-13 29z" ${F('b')}/><path d="M31 62h38l4-7H27z" ${F('b')}/><ellipse cx="50" cy="55" rx="23" ry="5" fill="#f0a878"/><ellipse cx="50" cy="55.500" rx="19" ry="3.700" fill="#24100a"/><path d="M29 84c5 4 8-4 13 0s8-4 13 0 8-4 14 0" fill="none" stroke="#ffd9a6" stroke-opacity=".75" stroke-width="1.600"/><path d="M36 74c-4 7-4 18 2 25" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3" stroke-linecap="round"/>
<path d="M30 58L2 34" stroke="#3a2008" stroke-width="8" stroke-linecap="round"/><path d="M30 57L3 34" stroke="#c39a4a" stroke-width="4.600" stroke-linecap="round"/></g>${para(50, 46)}
${fildzan(112, 108, 1.25)}${para(113, 72)}<g transform="translate(143 108)"><path d="M-7-9l8-2 6 3v8l-8 2-6-3z" fill="#f4b7b1"/><path d="M-7-9l6 3v8l-6-3z" fill="#d98d88"/><path d="M-7-9l8-2 6 3-8 2z" fill="#fff"/></g>`,

  inspekcija: `${sjena(80, 62)}<path d="M26 116c-2-22 8-44 24-52h60c16 8 26 30 24 52z" ${F('c')}/><path d="M26 116c0-4 0-8 1-11h106c1 3 1 7 1 11z" fill="#430906"/><path d="M36 102c0-16 8-29 18-34" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/>
<circle cx="80" cy="88" r="25" ${F('p')}/><circle cx="80" cy="88" r="25" fill="none" stroke="#430906" stroke-opacity=".6" stroke-width="1.600"/><g fill="#2a0a06">${Array.from({ length: 10 }, (_, i) => `<circle cx="${(80 + Math.cos(i * 0.55 - 2.6) * 17.5).toFixed(1)}" cy="${(88 + Math.sin(i * 0.55 - 2.6) * 17.5).toFixed(1)}" r="4"/>`).join('')}</g><circle cx="80" cy="88" r="9" ${F('m')}/><path d="M97 96l9 5" stroke="#8a6222" stroke-width="3.400" stroke-linecap="round"/>
<g class="sa-k-slusalica"><path d="M18 50c-3-20 8-31 20-33 26-5 58-5 84 0 12 2 23 13 20 33-1 6-5 8-11 8h-14c-5 0-8-3-9-8-1-7-4-9-9-10-12-3-26-3-38 0-5 1-8 3-9 10-1 5-4 8-9 8H29c-6 0-10-2-11-8Z" ${F('c')}/><path d="M24 42c-1-12 7-18 16-20 25-4 55-4 80 0" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="4" stroke-linecap="round"/></g>
<g class="sa-k-zvoni" fill="none" stroke="#fff3d6" stroke-width="4" stroke-linecap="round"><path d="M14 22C8 28 5 36 6 45M146 22c6 6 9 14 8 23M24 8c-4 2-6 4-8 7M136 8c4 2 6 4 8 7"/></g>`,

  'pao-sistem': `${sjena(80, 66)}<path d="M46 108h68l8 10H38z" ${F('z')}/><path d="M20 12h120a7 7 0 0 1 7 7v78a11 11 0 0 1-11 11H24a11 11 0 0 1-11-11V19a7 7 0 0 1 7-7z" ${F('z')}/><path d="M27 21h106a4 4 0 0 1 4 4v62a6 6 0 0 1-6 6H29a6 6 0 0 1-6-6V25a4 4 0 0 1 4-4z" fill="#4c4433"/><path d="M33 27c30-4 64-4 94 0 3 18 3 40 0 58-30 4-64 4-94 0-3-18-3-40 0-58z" ${F('e')}/>
<g font-family="'Courier New',monospace" font-weight="700" font-size="11.500" fill="#a9f0c4"><text x="38" y="44">C:\\OPCINA&gt;</text><text x="38" y="58">GREŠKA 0:</text><text x="38" y="71">nema greške</text></g><path class="sa-k-kursor" d="M108 35h8v11h-8z" fill="#a9f0c4"/><path d="M38 32c16-2 34-2 50-2-22 6-38 22-46 44-4-12-5-28-4-42z" fill="#fff" fill-opacity=".13"/><circle cx="128" cy="100.500" r="2.800" fill="#d8402f"/><path d="M28 100h30" stroke="#766b50" stroke-width="2.400" stroke-linecap="round"/>
<path d="M112 62l30-6 5 26-30 6z" fill="#f3df86"/><path d="M112 62l30-6 1 5-30 6z" fill="#fff" fill-opacity=".4"/>${c('M118 71l19-4M119 77l14-3', 1.600, '#2b4793')}`,

  'nestalo-papira': `${sjena(80, 56)}<path d="M28 24l106-4 6 94-108 4z" fill="#9c8d70"/><path d="M25 22l106-4 5 94-108 4z" fill="#d8c9a4"/><path d="M23 20l106-4 5 94-108 4z" ${F('l')}/><path d="M23 20l106-4 1.500 25-106.500 4z" ${F('c')}/>${slovo(78, 37, 16, 'OKTOBAR', '#fff1dc', 'transform="rotate(-2 78 37)" letter-spacing="1"')}${slovo(82, 87, 46, '7', T, 'transform="rotate(-2 82 87)"')}${slovo(83, 104, 14, '1998.', '#7e1610', 'transform="rotate(-2 83 104)"')}
<g fill="none" stroke="#5c615d" stroke-width="4">${[38, 58, 78, 98, 116].map((x) => `<path d="M${x} 24V${10 - (x - 38) * 0.03}"/>`).join('')}</g><path d="M134 110l-16-12-2 12.500z" fill="#c7b68e"/><path d="M118 98l16 12-17 .600z" fill="#fffdf5"/>${c('M34 60c10-3 14 4 22 1', 2, '#2b4793', 0.7)}`,

  'fali-papir': `${sjena(80, 62)}<path d="M20 34h38l8 9h74v72H20z" fill="#8d6a35"/><path d="M34 22l84-9 9 92-84 9z" fill="#d8c9a4"/><path d="M30 26l84-5 5 88-84 5z" ${F('l')}/>${c('M42 42l60-4M43 51l60-4M44 60l40-3', 2, '#7a6a52', 0.7)}<path d="M16 50h128l-6 66H22z" fill="#cfa76c"/><path d="M16 50h128l-1 9H17z" fill="#fff" fill-opacity=".28"/><path d="M22 116h116l1-10H21z" fill="#6b4a1c" fill-opacity=".4"/>
<path d="M50 66h60v24H50z" fill="#fbf5e6"/><path d="M52.500 68.500h55v19h-55z" fill="none" stroke="#b3473d" stroke-width="1.400"/>${slovo(80, 84, 15, 'SVE', T)}<g class="sa-k-upit">${slovo(127, 48, 46, '?', '#b3261e', 'stroke="#fff4e2" stroke-width="5" paint-order="stroke" transform="rotate(12 127 48)"')}</g>`,

  rodjendan: `${sjena(80, 66)}<path d="M12 92h136v22H12z" ${F('zt')}/><path d="M18 97h30v12H18z" fill="#fbf5e6"/>${c('M23 101h20M23 105h12', 1.400)}<circle cx="138" cy="103" r="4" ${F('m')}/><ellipse cx="80" cy="91" rx="60" ry="7" ${F('p')}/><path d="M34 54v32c0 9 92 9 92 0V54z" fill="#7a4424"/><path d="M34 54v32c0 9 92 9 92 0V54z" ${F('o')} fill-opacity=".55"/><path d="M34 72c0 8 92 8 92 0v5c0 8-92 8-92 0z" fill="#fbeed3"/>
<ellipse cx="80" cy="54" rx="46" ry="10" fill="#fffaf0"/><path d="M34 54c0 14 8 16 11 6 3 13 12 13 15 3 3 14 13 14 16 1 3 13 13 12 16 0 3 12 12 11 15-2 3 9 19 5 19-8z" fill="#fffaf0"/><g ${F('ck')}><circle cx="52" cy="52" r="4.600"/><circle cx="80" cy="57" r="4.600"/><circle cx="108" cy="52" r="4.600"/></g>
<g stroke-linecap="round" stroke-width="5"><path d="M64 50V32" stroke="#4b3a8c"/><path d="M80 47V27" stroke="#c39a4a"/><path d="M96 50V32" stroke="#4b3a8c"/></g><g class="sa-k-plamen"><path d="M64 28c-6-6 0-10 0-16 3 5 6 10 0 16zM80 23c-6-6 0-10 0-16 3 5 6 10 0 16zM96 28c-6-6 0-10 0-16 3 5 6 10 0 16z" fill="#ffcf5a"/><path d="M64 27c-3-3 0-5 0-8 2 3 3 5 0 8zM80 22c-3-3 0-5 0-8 2 3 3 5 0 8zM96 27c-3-3 0-5 0-8 2 3 3 5 0 8z" fill="#fff6d0"/></g>`,

  strucnjak: `${sjena(80, 70)}<path d="M36 18h88a6 6 0 0 1 6 6v64H30V24a6 6 0 0 1 6-6z" ${F('t')}/><path d="M37 25h86v56H37z" fill="#f7f4ea"/><path d="M37 25h86v12H37z" fill="#2c4f9a"/>${slovo(80, 34.500, 9.500, 'KAKO BRŽE', '#fff')}<path d="M46 72V60h11v12zM63 72V54h11v18zM80 72V48h11v24zM97 72V41h11v31z" ${F('zt')}/><path class="sa-k-strelica" d="M46 56l20-8 16-4 26-10m-9-1l9 1-4 8" fill="none" stroke="#b3261e" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round"/><path d="M42 28l26 0-22 40-4-2z" fill="#fff" fill-opacity=".28"/>
<path d="M30 88h100l18 22H12z" ${F('s')}/><path d="M36 92h88l7 9H29z" fill="#3b3f3c"/>${c('M38 95h84M35 98h90', 1.200, '#9aa09a')}<path d="M64 103h32l2 5H62z" fill="#8d938d"/><path d="M12 110h136v3a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4z" fill="#5a5f5b"/>`,

  'sastanak-lidera': `${sjena(80, 74)}${[[8, 62, -5], [56, 54, 0], [104, 62, 5]].map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r} 24 28)"><path d="M4 8L24 0l24 8-4 48H0z" fill="#9c8d70"/><path d="M0 14h48l-3 42H3z" ${F('l')}/>${c('M10 28h28M14 35h20', 2.400, T, 0.8)}<path d="M8 44h32v4H8z" fill="#b3261e"/></g>`).join('')}
<path d="M72 12h16v10c6 6 8 10 8 18v66c0 4-4 7-16 7s-16-3-16-7V40c0-8 2-12 8-18z" fill="#4c8a6c"/><path d="M72 12h16v10c6 6 8 10 8 18v66c0 4-4 7-16 7s-16-3-16-7V40c0-8 2-12 8-18z" ${F('zt')} fill-opacity=".45"/><path d="M70 6h20v9H70z" ${F('m')}/><path d="M64 56h32v32H64z" fill="#fdf8ea"/><path d="M64 56h32v5H64zM64 83h32v5H64z" fill="#2c4f9a"/>${slovo(80, 71, 6.200, 'MINERALNA', T, 'textLength="28" lengthAdjust="spacingAndGlyphs"')}${slovo(80, 80, 5.600, 'negazirana', '#7a6a52', 'textLength="26" lengthAdjust="spacingAndGlyphs"')}<path d="M69 34c-2 6-2 12-2 18" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="3" stroke-linecap="round"/>`,

  kolona: `${sjena(80, 52)}<g class="sa-k-snop"><path d="M80 58L-20 18v74zM80 58l100-40v74z" fill="#6fb4ff" fill-opacity=".28"/></g><path d="M40 96h80l8 20H32z" ${F('t')}/><path d="M36 106h88l4 10H32z" fill="#100b09"/><path d="M46 90h68v8H46z" ${F('s')}/><path d="M50 90V52c0-24 14-34 30-34s30 10 30 34v38z" ${F('pl')}/><path d="M72 88V60c0-10 16-10 16 0v28z" fill="#e6f6ff" fill-opacity=".55"/><path d="M50 62h60M50 74h60" stroke="#0d2a7a" stroke-opacity=".35" stroke-width="2"/><path d="M58 80V52c0-14 6-22 14-25" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="4" stroke-linecap="round"/>`,

  vrpca: `${sjena(80, 72)}<path d="M14 88c-4-22 2-28 16-26 34 5 66 5 100 0 14-2 20 4 16 26-1 14 2 22-14 24-34 5-70 5-104 0-16-2-13-10-14-24z" ${F('v')}/><path d="M24 74c30 7 82 7 112 0" fill="none" stroke="#d9a7e2" stroke-opacity=".5" stroke-width="3" stroke-linecap="round"/><g fill="#d8a94d"><circle cx="16" cy="66" r="6"/><circle cx="144" cy="66" r="6"/><circle cx="18" cy="110" r="6"/><circle cx="142" cy="110" r="6"/></g>
<path d="M4 90c30-14 40 10 72 0s46 10 80-4v14c-34 12-48-6-80 4s-42-14-72 0z" ${F('c')}/><g class="sa-k-makaze"><path d="M58 74L126 34l6 6-66 42zM58 84l74 12 1-8-70-18z" ${F('s')}/><circle cx="72" cy="78" r="4" ${F('m')}/><g fill="none" stroke="url(#sa-gm)" stroke-width="8"><ellipse cx="42" cy="62" rx="16" ry="12" transform="rotate(24 42 62)"/><ellipse cx="42" cy="94" rx="16" ry="12" transform="rotate(-18 42 94)"/></g></g>`,

  celnik: `${sjena(80, 60)}<path d="M52 118c0-26 10-36 16-48h24c6 12 16 22 16 48z" ${F('o')}/><path d="M52 118h56l-1-8H53z" fill="#1d0f06"/>${[[42, 38, -24, 'c'], [80, 26, 0, 't'], [118, 38, 24, 'zt']].map(([x, y, r, b]) => `<g transform="rotate(${r} 80 110)"><path d="M${77 + (Number(x) - 80) * 0} 60h6v46h-6z" ${F('s')}/><path d="M70 40h20l-4 26H74z" ${F(String(b))}/><path d="M70 44h20l-1 8H71z" fill="#fbf5e6"/><ellipse cx="80" cy="${Number(y) * 0 + 28}" rx="13" ry="15" ${F('t')}/><path d="M69 22c6 4 16 4 22 0M67 29c7 4 19 4 26 0M69 36c6 4 16 4 22 0" fill="none" stroke="#a59a92" stroke-width="1.300"/><path d="M72 20c-3 5-3 10-1 15" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3" stroke-linecap="round"/></g>`).join('')}
<path d="M60 92h40v14H60z" ${F('m')}/>${slovo(80, 103, 11, 'UŽIVO', '#38240a')}`,

  /** Sanduk s iskopa: zemlja, slama i nešto što svijetli. */
  sanduk: `${sjena(80, 70)}<ellipse cx="80" cy="34" rx="58" ry="30" fill="#ffdf8a" fill-opacity=".28"/><path d="M18 52h124l-10 62H28z" ${F('o')}/><path d="M18 52h124l-2 10H20z" fill="#1d0f06" fill-opacity=".55"/><path d="M14 44h132v12H14z" fill="#c08a52"/><path d="M14 44h132v4H14z" fill="#fff" fill-opacity=".3"/>${c('M22 74h116M25 94h110', 2.200, '#2c1608', 0.7)}<path d="M36 56l3 58h9l-3-58zM115 56l-3 58h9l3-58z" fill="#6e4320"/>
<path d="M24 46c8-14 20-10 26-18 8 6 16-4 28-4s18 8 28 6c8 6 24 4 30 16z" fill="#6b4a28"/><path d="M58 34L80 4l24 32c-8 8-38 8-46-2z" fill="#a48bdc"/><path d="M80 4L58 34c3 4 9 6 16 7z" fill="#e6dcff"/><path d="M80 4l24 32c-3 3-10 5-17 6z" fill="#7458b4"/>${c('M30 44l-10-8M44 38l-4-12M118 38l6-12M130 44l12-6M106 42l4-10', 2.600, '#e8c874', 0.95)}${c('M112 8v14M105 15h14M46 10v8M42 14h8', 3, '#fff', 0.95)}
<path d="M56 72h48v24H56z" fill="#f6ecd4"/><path d="M56 72h48v24H56z" fill="none" stroke="#8a2a1e" stroke-width="2.400"/>${slovo(80, 89, 12, 'ISKOP', '#8a2a1e')}`,

  /** Pisaća mašina za inspekciju: nije ponuda, nego scena. */
  masina: `${sjena(80, 74)}<path class="sa-k-list" d="M46 4h68v46H46z" fill="#fffdf5"/><g class="sa-k-redovi">${c('M54 14h50M54 21h40M54 28h48', 2.200, '#4a4038', 0.8)}</g><path d="M22 44h116v12H22z" ${F('t')}/><circle cx="17" cy="50" r="8" ${F('t')}/><circle cx="143" cy="50" r="8" ${F('t')}/><path d="M28 56h104l10 26H18z" ${F('zt')}/><path d="M36 60h88l3 9H33z" fill="#100b09"/>${c('M46 68l8-7M58 68l5-7M70 68l2-7M84 68l-1-7M97 68l-4-7M110 68l-7-7', 2, '#b4b9b2')}<path d="M18 82h124l10 34H8z" ${F('zt')}/><path d="M18 82h124l1 5H17z" fill="#fff" fill-opacity=".25"/>
${[0, 1, 2].map((r) => `<g class="sa-k-red${r}">${Array.from({ length: 10 }, (_, i) => `<circle cx="${28 + r * -3 + i * (11.6 + r * 0.7)}" cy="${91 + r * 8.5}" r="4.200" ${F('p')} stroke="#18291f" stroke-width="1.200"/>`).join('')}</g>`).join('')}`,
};

export type PredmetId = keyof typeof CRTEZ;
export const predmet = (id: PredmetId): string => `<svg class="sa-predmet sa-p-${id}" viewBox="0 0 160 130" aria-hidden="true">${CRTEZ[id]}</svg>`;

/** Fildžan u kojem kafa opada: `sa-k-kafa` okvir spušta po visini. */
export const FILDZAN_VELIKI = `<svg class="sa-predmet" viewBox="0 0 160 130" aria-hidden="true">${sjena(80, 60)}<ellipse cx="80" cy="112" rx="58" ry="10" ${F('p')}/><ellipse cx="80" cy="110" rx="40" ry="6" fill="#b9ab8d"/>${fildzan(80, 110, 3)}${para(80, 30)}</svg>`;
