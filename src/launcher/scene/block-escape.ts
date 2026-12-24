import { C, kocka } from './dijelovi';
import type { ScenaIgre } from './tip';

/** Block Escape: brda, tabla s vratima i balon. Radnja: vrata zasvijetle, balon se digne. */
export const blockEscape: ScenaIgre = {
  redovi: ['Block', 'Escape'],
  a: '#3bb3cf',
  b: '#125069',
  rub: '#0c3b4e',
  pozadina: `<path d="M-160 24a8 8 0 0 1 8-8 13 13 0 0 1 25-3 9 9 0 0 1 14 11zM2 40a7 7 0 0 1 7-7 11 11 0 0 1 21-2 8 8 0 0 1 12 9zM134 22a5 5 0 0 1 5-5 8 8 0 0 1 15-2 6 6 0 0 1 9 7z" fill="#fff" opacity=".42"/><path d="M-200 82Q-120 48-40 74T90 66 200 80V120H-200Z" fill="#2f8f6b"/><path d="M-200 98Q-90 74 10 92T200 90V120H-200Z" fill="#257454"/>`,
  junak: `<rect x="24" y="80" width="78" height="60" rx="9" fill="#8a6a43"/><rect x="24" y="77" width="78" height="60" rx="9" fill="#dcc69c"/><rect x="31" y="84" width="64" height="50" rx="5" fill="#4f7f3f"/><path d="M31 100h64M31 116h64M47 84v44M63 84v44M79 84v44" stroke="#fff" opacity=".13"/><rect class="r-be-vrata" x="53" y="76" width="28" height="9" rx="2" fill="#7fb0ff" opacity=".35"/>${kocka(33, 88, C.cr, 15)}${kocka(33, 103, C.cr, 15)}<g class="r-be-zuti">${kocka(64, 104, C.zu, 15)}${kocka(79, 104, C.zu, 15)}</g><g class="r-be-balon"><path d="M55 44 58 66M79 44 76 66" stroke="#5c3c21" stroke-width="1.600"/><path d="M67-2C48-2 39 11 39 23c0 11 10 17 17 23h22c7-6 17-12 17-23C95 11 86-2 67-2Z" fill="#e2483f"/><path d="M67-2c-9 5-14 14-14 25 0 11 5 17 9 23h10c4-6 9-12 9-23C81 12 76 3 67-2Z" fill="#ffd25a"/><path d="M67-2C86-2 95 11 95 23c0 11-10 17-17 23h-6C88 36 88 12 67-2Z" opacity=".16"/><path d="M47 14c1-5 4-9 8-11" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".6"/>${kocka(56, 65, C.pl, 22)}</g>`,
};
