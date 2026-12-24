import type { ScenaIgre } from './tip';

const golub = (x: number, y: number, i: number, dx: number, dy: number, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><g class="r-cu-golub" style="--i:${i};--dx:${dx}px;--dy:${dy}px"><path d="M-7 0c2-5 8-6 12-3l3-3c0-3 5-3 5 0l2 1-2 1c0 6-5 8-10 8-5 0-7-2-10-4l-5 2z" fill="#aeb9c6"/><path d="M8-6c0-3 5-3 5 0 0 2-1 4-3 4-1 0-3-1-2-4z" fill="#5f7f86"/><path class="r-cu-krilo" style="--i:${i}" d="M-4-1C0-9 6-9 7-2 4 1 0 1-4-1z" fill="#8492a3"/><circle cx="11" cy="-6" r=".8" fill="#fff"/></g></g>`;

/** Čuvari čaršije: Sebilj pred zalazak. Radnja: golubovi odlete i vrate se. */
export const cuvariCarsije: ScenaIgre = {
  redovi: ['Čuvari', 'čaršije'],
  a: '#c4682e',
  b: '#3b1d10',
  rub: '#2a140a',
  pozadina: `<circle class="r-cu-svj" cx="118" cy="56" r="74" fill="#ffb84d" opacity=".3"/><circle cx="118" cy="56" r="46" fill="#ffdc8a" opacity=".26"/><path d="M-200 84V64l12-9h22l12 9v-7l14-10h26l12 10v9l10-8h24l12 9V58l14-10h22l12 10v8l14-9h20l10 8v-9l12-9h22l12 9v28z" fill="#2a120a" opacity=".55"/><path d="M-200 98h400v40h-400z" fill="#6d4a35"/><path d="M-200 104h400M-200 110h400M${Array.from({ length: 24 }, (_, i) => `${-196 + i * 16} 98v6m8 0v6`).join('M')}" stroke="#2a140a" stroke-width="1.200" opacity=".45" fill="none"/>`,
  junak: `<g transform="translate(-17 -14) scale(1.600)"><path d="M46.700 20 48 12l1.300 8z" fill="#e9bd4a" stroke="#e9bd4a" stroke-width="1" stroke-linejoin="round"/><circle cx="48" cy="21.500" r="3.200" fill="#e9bd4a"/><path d="M27 44a21 20 0 0 1 42 0z" fill="#57a68c"/><path d="M48 24c13 1 21 10 21 20H55c1-9-2-16-7-20z" fill="#1f5c4c" opacity=".45"/><path d="M34 36c2-5 5-8 9-9" stroke="#c9f0de" stroke-width="2" stroke-linecap="round" fill="none" opacity=".7"/><path d="M20 44h56l-8 6.500H28z" fill="#6b3f20"/><path d="M20 44h56l-1.500 1.500h-53z" fill="#a8693a"/><rect x="30" y="50" width="36" height="22" fill="#2a1a10"/><path d="M33 72V58q0-5 5-5t5 5v14zM53 72V58q0-5 5-5t5 5v14z" fill="#ffc766"/><path d="M34 58l8 8M42 58l-8 8M54 58l8 8M62 58l-8 8M34 66l6 6M42 66l-6 6M54 66l6 6M62 66l-6 6" stroke="#7c4b2a" stroke-width="1.300"/><path d="M45.500 50h5v22h-5z" fill="#7c4b2a"/><rect x="25" y="72" width="46" height="6" rx="1.500" fill="#e6dcc8"/><rect x="20" y="78" width="56" height="7" rx="1.500" fill="#c9bda6"/></g>${golub(24, 116, 0, -34, -74)}${golub(90, 118, 1, 8, -92, .9)}${golub(24, 55, 2, -26, -52, .85)}`,
};
