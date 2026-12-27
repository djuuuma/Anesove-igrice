import type * as THREE from 'three';
import type { MjestoScena } from '../../ugovor';
import type { Alat } from '../alat';
import type { Posao } from '../likovi/posao';
import { paleta } from './doba';
import { Gradja, kuca, prozori } from './gradja';
import { NA_VALU, PUTUJE_30, PUTUJE_60, VODA } from './napolju';
import { covjek, drvo, golub, mat, otvor, sebilj } from './predmeti';
import type { OpisPjesaka } from './prolaznici';
import { slozi } from './prozor';
import { brdo, mj, mjera, naPadini, teren, X, Y, type Brdo } from './ravan';
import { krosnje, naslikaj, type OpisSlike } from './slike';

/**
 * Sarajevo rano ujutro: magla leži u kotlini i diže se dok igrač gleda, pa izađu mahale s munarama,
 * Vijećnica uz Miljacku i Šeher-Ćehajinu ćupriju, žuti tramvaj, Sebilj i žičara prema Trebeviću.
 */
type T3 = [number, number, number];

export const JUTRO = paleta(6.2, 19.0, {
  jutro: { gore: '#6d9ccc', sredina: '#bcd3de', dolje: '#f8e6c8', oblaci: '#fffaf0', sunce: '#ffe4b0', jako: 1.2, nebo: '#b0c4d4', tlo: '#98988c', magla: '#dfe6ea', unutra: '#ffe6bc', jacina: 2.4 },
  podne: { gore: '#5a9ad4', sredina: '#aed0e4', dolje: '#ecf0e6', oblaci: '#ffffff', sunce: '#fff0cc', jako: 1.3, nebo: '#b6cbdc', tlo: '#a09e90', magla: '#dde6ec', unutra: '#fff0d0', jacina: 2.7 },
  popodne: { gore: '#5f94c6', sredina: '#c0d0d4', dolje: '#fbe0b0', oblaci: '#fff2dc', sunce: '#ffd99c', jako: 1.25, nebo: '#b2bfca', tlo: '#a4967e', magla: '#e6dfd4', unutra: '#ffd89c', jacina: 2.5 },
});

const LIJEVO: Brdo = { z: -37.5, greben: [[-9, 8.7], [-4, 8.45], [-1.6, 7.95], [0.2, 7.2], [1.7, 6.4], [3.2, 5.4]], dno: 4.6, magla: 0.24, gusto: 1.5, sjeme: 4, neravno: 0.1, boje: ['#ffffff', '#dfe4d0'], smreka: 22, visinaSmreke: 0.2, krosnje: ['#2f5236', '#4a7340', '#7a9a52'] };
const DESNO: Brdo = { z: -37, greben: [[2.6, 5.3], [4.0, 6.15], [5.3, 7.0], [6.8, 7.8], [9, 8.4], [14, 8.6]], dno: 4.6, magla: 0.22, gusto: 1.5, sjeme: 12, neravno: 0.1, boje: ['#ffffff', '#dfe4d0'], smreka: 20, visinaSmreke: 0.2, krosnje: ['#2f5236', '#4a7340', '#7a9a52'] };

function munara(g: Gradja, m: THREE.Matrix4) {
  g.kutija(-0.55, 0, 0, 0.8, 0.5, 0.7, '#f4efe2', m, { bez: 'dzg' });
  g.obrtno(-0.55, 0.5, 0, [[0.62, 0, '#7a6a5c'], [0, 0.42, '#93836f']], 4, m, false, Math.PI / 4);
  g.obrtno(0, 0, 0, [[0.11, 0, '#ece6d8'], [0.08, 0.5, '#f7f2e6'], [0.075, 1.55, '#f7f2e6'], [0.14, 1.64, '#e2dccc'], [0.14, 1.72, '#e2dccc'], [0.07, 1.73, '#f7f2e6'], [0.07, 2.0, '#f7f2e6'], [0.1, 2.01, '#5f6b72'], [0, 2.6, '#7d8a92']], 7, m, true);
}

