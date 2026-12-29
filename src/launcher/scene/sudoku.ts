import type { ScenaIgre } from './tip';

export const PLAVA = '#2458b8';
const TAMNA = '#1a1c23';
export const ZUTA = '#ffd23e';

/** Cifre 1–9 (Rubik, kao u igri): visina 100, sredina u (0, 0), samo relativne komande. */
const CIFRE = [
  'm9 50q-2 0-3-1q-1-1-1-3v-71l-20 16q-2 1-3 1q-1 0-2-2l-7-9q-1-1-1-3q0-1 1-2l33-25q1-1 2-1h17q1 0 2 1q1 1 1 3v92q0 2-1 3q-1 1-2 1z',
  'm-35 50q-2 0-3-1q-1-1-1-3v-8q0-1 1-3q0-2 3-4l19-19c20-16 29-24 29-32q0-6-3-10q-3-3-10-3c-9 0-13 6-15 14q0 2-1 2q-2 1-3 1h-15q-2 0-2-1q-1-1-1-2c0-17 14-33 37-33c24 0 37 13 37 31c0 14-9 23-24 35l-16 17h38q2 0 3 1q1 1 1 2v12q0 2-1 3q-1 1-3 1z',
  'm0 51c-28 0-40-15-41-27q0-1 1-2q1-1 3-1h15q2 0 3 1q1 1 2 2c2 7 9 9 17 9q8 0 13-4q4-3 4-10q0-7-4-10q-5-3-12-3h-16q-1 0-2-1q-1-1-1-2v-7q0-2 1-3q0-1 1-2l25-23h-41q-1 0-2-1q-1-1-1-2v-11q0-2 1-3q1-1 2-1h64q1 0 2 1q1 1 1 3v10q0 1 0 2q-1 2-2 2l-23 23h1c17 2 30 11 30 29c0 19-18 31-41 31z',
  'm9 50q-2 0-3-1q-1-1-1-3v-17h-45q-1 0-2-1q-1-1-1-2v-12q0-1 0-2q1-1 1-2l42-58q2-2 5-2h19q1 0 2 1q1 1 1 3v56h13q1 0 2 1q1 1 1 3v12q0 1-1 2q-1 1-2 1h-13v17q0 2-1 3q-1 1-2 1zm-30-39h27v-38z',
  'm0 52c-26 0-39-15-40-30q0-1 1-2q1-1 2-1h16q2 0 3 1q1 1 2 2c2 8 8 11 16 11c9 0 17-6 17-17c0-9-8-15-17-15c-10 0-12 6-16 6h-16q-1 0-2-1q-1-1-1-3l5-49q0-2 1-3q2-1 3-1h56q1 0 2 1q1 1 1 3v11q0 1-1 2q-1 1-2 1h-42l-2 21q3-1 7-3q5-1 12-1c18 0 35 12 35 32c0 21-15 35-40 35z',
  'm0 51c-25 0-41-15-41-35c0-12 8-23 12-28l25-35q1-1 2-2q1-1 3-1h16c3 0 4 4 3 5l-20 27q1 0 3 0q1-1 2-1c19 1 36 15 36 35c0 19-16 35-41 35zm0-18c9 0 18-6 18-17q0-6-3-9c-8-13-32-10-32 9c0 11 8 17 17 17z',
  'm-20 50q-1 0-2-1q-1-1-1-2q0-1 1-1l33-77h-43q-2 0-3-1q-1-1-1-2v-12q0-2 1-3q1-1 3-1h64q2 0 3 1q1 1 1 3v10q0 2 0 4q-1 1-2 3l-33 76q-1 0-2 2q-1 1-3 1z',
  'm0 51c-27 0-41-13-41-31q0-8 4-14q4-6 10-9q-5-3-7-8q-3-6-3-12c0-16 12-28 37-28c25 0 37 11 37 28q0 6-3 11q-3 6-8 9q7 3 11 9q4 6 4 14c0 18-14 31-41 31zm0-16c10 0 18-6 18-15c0-9-8-14-18-14c-10 0-18 5-18 14c0 9 8 15 18 15zm0-45c9 0 16-5 16-12c0-8-7-13-16-13c-9 0-16 5-16 13c0 7 7 12 16 12z',
  'm-19 50c-2 0-3-3-3-4q1-1 1-1l20-28q-2 0-5 0c-18-1-34-14-34-33c0-18 13-35 40-35c26 0 40 15 40 34c0 13-7 22-14 31l-24 33q0 1-1 2q-2 1-4 1zm19-50c9 0 17-6 17-16c0-11-8-17-17-17c-9 0-17 6-17 17c0 10 8 16 17 16z',
];

type Cifra = readonly [n: number, x: number, y: number];
/** Sve cifre jedne boje su jedan `path`; `v` je visina cifre, a (x, y) njena sredina. */
export const cifre = (lista: readonly Cifra[], v: number, boja: string) =>
  `<path transform="scale(${v / 100})" d="${lista.map(([n, x, y]) => `M${Math.round((x * 100) / v)} ${Math.round((y * 100) / v)}${CIFRE[n - 1]}`).join('')}" fill="${boja}"/>`;

