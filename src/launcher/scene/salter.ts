import type { ScenaIgre } from './tip';

/** Drveni pečat (viewBox 0 0 120 184, tinta je na dnu). Boje su bez gradijenta, da ne trebaju ID-evi. */
export const PECAT = `<path d="M60 4c21 0 35 15 35 34 0 15-9 24-15 34-5 9-7 21-6 36H46c1-15-1-27-6-36-6-10-15-19-15-34C25 19 39 4 60 4Z" fill="#a8622f"/><path d="M66 5c17 2 29 16 29 33 0 15-9 24-15 34-5 9-7 21-6 36H61c2-17 13-31 16-48 4-22 2-42-11-55Z" fill="#3f1d0c" opacity=".42"/><path d="M36 34c1-12 9-19 19-20" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="7" stroke-linecap="round"/><path d="M40 103h40v15H40z" fill="#e3b85f"/><path d="M62 103h18v15H62z" fill="#7d571b" opacity=".5"/><path d="M12 138c0-14 13-21 31-21h34c18 0 31 7 31 21v22H12z" fill="#9a5729"/><path d="M66 117h11c18 0 31 7 31 21v22H74c2-16 0-31-8-43Z" fill="#3f1d0c" opacity=".42"/><path d="M20 139c1-9 9-14 21-15" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="5" stroke-linecap="round"/><path d="M9 157h102v15H9z" fill="#e3b85f"/><path d="M70 157h41v15H70z" fill="#7d571b" opacity=".5"/><path d="M13 171h94v12H13z" fill="#4b3a8c"/>`;

/** Otisak „Š“ sa sredinom u (0, 0) i poluprečnikom 25. */
export const OTISAK = `<g fill="none" stroke="#4b3a8c" stroke-linecap="round" stroke-linejoin="round"><circle r="23" stroke-width="3.600"/><circle r="17.500" stroke-width="1.300" stroke-dasharray="2.500 3"/><path d="M7-5C5-9.500-7-9-6.700-3.200-6.400 2 7 0 6.600 6.200 6.300 11.800-6.600 11.700-8 7" stroke-width="4"/><path d="M-4.500-15.500 0-12l4.500-3.500" stroke-width="2.800"/></g>`;

/** Registrator na polici: hrbat s naljepnicom i rupom. */
export const registrator = (x: number, dno: number, v: number, b: string, w = 15) =>
  `<rect x="${x}" y="${dno - v}" width="${w}" height="${v}" rx="1.200" fill="${b}"/><rect x="${x + w * 0.2}" y="${dno - v + 6}" width="${w * 0.6}" height="${v * 0.32}" fill="#f3e8cb" opacity=".8"/><circle cx="${x + w / 2}" cy="${dno - 8}" r="${w * 0.17}" fill="#120a04" opacity=".6"/>`;

const BOJE = ['#7d2f2a', '#2f5d57', '#2f4a72', '#6b5a2a', '#4f3a6b'];

/** Šalter: pečat nad zahtjevom, iza njega police s registratorima. Radnja: pečat udari i ostavi otisak. */
export const salter: ScenaIgre = {
  a: '#b08d40',
  b: '#4a3015',
  rub: '#33200d',
  pozadina: `<g opacity=".5"><path d="M-200 91h400v4h-400z" fill="#2a1809"/>${Array.from({ length: 24 }, (_, i) => (i % 7 === 5 ? '' : registrator(-196 + i * 16.4, 91, 36 + ((i * 5) % 4) * 4, BOJE[(i * 3) % 5]!))).join('')}</g><path d="M-200 98h400v40h-400z" fill="#6f4522"/><path d="M-200 98h400v2.600h-400z" fill="#d9a865" opacity=".7"/>`,
  junak: `<g class="r-sa-list"><path d="M2 88 82 78 98 124 12 134Z" opacity=".3"/><path d="M4 82 84 73 99 118 13 128Z" fill="#d8c594"/><path d="M1 80 81 71 97 115 11 125Z" fill="#fffaf0"/><path d="M10 86 34 83.300M12 92 27 90.300" stroke="#a48e66" stroke-width="2.600" stroke-linecap="round"/><g class="r-sa-trag"><g transform="translate(47 100) rotate(-8) scale(.98 .74)">${OTISAK}</g></g></g><g class="r-sa-pecat"><g transform="translate(46 -13) rotate(17) scale(.5)">${PECAT}</g></g>`,
};