function* mahale(g: Gradja): Posao<void> {
  const zid = ['#f2ead8', '#e9e2d4', '#f6f1e4', '#e6d6b8', '#efe0c4'], krov = ['#a84c34', '#9a412c', '#b85c40', '#8f3f2e'];
  let i = 0;
  const L: readonly (readonly [Brdo, readonly (readonly [number, number])[]])[] = [
    [LIJEVO, [[-2.1, 7.55], [-1.45, 7.4], [-0.8, 7.2], [-0.15, 6.95], [0.45, 6.72], [-1.75, 7.05], [-1.1, 6.9], [-0.45, 6.7], [0.2, 6.5], [0.85, 6.4], [-2.1, 6.62], [-1.45, 6.55], [-0.75, 6.4], [0, 6.24], [1.3, 6.15], [1.75, 5.9]]],
    [DESNO, [[7.6, 7.6], [6.95, 7.4], [6.3, 7.1], [7.4, 7.15], [6.7, 6.9], [6.0, 6.75], [7.8, 6.75], [7.15, 6.62], [6.45, 6.5], [5.75, 6.4], [7.6, 6.3], [6.9, 6.22]]],
  ];
  for (const [b, kuce] of L)
    for (const [x, y] of kuce) {
      g.magla = 0.1 + 0.07 * (y - 5);
      kuca(g, { w: 1.05 + 0.25 * Math.sin(i * 2.7), h: 0.75 + 0.2 * Math.sin(i * 1.3), d: 0.9, zid: zid[i % 5]!, krov: krov[(i * 3) % 4]!, k: 0.5, snijeg: 0, prozori: [2, 2], cetiri: i % 4 !== 3, zabat: i % 4 === 3 }, mj(x, y - 0.12, naPadini(b, x, y) + 0.5, 0.34, 0.5 * Math.sin(i * 3.1)));
      if (i++ % 7 === 6) yield;
    }
  for (const [b, x, y, v] of [[LIJEVO, -1.15, 7.1, 0.42], [LIJEVO, 0.62, 6.42, 0.46], [DESNO, 7.3, 6.95, 0.42], [DESNO, 6.1, 6.4, 0.42]] as const) {
    g.magla = 0.14;
    munara(g, mj(x, y - 0.1, naPadini(b, x, y) + 0.75, v));
  }
  g.magla = 0;
}

/** Vijećnica: pruge boje opeke i okera, istureni srednji dio s arkadama i kruništem. */
function* vijecnica(g: Gradja, m: THREE.Matrix4): Posao<void> {
  const p = ['#e0a868', '#c9683e'] as const;
  const zid = (x: number, w: number, h: number, z: number, d: number) => {
    const n = Math.round(h / 0.085);
    for (let i = 0; i < n; i++) g.kutija(x, (i * h) / n, z, w, h / n, d, p[i % 2]!, m, { bez: i < n - 1 ? 'dgz' : 'dz', vrh: '#a8937a' });
    // Vijenac s kruništem.
    g.kutija(x, h, z, w * 1.02, 0.05, d * 1.02, '#ecd2a0', m, { bez: 'dz' });
    const k = Math.round(w / 0.11);
    for (let i = 0; i < k; i++) g.kutija(x - w / 2 + ((i + 0.5) / k) * w, h + 0.05, z + d / 2 - 0.03, 0.055, 0.08, 0.04, '#e6bc82', m, { bez: 'dz' });
  };
  zid(-0.95, 1.1, 1.22, 0, 0.8);
  zid(0.95, 1.1, 1.22, 0, 0.8);
  yield;
  zid(0, 0.95, 1.42, 0.14, 0.9);
  for (const [i, x] of [-1.32, -1.0, -0.68, 0.68, 1.0, 1.32].entries()) for (const [y, h] of [[0.12, 0.3], [0.68, 0.38]] as const) {
    otvor(g, x, y, 0.19, h, 0.405, '#f2dcae', m, 5);
    g.sjaj = (i + Math.round(y * 10)) % 3 ? 0.9 : 0.1;
    otvor(g, x, y + 0.02, 0.13, h - 0.05, 0.411, '#46525c', m, 5);
    g.sjaj = 0;
  }
  // Ulaz: tri luka dolje, pet gore (loža).
  for (const x of [-0.29, 0, 0.29]) {
    otvor(g, x, 0.06, 0.25, 0.44, 0.595, '#f2dcae', m, 6);
    otvor(g, x, 0.06, 0.18, 0.39, 0.601, '#4a3426', m, 6);
  }
  for (let i = 0; i < 5; i++) {
    otvor(g, -0.34 + i * 0.17, 0.66, 0.15, 0.44, 0.595, '#f2dcae', m, 5);
    g.sjaj = 0.9;
    otvor(g, -0.34 + i * 0.17, 0.68, 0.1, 0.39, 0.601, '#4a4640', m, 5);
    g.sjaj = 0;
  }
  // Kupola srednje dvorane.
  g.obrtno(0, 1.42, -0.1, [[0.5, 0, '#8a9490'], [0.42, 0.16, '#97a29d'], [0.1, 0.3, '#a8b3ae'], [0, 0.32, '#a8b3ae']], 6, m, true);
}

