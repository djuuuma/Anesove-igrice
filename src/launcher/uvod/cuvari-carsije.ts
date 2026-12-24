import { niz, slucajno, type Uvod } from './tip';

const r = slucajno(9);
/** Dio čaršije širok 400: kuće s krovovima na četiri vode, Sebilj, kube i munara. */
const KUCE = `<polygon points="-6,104 26,80 62,104"/><rect x="0" y="104" width="58" height="96"/><rect x="40" y="76" width="6" height="16"/><polygon points="54,112 92,88 132,112"/><rect x="58" y="112" width="70" height="88"/><polygon points="146,102 194,102 186,90 154,90"/><path d="M157 90Q170 62 183 90Z"/><rect x="169" y="56" width="2" height="10"/><rect x="154" y="102" width="32" height="98"/><polygon points="196,116 220,96 246,116"/><rect x="198" y="116" width="46" height="84"/><path d="M244 112Q274 66 304 112Z"/><rect x="240" y="112" width="68" height="88"/><rect x="312" y="44" width="9" height="156"/><polygon points="310,44 316.500,16 323,44"/><rect x="308" y="72" width="17" height="4"/><polygon points="326,110 360,86 396,110"/><rect x="330" y="110" width="66" height="90"/><rect x="372" y="82" width="6" height="16"/>`;
const PROZORI: readonly (readonly [number, number])[] = [
  [10, 116], [34, 116], [70, 122], [92, 122], [112, 122], [166, 112], [208, 126], [226, 126], [258, 126], [283, 126], [340, 120], [364, 120],
  [10, 146], [34, 146], [81, 150], [103, 150], [218, 152], [270, 152], [352, 150],
];
let redni = 0;
const dio = (x: number, naopako: boolean) =>
  `<g transform="translate(${naopako ? x + 400 : x} 0)${naopako ? ' scale(-1 1)' : ''}"><g fill="#1c0c0a">${KUCE}</g><g fill="#ffcf7a">${PROZORI.map(([px, py]) => `<rect class="uvod-prozor" style="--i:${(redni++ * 7) % 19}" x="${px}" y="${py}" width="9" height="12" rx="2"/>`).join('')}</g></g>`;

/** Čuvari čaršije: sumrak, pale se prozori, ime se iskuje na bakru, golubovi polete i kapija se otvori. */
export const cuvariCarsije: Uvod = {
  stil: 'bakar',
  slovo: (i) => [
    { transform: `scale(2.6) rotate(${i % 2 ? 9 : -9}deg)`, opacity: 0, easing: 'cubic-bezier(.5,0,.9,.6)' },
    { transform: 'scale(.92)', opacity: 1, offset: 0.6, easing: 'cubic-bezier(.2,.8,.4,1)' },
    { transform: 'none', opacity: 1 },
  ],
  nebo: `<defs><linearGradient id="uv-sumrak" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d1a3e"/><stop offset=".3" stop-color="#5b2a4e"/><stop offset=".52" stop-color="#c4562f"/><stop offset=".68" stop-color="#f0a04a"/><stop offset="1" stop-color="#3b1d10"/></linearGradient></defs><rect width="1600" height="800" fill="url(#uv-sumrak)"/><g fill="#fff4d8">${niz(70, () => `<circle cx="${(r() * 1600).toFixed(0)}" cy="${(r() * 230).toFixed(0)}" r="${(0.8 + r() * 1.3).toFixed(1)}" opacity="${(0.3 + r() * 0.6).toFixed(2)}"/>`).join('')}</g><circle cx="800" cy="372" r="210" fill="#ffc861" opacity=".22"/><circle cx="800" cy="372" r="146" fill="#ffd98a" opacity=".5"/><path d="M0 470Q180 372 340 430T640 408 900 440 1180 372 1400 428 1600 396V620H0Z" fill="#4b2233" opacity=".8"/><path d="M0 520Q220 450 430 494T820 486 1230 466 1600 506V800H0Z" fill="#33161c" opacity=".9"/>`,
  prvi: niz(4, (i) => dio(i * 400, i % 2 === 1)).join(''),
  iskre: { oblik: 'zar', boje: ['#ffd98a', '#ff9d42', '#fff0c4'], broj: 46, sila: 420, teza: -160 },
  udar: 130,
  kraj: 470,
  izlaz: 'vrata',
  zvukSlova: (i) => ({ t: 0, d: 130, v: 0.05, f: 1250 + (i % 3) * 210, na: 1100 + (i % 3) * 180, w: 'sine' }),
  zvukUdara: [
    ...([[294, 0], [349, 0], [440, 0], [330, 150], [392, 150], [494, 150], [349, 300], [440, 300], [587, 300]] as const).map(([f, t]) => ({ t, d: t === 300 ? 480 : 160, v: 0.028, f, w: 'sawtooth' as const })),
    { t: 0, d: 420, v: 0.05, sum: 1500, na: 4200 },
    { t: 340, d: 420, v: 0.12, f: 96, na: 60, w: 'sine' },
  ],
};
