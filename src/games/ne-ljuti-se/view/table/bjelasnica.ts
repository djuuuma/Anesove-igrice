import { STRANE, type Tabla } from '../../logic/table';
import { dvorista, krug, kuce, linija, startovi, ugao, X } from './crtez';

const BOROVI = [
  [30, 90, 0.8], [110, 40, 0.55], [870, 90, 0.8], [790, 40, 0.55], [20, 1330, 0.9], [105, 1360, 0.7], [880, 1330, 0.9], [795, 1360, 0.7], [225, 455, 0.6],
  [30, 440, 0.62], [675, 455, 0.6], [870, 440, 0.62], [25, 960, 0.62], [875, 960, 0.62], [450, 300, 0.7], [395, 330, 0.5], [505, 330, 0.5], [450, 985, 0.7],
  // na širokom ekranu uz tablu
  [-260, 420, 1.2], [-430, 980, 1.4], [-700, 300, 1.1], [1180, 500, 1.3], [1350, 1060, 1.2], [1620, 380, 1.4],
] as const;
const bor = ([x, y, s]: readonly number[]) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0-62 26-22H14L36 12H-36L-14-22H-26Z" fill="#0d3f52"/><path d="M0-62 26-22H14L36 12H6Z" fill="#15586b"/><path d="M0-62 14-40Q4-34 0-40T-14-40ZM-26-22-14-22-4-22Q-12-10-20-14ZM10 0 28 0 36 12Q22 6 10 0Z" fill="#eaf4ff"/><rect x="-6" y="12" width="12" height="14" fill="#5a3a2a"/></g>`;

/** Zaleđena staza preko dva polja, sa strelicom kud se klizi. */
function led(t: Tabla, p: number): string {
  const a = t.put[p]!, b = t.put[p + 1]!, x = (X(a[0]) + X(b[0])) / 2, y = (X(a[1]) + X(b[1])) / 2;
  return linija([a, b], 'stroke="#1f9ed0" stroke-width="104"', '') + linija([a, b], 'stroke="#86e1fb" stroke-width="88"', '')
    + `<g transform="translate(${x} ${y}) rotate(${ugao(a, b)})" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"><path d="M-62 0H58M32-24 58 0 32 24"/><path d="M-44-27H-6M-30 27H10" stroke-width="7"/></g>`;
}

export function bjelasnica(t: Tabla): string {
  return '<rect x="-2400" y="-900" width="5700" height="3100" fill="#1b3f73"/>'
    + '<path d="M-2400 200Q-1200 380-600 250Q-100 120 200 260T700 210T1500 260T3300 200V2200H-2400Z" fill="#23508c"/><path d="M-2400 800Q-1300 640-600 760Q-50 600 260 720T760 690T1500 760T3300 700V2200H-2400Z" fill="#2c60a3"/><path d="M-2400 1060Q-1200 1180-600 1110Q0 1010 330 1090T800 1080T1500 1130T3300 1080V2200H-2400Z" fill="#366fb7"/>'
    + BOROVI.map(bor).join('')
    + Array.from({ length: 46 }, (_, i) => `<circle cx="${((i * 197.3) % 940 - 20).toFixed(0)}" cy="${((i * 331.7) % 1400 - 60).toFixed(0)}" r="${3 + ((i * 7) % 5)}" fill="#fff" opacity=".55"/>`).join('')
    + linija(t.put, 'stroke="#12305c" stroke-width="126" opacity=".45" transform="translate(6 12)"')
    + STRANE.map((s) => linija([[4, 6], t.put[(s * 10 + 39) % 40]!], 'stroke="#dcebfb" stroke-width="210"', '')).join('')
    + linija(t.put, 'stroke="#fff" stroke-width="112"')
    + STRANE.map((s) => led(t, s * 10 + 5)).join('')
    + `<g transform="translate(450 650)" stroke="#8fc3ee" stroke-width="13" stroke-linecap="round" fill="none">${[0, 60, 120, 180, 240, 300].map((r) => `<path transform="rotate(${r})" d="M0 0V-82M-20-64 0-46 20-64"/>`).join('')}</g>`
    + dvorista(t, 40)
    + t.put.map((m, p) => (t.prevoz!.polja[p] ? '' : krug(m, 38, 'fill="#9dc2e8"') + krug(m, 30, 'fill="#fff"'))).join('')
    + startovi(t, '<circle r="46" fill="var(--b)"/>')
    + kuce(t, (m) => krug(m, 38, 'fill="var(--b)"') + krug(m, 25, 'fill="var(--s)"'));
}