/** Austrougarska fasada na keju. */
function fasada(g: Gradja, m: THREE.Matrix4, w: number, katova: number, nx: number, zid: string, krov: string) {
  const k = 0.42, h = katova * k + 0.1;
  g.kutija(0, 0, 0, w, h, 0.8, zid, m, { bez: 'dzg' });
  g.kutija(0, 0, 0, w * 1.01, 0.4, 0.82, '#b8ac98', m, { bez: 'dzg' });
  g.kutija(0, h - 0.03, 0, w * 1.04, 0.07, 0.9, '#f0e8d6', m, { bez: 'dz' });
  g.kutija(0, 0.44, 0, w * 1.02, 0.03, 0.86, '#f0e8d6', m, { bez: 'dz' });
  prozori(g, nx, katova, w, h, 0.41, m, false, 0.02, 0.97);
  g.lice([[-w / 2, h + 0.04, 0.44], [w / 2, h + 0.04, 0.44], [w / 2 - 0.12, h + 0.36, 0.12], [-w / 2 + 0.12, h + 0.36, 0.12]], krov, m);
  g.lice([[-w / 2 + 0.12, h + 0.36, 0.12], [w / 2 - 0.12, h + 0.36, 0.12], [w / 2 - 0.12, h + 0.36, -0.4], [-w / 2 + 0.12, h + 0.36, -0.4]], krov, m);
}

/** Tramvaj (Stadler Tango, žut s crnim pojasom prozora); dužina 1, ide prema +x. */
function tramvaj(g: Gradja, m: THREE.Matrix4) {
  const s = 0.045, h = 0.125;
  for (let k = 0; k < 3; k++) {
    const x = -0.335 + k * 0.335, w = 0.322;
    g.kutija(x, 0.012, 0, w, 0.024, s * 2, '#3a3f44', m, { bez: 'dz' });
    g.kutija(x, 0.034, 0, w, h - 0.034, s * 2, '#f0c020', m, { bez: 'dz', vrh: '#d9dde0' });
    g.sjaj = 0.85;
    g.lice([[x - w / 2 + 0.006, 0.06, s + 0.001], [x + w / 2 - 0.006, 0.06, s + 0.001], [x + w / 2 - 0.006, 0.104, s + 0.001], [x - w / 2 + 0.006, 0.104, s + 0.001]], '#22282e', m);
    for (const d of [-0.07, 0.07]) g.lice([[x + d - 0.02, 0.02, s + 0.0014], [x + d + 0.02, 0.02, s + 0.0014], [x + d + 0.02, 0.104, s + 0.0014], [x + d - 0.02, 0.104, s + 0.0014]], '#2c343c', m);
    g.sjaj = 0;
    if (k < 2) g.kutija(x + 0.1675, 0.02, 0, 0.016, 0.095, s * 1.8, '#1c1e20', m, { bez: 'dz' });
  }
  g.sjaj = 0.85;
  g.lice([[0.489, 0.05, s], [0.489, 0.05, -s], [0.475, 0.112, -s], [0.475, 0.112, s]].map(([a, b, c]): T3 => [a! + 0.003, b!, c!]), '#22282e', m);
  g.sjaj = 3;
  g.kutija(0.49, 0.036, s - 0.012, 0.006, 0.01, 0.016, '#fff6d8', m, { bez: 'dzl' });
  g.kutija(-0.496, 0.036, s - 0.012, 0.006, 0.01, 0.016, '#c01a10', m, { bez: 'dzr' });
  g.sjaj = 0;
  // Pantograf.
  g.lice([[-0.02, h, 0.004], [0.0, h, 0.004], [0.045, h + 0.028, 0.004], [0.035, h + 0.028, 0.004]], '#3a3f44', m);
  g.lice([[0.035, h + 0.028, 0.004], [0.045, h + 0.028, 0.004], [0.0, h + 0.055, 0.004], [-0.01, h + 0.055, 0.004]], '#3a3f44', m);
}

