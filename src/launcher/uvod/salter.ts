import { registrator } from '../scene/salter';
import { niz, slucajno, type Uvod } from './tip';

const r = slucajno(23);
const BOJE = ['#7d2f2a', '#2f5d57', '#2f4a72', '#6b5a2a', '#4f3a6b', '#8a5a2c'];

/** Polica s registratorima preko cijele širine; poneki fali, a poneki se naslonio. */
const polica = (dno: number, v: number) =>
  `<rect y="${dno}" width="1600" height="12" fill="#2b190b"/><rect y="${dno}" width="1600" height="3" fill="#a87a42" opacity=".6"/>${niz(37, (i) => {
    const p = r();
    if (p < 0.1) return '';
    const x = i * 43.500 + 3;
    const g = registrator(x, dno, v * (0.8 + r() * 0.2), BOJE[Math.floor(r() * 6)]!, 37);
    return p > 0.92 ? `<g transform="rotate(-6 ${x} ${dno})">${g}</g>` : g;
  }).join('')}`;

/** Naslagani predmeti: listovi malo ispadaju, a na vrhu je jedan ukoso. */
const hrpa = (x: number, n: number) =>
  `${niz(n, (i) => `<rect x="${(x + r() * 16 - 8).toFixed(1)}" y="${182 - i * 9}" width="150" height="10" rx="1.500" fill="${['#fff6e0', '#ecdcb4', '#f7ebcb', '#dcc794'][i % 4]}"/><path d="M${x + 4} ${191 - i * 9}h144" stroke="#7a6136" stroke-width="1" opacity=".45"/>`).join('')}<path d="M${x + 12} ${187 - n * 9}l128-9 6 9-126 7z" fill="#fffaf0"/><rect x="${x + 60}" y="${192 - n * 9}" width="16" height="${n * 9}" fill="#a5302c" opacity=".85"/>`;

/** Šalter: police do plafona, slova se udaraju tintom, pečat padne i roletna se digne. */
export const salter: Uvod = {
  stil: 'otisak',
  // Svako slovo padne kao pečat i ostane malo nakrivo.
  slovo: (i) => {
    const u = [-4, 3, -2, 5, -3, 2][i % 6]!;
    return [
      { transform: `translateY(-70px) scale(2.3) rotate(${u * 3}deg)`, opacity: 0, easing: 'cubic-bezier(.6,0,1,.6)' },
      { transform: `scale(.86) rotate(${u}deg)`, opacity: 1, offset: 0.58, easing: 'cubic-bezier(.2,.8,.4,1)' },
      { transform: `rotate(${u}deg)`, opacity: 1 },
    ];
  },
  nebo: `<defs><linearGradient id="uv-ured" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6d5322"/><stop offset="1" stop-color="#2c1a0a"/></linearGradient><radialGradient id="uv-lampa" cx="800" cy="60" r="620" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".75"/><stop offset="1" stop-color="#ffe2a0" stop-opacity="0"/></radialGradient></defs><rect width="1600" height="800" fill="url(#uv-ured)"/><g opacity=".62">${polica(196, 124)}${polica(372, 128)}${polica(548, 128)}${polica(724, 128)}</g><rect width="1600" height="800" fill="url(#uv-lampa)"/><path d="M797 0h6v34h-6z" fill="#1d1107"/><path d="M752 62q4-32 48-32t48 32z" fill="#2f5d57"/><ellipse cx="800" cy="63" rx="30" ry="9" fill="#fff3cf"/>`,
  prvi: `${niz(9, (i) => hrpa(20 + i * 178 + r() * 14, 4 + Math.floor(r() * 7) - (i === 4 ? 3 : 0))).join('')}<rect y="188" width="1600" height="12" fill="#8a5a2e"/><rect y="188" width="1600" height="3" fill="#e0b071"/>`,
  iskre: { oblik: 'papir', boje: ['#fffaf0', '#f1e3bf', '#ffffff'], broj: 30, sila: 560, teza: 520 },
  udar: 330,
  kraj: 640,
  izlaz: 'roletna',
  zvukSlova: (i) => ({ t: 0, d: 90, v: 0.11, f: 170 + (i % 3) * 18, na: 78, w: 'sine' }),
  zvukUdara: [
    { t: 0, d: 260, v: 0.2, f: 120, na: 44, w: 'sine' },
    { t: 0, d: 90, v: 0.13, sum: 900, na: 320 },
    // Zvonce na šalteru, pa roletna koja se diže letvicu po letvicu.
    { t: 150, d: 620, v: 0.045, f: 2093, w: 'sine' },
    { t: 150, d: 420, v: 0.02, f: 4186, w: 'sine' },
    ...niz(8, (i) => ({ t: 480 + i * 52, d: 46, v: 0.055, sum: 1100 + i * 170 })),
  ],
};
