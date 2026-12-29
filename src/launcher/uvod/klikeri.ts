import { CRVENO, kliker, kreda, PLAVO, prelivi, sunce, ZELENO, ZUTO, type Staklo } from '../scene/klikeri';
import { niz, slucajno, type Uvod } from './tip';

const r = slucajno(7);
/** Zrnca asfalta: dvije putanje umjesto stotina tačaka. */
const zrnca = (boja: string) =>
  `<path d="${niz(260, () => `M${Math.round(r() * 1600)} ${Math.round(r() * 800)}h.1`).join('')}" stroke="${boja}" stroke-width="3" stroke-linecap="round" opacity=".16"/>`;
/** Školica od krede: kvadrati jedan za drugim. */
const skolica = (x: number, y: number) =>
  `<path transform="translate(${x} ${y}) rotate(12)" d="M0 0h84v84H0ZM0 84h84v84H0ZM-42 168h84v84h-84ZM42 168h84v84H42ZM0 252h84v84H0Z" fill="none" stroke="#f4f1ea" stroke-width="7" stroke-linejoin="round" opacity=".34"/>`;

const STAKLA: readonly Staklo[] = [PLAVO, ZELENO, CRVENO, ZUTO];

/** Klikeri: slova se dokotrljaju kao porculanski klikeri, mali udari velikog, a slika se zatvori u njega. */
export const klikeri: Uvod = {
  stil: 'klikeri',
  // Dokotrlja se, kucne u prethodni kliker, malo se odbije i stane.
  slovo: (i) => [
    { transform: `translateX(110vw) rotate(${620 + i * 40}deg)`, opacity: 1, easing: 'cubic-bezier(.2,.6,.45,1)' },
    { transform: 'translateX(-3px) rotate(-6deg)', offset: 0.7, easing: 'ease-out' },
    { transform: 'translateX(4px) rotate(8deg)', offset: 0.85, easing: 'ease-in-out' },
    { transform: 'none', opacity: 1 },
  ],
  nebo: `<rect width="1600" height="800" fill="#56636d"/>${zrnca('#fff')}${zrnca('#0d1318')}<g class="uv-kl-krug">${kreda(800, 330, 262, 13)}</g>${sunce(655, 74, 36, 6)}${skolica(1180, 90)}${skolica(300, 330)}<path d="M930 0l-22 90 16 60-30 74M120 540l150-30 80 26 130-18" fill="none" stroke="#1c242b" stroke-width="4" opacity=".4"/>`,
  // Red klikera uz donju ivicu; ekran ih siječe na pola.
  prvi: `${prelivi('klu')}${niz(13, (i) => kliker('klu', 62 + i * 123 + (r() - 0.5) * 22, 150 + r() * 26, 46 + r() * 15, STAKLA[(i * 3 + 1) % 4]!, r() * 360)).join('')}`,
  zrake: false,
  iskre: { oblik: 'kliker', boje: ['#ffb41f', '#2fc06a', '#3f8fe8', '#d92b34', '#f4f1ea'], broj: 24, sila: 660, teza: 0 },
  udar: 350,
  kraj: 640,
  izlaz: 'krug',
  // Staklo o staklo: kratko i visoko, svako slovo malo drugačije.
  zvukSlova: (i) => ({ t: 0, d: 38, v: 0.09, f: 2100 + ((i * 5) % 7) * 130, na: 1700, w: 'sine' }),
  zvukUdara: [
    { t: 0, d: 60, v: 0.2, f: 1850, na: 1300, w: 'sine' },
    { t: 0, d: 34, v: 0.12, sum: 3600, na: 2000 },
    { t: 40, d: 460, v: 0.05, sum: 420, na: 220 },
  ],
};