/** Žičara prema Trebeviću: užad, stubovi i gondole koje putuju gore i dolje. */
function zicara(g: Gradja) {
  const A: T3 = [-1.2, 6.2, -34], B: T3 = [5.3, 8.08, -44];
  const u = (p: T3): T3 => [X(p[0], p[2]), Y(p[1], p[2]), p[2]];
  const a = u(A), b = u(B);
  g.magla = 0.2;
  for (const dy of [0, 0.16]) {
    const w = 0.022;
    g.lice([[a[0], a[1] + dy - w, a[2]], [b[0], b[1] + dy - w, b[2]], [b[0], b[1] + dy + w, b[2]], [a[0], a[1] + dy + w, a[2]]], '#4a5058');
  }
  for (const t of [0.22, 0.62, 0.99]) {
    const p: T3 = [A[0] + (B[0] - A[0]) * t, 0, a[2] + (b[2] - a[2]) * t], y = a[1] + (b[1] - a[1]) * t;
    g.kutija(X(A[0], a[2]) + (b[0] - a[0]) * t, y - 1.5, p[2], 0.1, 1.62, 0.1, '#7d868c', undefined, { bez: 'dz' });
    g.kutija(a[0] + (b[0] - a[0]) * t, y + 0.06, p[2], 0.7, 0.07, 0.08, '#6a737a', undefined, { bez: 'dz' });
  }
  const gondola = (x: number, y: number, zz: number, boja: string) => {
    const m = mat(x, y, zz, 0.85);
    g.kutija(0, -0.18, 0, 0.03, 0.2, 0.03, '#3a4046', m, { bez: 'dg' });
    g.kutija(0, -0.72, 0, 0.6, 0.14, 0.42, boja, m, { bez: 'z' });
    g.sjaj = 0.8;
    g.kutija(0, -0.58, 0, 0.58, 0.3, 0.4, '#2c363e', m, { bez: 'dz' });
    g.sjaj = 0;
    g.kutija(0, -0.28, 0, 0.62, 0.09, 0.44, boja, m, { bez: 'z' });
  };
  for (let i = 0; i < 4; i++) {
    const c = ['#a8201c', '#c62a22'][i % 2]!;
    g.mice(PUTUJE_60, b[0] - a[0], b[1] - a[1], b[2] - a[2], i * 0.25, () => gondola(a[0], a[1], a[2], c));
    g.mice(PUTUJE_60, a[0] - b[0], a[1] - b[1], a[2] - b[2], i * 0.25 + 0.12, () => gondola(b[0], b[1] + 0.16, b[2], c));
  }
  g.magla = 0;
}