/** Ispravan sudoku po redovima; slovo a–i je broj koji je upisao igrač (plav), `*` je žuto polje. */
const REDOVI = ['.1.3.7..4', '3.4.f.1.7', '.f.1.4.c.', '7.6b38.4.', '.d.g*1.6.', '.8.64i7.3', '.3.5.2.g.', '4.2.8.3.5', 'a..4.3.2.'];

/**
 * Bijele kutije 3×3 stranice `s` sa svojim brojevima: `k` je koja je na tabli (0–8), (x, y) njena
 * sredina. `ispod` se crta na bijelom, a ispod linija i brojeva.
 */
export function kutije(mjesta: readonly (readonly [k: number, x: number, y: number])[], s: number, ispod = ''): string {
  const p = Math.round((s / 3) * 100) / 100;
  const dato: Cifra[] = [];
  const moje: Cifra[] = [];
  let bijelo = '';
  let linije = '';
  for (const [k, x, y] of mjesta) {
    const [l, g] = [x - s / 2, y - s / 2];
    bijelo += `<rect x="${l}" y="${g}" width="${s}" height="${s}" rx="${s * 0.15}"/>`;
    linije += `M${l + p} ${g}v${s}m${p} 0v${-s}M${l} ${g + p}h${s}m0 ${p}h${-s}`;
    for (let i = 0; i < 9; i++) {
      const c = REDOVI[Math.floor(k / 3) * 3 + Math.floor(i / 3)]![(k % 3) * 3 + (i % 3)]!;
      const mjesto = [x + ((i % 3) - 1) * p, y + (Math.floor(i / 3) - 1) * p] as const;
      if (/\d/.test(c)) dato.push([+c, ...mjesto]);
      else if (/[a-i]/.test(c)) moje.push([c.charCodeAt(0) - 96, ...mjesto]);
    }
  }
  return `<g fill="#fff">${bijelo}</g>${ispod}<path d="${linije}" stroke="#c3d0ea" stroke-width="${s * 0.022}"/>${cifre(dato, p * 0.7, TAMNA)}${moje.length ? cifre(moje, p * 0.7, PLAVA) : ''}`;
}

/**
 * Tabla junaka: sredina, ugao i uvećanje na slici 104 × 126; `kut` je stranica kutije, a `korak`
 * razmak njihovih sredina prije uvećanja. Iz nje se šire i kutije na izlazu (uvod/izlazi.ts).
 */
export const TABLA = { x: 52, y: 63, ugao: -7, v: 1.12, kut: 30, korak: 33 };
/** Sredina kutije `k` u odnosu na sredinu table. */
export const uTabli = (k: number): [number, number] => [((k % 3) - 1) * TABLA.korak, (Math.floor(k / 3) - 1) * TABLA.korak];
const naTabli = (...koje: number[]) => kutije(koje.map((k) => [k, ...uTabli(k)] as const), TABLA.kut);

/**
 * Sudoku: tabla od devet bijelih kutija i žuto polje. Prva kutija je prazna, da se ime vidi preko nje.
 * Radnja: zadnji broj padne na svoje mjesto i kutija mu odgovori; na ulazu se tad popuni i prva.
 */
export const sudoku: ScenaIgre = {
  // Skoro jedna boja, kao ekran igre.
  a: PLAVA,
  b: '#1c3c8c',
  rub: '#122a63',
  // Veće, jedva vidljive kutije pod istim uglom kao tabla.
  pozadina: `<g class="r-su-iza" transform="translate(113 49) rotate(${TABLA.ugao})" fill="#fff" opacity=".07">${[-3, -2, -1, 0, 1].flatMap((x) => [-1, 0, 1].map((y) => `<rect x="${x * 52 - 24}" y="${y * 52 - 24}" width="48" height="48" rx="7"/>`)).join('')}</g>`,
  junak: `<g transform="translate(${TABLA.x} ${TABLA.y}) rotate(${TABLA.ugao}) scale(${TABLA.v})"><rect x="-52" y="-49" width="104" height="104" rx="9" fill="#17397a"/><rect x="-52" y="-52" width="104" height="104" rx="9" fill="#2f69d4"/><rect x="-48" y="-48" width="30" height="30" rx="4.5" fill="#fff" opacity=".2"/>${naTabli(1, 2, 3, 5, 6, 7, 8)}<g class="r-su-prva">${naTabli(0)}</g><g class="r-su-kutija">${kutije([[4, 0, 0]], TABLA.kut, `<rect class="r-su-sjaj" x="-15" y="-15" width="30" height="30" rx="4.5" fill="${ZUTA}"/>`)}<g class="r-su-broj"><rect x="-7" y="-7" width="14" height="14" rx="3.4" fill="${ZUTA}"/>${cifre([[5, 0, 0]], 9, TAMNA)}</g></g></g>`,
};