function* kej(g: Gradja): Posao<void> {
  teren(g, { x: [-8, 13], blizu: [4.6, -28.4], daleko: [5.2, -33], sjeme: 4, boja: '#b8b0a2', mrlje: '#a39b8c', kvrge: 0.01, magla: [0.2, 0], mreza: [14, 2] });
  // Šine i kontaktna mreža.
  for (const y of [4.72, 4.82]) g.kutija(0, 0, 0, 16, 0.012, 0.03, '#6a6e72', mj(2.6, y, -29.2 - (y - 4.72) * 4), { bez: 'dz' });
  fasada(g, mj(-2.05, 4.92, -31.2, 0.74, 0.12), 1.9, 3, 5, '#e6c48a', '#8a4a38');
  fasada(g, mj(-0.62, 4.9, -31.4, 0.74, 0.04), 1.6, 4, 4, '#cfd6c4', '#6f5a50');
  fasada(g, mj(0.6, 4.9, -31.4, 0.74, 0), 1.45, 3, 4, '#e0a890', '#8a4a38');
  yield;
  fasada(g, mj(7.0, 4.9, -31.2, 0.74, -0.1), 1.9, 3, 5, '#ecdcb8', '#7a4a3c');
  yield* vijecnica(g, mj(3.95, 4.86, -30.8, 1.24, -0.05));
  yield;
  for (const [x, v, s] of [[1.62, 0.9, 3], [5.9, 0.95, 6], [-1.4, 0.62, 9]] as const) drvo(g, mj(x, 4.74, -29.8, v), { sjeme: s, daleko: true, sara: 0.12 });
  // Dva tramvaja se mimoiđu.
  for (const [i, [y, z, ry]] of ([[4.66, -29.05, 0], [4.78, -29.6, Math.PI]] as const).entries()) {
    const W = 26 * mjera(z), M = mj(i ? 15 : -10, y, z, 5.2, ry);
    g.mice(PUTUJE_30, i ? -W : W, 0, 0, 0.1 + i * 0.45, () => tramvaj(g, M));
  }
  // Zid korita, Miljacka i ćuprija.
  for (let i = 0; i < 24; i++) g.kutija(0, 0, 0, 0.72, 0.46, 0.14, ['#b3a994', '#a39984', '#c0b7a2'][i % 3]!, mj(-6 + i * 0.72, 4.16, -28.2), { bez: 'dz', vrh: '#d6cebc' });
  g.sjaj = VODA * 0.75;
  teren(g, { x: [-8, 13], blizu: [3.42, -25], daleko: [4.2, -28.3], sjeme: 5, boja: '#6f8a72', mrlje: '#8a9478', kvrge: 0.01, mreza: [16, 3] });
  g.sjaj = 0;
  yield;
  // Šeher-Ćehajina ćuprija: četiri luka preko vode, prema gledaocu ukoso.
  const C = mj(1.35, 3.62, -26.2, 1, 0.1), kamen = ['#d0c4a8', '#c2b698', '#dbd0b6'], n = 32, L = 2.5;
  const gore = (x: number) => 0.74 - 0.045 * x * x, dolje = (x: number) => {
    for (const c of [-1.5, -0.5, 0.5, 1.5]) if (Math.abs(x - c) < 0.38) return 0.56 * Math.sqrt(1 - ((x - c) / 0.38) ** 2);
    return 0;
  };
  for (let k = 0; k < n; k++) {
    const a = -L + (2 * L * k) / n, b = a + (2 * L) / n;
    g.lice([[a, dolje(a), 0.3], [b, dolje(b), 0.3], [b, gore(b), 0.3], [a, gore(a), 0.3]], kamen[k % 3]!, C);
    g.lice([[a, gore(a), 0.33], [b, gore(b), 0.33], [b, gore(b) + 0.13, 0.33], [a, gore(a) + 0.13, 0.33]], '#e2d9c2', C);
    g.lice([[a, gore(a) + 0.13, 0.33], [b, gore(b) + 0.13, 0.33], [b, gore(b) + 0.13, -0.3], [a, gore(a) + 0.13, -0.3]], '#efe7d4', C);
    if (dolje(a) + dolje(b) > 0) g.lice([[a, dolje(a), -0.3], [b, dolje(b), -0.3], [b, dolje(b), 0.3], [a, dolje(a), 0.3]], '#7d745f', C);
  }
}

function* carsija(g: Gradja): Posao<void> {
  // Kaldrma.
  teren(g, { x: [-6, 11], blizu: [0.7, -18.25], daleko: [3.5, -25.2], sjeme: 11, boja: '#c2b8a6', mrlje: '#a89e8c', kvrge: 0.02, mreza: [30, 10] });
  for (let i = 0; i < 110; i++) {
    const t = (i * 0.377) % 1, M = mj(-3.4 + ((i * 0.618) % 1) * 12, 0.95 + t * 2.3, -18.8 - t * 5.4, 1);
    g.lice([[-0.15, 0.01, 0.12], [0.15, 0.01, 0.12], [0.15, 0.01, -0.12], [-0.15, 0.01, -0.12]], ['#d3cabb', '#b3a998', '#9f9585'][i % 3]!, M);
  }
  const S = mj(6.15, 1.75, -21.2, 4.9, Math.PI / 8);
  sebilj(g, S);
  yield;
  for (let i = 0; i < 9; i++) golub(g, mj(3.6 + 2.6 * ((i * 0.618) % 1), 1.6 + 0.9 * ((i * 0.377) % 1), -20.4 - 2.2 * ((i * 0.377) % 1), 5.4, i * 1.9));
  // Kazandžijska radnja: drveni ćepenak i bakar.
  const D = mj(-1.55, 1.75, -21.0, 1.75, 0.3);
  g.kutija(0, 0, 0, 1.7, 1.55, 0.9, '#efe6d2', D, { bez: 'dzg' });
  g.kutija(0, 0, 0.46, 1.5, 0.48, 0.12, '#6a4428', D, { bez: 'dz', vrh: '#8f5f38' });
  g.kutija(0, 0.48, 0.44, 1.44, 0.8, 0.02, '#3a2416', D, { bez: 'dzg' });
  for (const x of [-0.75, 0.75]) g.kutija(x, 0, 0.5, 0.1, 1.5, 0.1, '#7a4e2c', D, { bez: 'dz' });
  // Strmi krov od ćeramide.
  g.lice([[-1.05, 1.42, 0.95], [1.05, 1.42, 0.95], [0.9, 2.05, 0], [-0.9, 2.05, 0]], ['#8f4a34', '#8f4a34', '#b0604a', '#b0604a'], D);
  g.lice([[1.05, 1.42, 0.95], [1.05, 1.42, -0.6], [0.9, 2.05, 0]], '#7a3f2c', D);
  g.lice([[-1.05, 1.36, 0.95], [1.05, 1.36, 0.95], [1.05, 1.42, 0.95], [-1.05, 1.42, 0.95]], '#5f3a24', D);
  const bakar = ['#8a4420', '#c8733a', '#f0a868'];
  for (let i = 0; i < 6; i++) {
    const x = -0.6 + i * 0.24;
    // Džezve i ibrici na tezgi, tepsije na zidu.
    if (i % 2) g.obrtno(x, 0.5, 0.48, [[0.07, 0, bakar[0]!], [0.09, 0.05, bakar[1]!], [0.04, 0.15, bakar[2]!], [0.06, 0.2, bakar[2]!]], 8, D, true);
    else g.obrtno(x, 0.5, 0.48, [[0.06, 0, bakar[0]!], [0.1, 0.08, bakar[1]!], [0.05, 0.2, bakar[2]!], [0.035, 0.28, bakar[1]!], [0.05, 0.32, bakar[2]!], [0, 0.4, bakar[2]!]], 8, D, true);
    const R = D.clone().multiply(mat(x, 0.98 + 0.12 * (i % 2), 0.47));
    for (let k = 0; k < 10; k++) {
      const q = (j: number, r: number): T3 => [Math.sin((j / 10) * 6.2832) * r, Math.cos((j / 10) * 6.2832) * r, 0];
      g.lice([q(k + 1, 0.11), q(k, 0.11), [0, 0, 0.01]], [bakar[1]!, bakar[1]!, bakar[2]!], R);
    }
  }
  covjek(g, D.clone().multiply(mat(0.62, 0.16, 0.72, 0.95, 0.2)), { gore: '#5a4a3c', dolje: '#3a3530', kosa: '#8f8a86' });
  for (const [x, y, z, v, ry, gore, dolje, k] of [[1.6, 2.5, -22.8, 1.35, 2.7, '#3f5a7a', '#3a3a44', '#2c1c14'], [2.35, 2.55, -23, 1.3, 3.5, '#b85040', '#4a4a5a', '#8a5a2c'], [4.35, 2.4, -22.4, 1.4, 1.2, '#6a7a5a', '#5a4a3a', '#5a5048']] as const) covjek(g, mj(x, y, z, v, ry), { gore, dolje, kosa: k });
}

function* gradi(g: Gradja): Posao<void> {
  // Trebević u dnu kotline.
  brdo(g, { z: -45, greben: [[-10, 7.6], [-5, 7.5], [-2, 7.3], [0.6, 7.35], [2.6, 7.7], [4.2, 8.1], [5.4, 8.2], [7, 7.9], [10, 7.7], [15, 7.6]], dno: 5, magla: 0.5, gusto: 2, sjeme: 3, neravno: 0.11, boje: ['#dfe8dc', '#cddacb'] });
  yield;
  brdo(g, LIJEVO);
  yield;
  brdo(g, DESNO);
  yield;
  yield* mahale(g);
  yield;
  zicara(g);
  yield;
  yield* kej(g);
  yield;
  yield* carsija(g);
  // Vrane, jer su i one ustale rano.
  for (let i = 0; i < 3; i++) {
    const M = mj(0.6 + i * 0.5, 6.7 + 0.2 * (i % 2), -30, 0.3);
    g.mice(NA_VALU, 0, 0, 0, i * 0.3, () => { for (const s of [-1, 1]) g.lice(s > 0 ? [[0, 0, 0], [0.5, 0.18, 0], [0.42, 0.05, 0]] : [[-0.42, 0.05, 0], [-0.5, 0.18, 0], [0, 0, 0]], '#2c3036', M); }, M);
  }
}

export const LJUDI_SARAJEVO: readonly OpisPjesaka[] = [
  { kaput: '#4a5a72', rub: '#c9a04a', hlace: '#3a3a40', cizme: '#2f2722', dno: 3.8, nosi: 'torba', brzina: 1.6, noge: 'cipele', glava: 'sesir', kosa: '#a8a29a' },
  { kaput: '#a83a4a', rub: '#efe6d2', hlace: '#2f3a52', cizme: '#6a3a26', dno: 3.3, nosi: 'kesa', brzina: 1.4, noge: 'cizme', glava: 'kosa', kosa: '#3a2216' },
  { kaput: '#3f7a5a', rub: '#e0b84a', hlace: '#4a5272', cizme: '#efe8dc', dno: 4.9, nosi: 'ruksak', brzina: 1.85, noge: 'cipele', glava: 'kacket', kosa: '#2c1c14' },
];

/** Slika terena; dijeli je i dolazak. */
export const TEREN_SARAJEVO: OpisSlike = ['mjesto-kotlina', 1024, 512, krosnje({
  tlo: '#76985a', mrlje: ['#8aac64', '#5f8650', '#9cb46c'], krosnje: [['#2f5a3a', '#4f8048'], ['#3c6a3a', '#689250'], ['#2a4f38', '#467244'], ['#55803c', '#8aae58']], vel: 21, gusto: 0.7, smreka: 0.35,
})];

export function* pogledSarajevo(alat: Alat): Posao<MjestoScena> {
  const slika = yield* naslikaj(alat, ...TEREN_SARAJEVO);
  return yield* slozi(alat, {
    id: 'sarajevo', slika, g: new Gradja(), gradi, paleta: JUTRO, prolaznici: LJUDI_SARAJEVO, oblacno: 0.34,
    dim: [[-0.5, 6.0, -31.2, 0.2], [0.75, 5.95, -31.2, 0.2], [6.9, 7.5, -34, 0.2]],
    svjetla: [[-1.55, 3.3, -20.3, 2.2], [4.3, 5.6, -30, 2.4], [-0.4, 5.6, -30.8, 2], [6.15, 3.6, -20.6, 1.8]],
    kotlina: [7.5, 4.4],
    vrijeme(v, t) {
      // Magla se diže oko minutu, a vraća se tek poslije nekoliko minuta i nikad do kraja.
      const c = t % 270, gusta = t < 270 ? 1 : 0.8;
      v.magla = gusta * (1 - Math.min(1, Math.max(0, (c - 6) / 64)) + Math.min(1, Math.max(0, (c - 235) / 35)));
      v.vjetar = 0.16 + 0.05 * Math.sin(t * 0.2);
    },
  });
}
