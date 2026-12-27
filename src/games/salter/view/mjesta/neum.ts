import * as THREE from 'three';
import type { MjestoScena } from '../../ugovor';
import type { Alat } from '../alat';
import type { Posao } from '../likovi/posao';
import { paleta } from './doba';
import { Gradja, kuca, prozori } from './gradja';
import { KRUZI, LJETNO, NA_VALU, NA_VJETRU, ODLAZI, VODA, ZIMSKO, type Napolju } from './napolju';
import { covjek, lezaljka, mat, palma, stand, suncobran, type OpisCovjeka } from './predmeti';
import type { OpisPjesaka } from './prolaznici';
import { slozi, type Zivo } from './prozor';
import { brdo, mj, mjera, naPadini, teren, X, Y, type Brdo } from './ravan';
import { krosnje, naslikaj, type OpisSlike } from './slike';

/**
 * Neum ljeti i zimi, dok igrač gleda: ljeti bijela plaža, suncobrani, kupači i izletnički brod u zalivu
 * ispred Kleka i Pelješca; zimi isto to prazno, složene ležaljke, tamno more i jedna mačka.
 */
type T = [number, number, number];

export const LJETO = paleta(5.4, 20.2, {
  jutro: { gore: '#3f8fd8', sredina: '#a3d4ee', dolje: '#f2f0dc', oblaci: '#ffffff', sunce: '#fff0cc', jako: 1.35, nebo: '#bcd8ea', tlo: '#c4bda6', magla: '#cfe4ea', unutra: '#fff0d0', jacina: 2.9 },
  podne: { gore: '#1f78d0', sredina: '#7fc2ee', dolje: '#e8f5f8', oblaci: '#ffffff', sunce: '#fffdf4', jako: 1.5, nebo: '#c4def0', tlo: '#cfcab8', magla: '#d2e8f0', unutra: '#fffdf2', jacina: 3.2 },
  popodne: { gore: '#2f82cc', sredina: '#9dcbe6', dolje: '#f6ecd0', oblaci: '#fffaf0', sunce: '#fff0cc', jako: 1.4, nebo: '#b8d2e4', tlo: '#cdc0a0', magla: '#dfe2da', unutra: '#fff0c8', jacina: 2.9 },
});
const TMURNO = paleta(7.3, 16.4, {
  jutro: { gore: '#7d93a8', sredina: '#a6b5c0', dolje: '#c9cfd0', oblaci: '#d5dade', sunce: '#e4e4dc', jako: 0.55, disk: 0, nebo: '#9db0c0', tlo: '#7f8a90', magla: '#b4c0c8', unutra: '#d5dee6', jacina: 1.2 },
  podne: { gore: '#7a92aa', sredina: '#a2b4c2', dolje: '#c6d0d4', oblaci: '#dbe0e3', sunce: '#eceae0', jako: 0.62, disk: 0, nebo: '#a5b8c8', tlo: '#87939a', magla: '#b2c1ca', unutra: '#dbe4ec', jacina: 1.4 },
  popodne: { gore: '#6f86a0', sredina: '#a0adb8', dolje: '#ccc8c0', oblaci: '#d8d6d2', sunce: '#e8dcc8', jako: 0.55, disk: 0, nebo: '#98aaba', tlo: '#848b90', magla: '#b2b9be', unutra: '#d8dad8', jacina: 1.2 },
  zalazak: { sredina: '#a08c94', dolje: '#c89a80', jako: 0.5, disk: 0, magla: '#a89aa0', jacina: 1.0 },
});

/** Padina iznad obale, s bijelim kućama. */
const OBALA: Brdo = { z: -35, greben: [[2.3, 4.7], [3.2, 5.5], [4.4, 6.7], [5.8, 7.6], [7.4, 8.3], [9.5, 8.8], [14, 9]], dno: 4.4, magla: 0.16, gusto: 1.5, sjeme: 4, neravno: 0.1, boje: ['#ffffff', '#efe9d6'], smreka: 20, visinaSmreke: 0.2, krosnje: ['#3f5a34', '#5d7a42', '#8a9f5a'] };

/** Hotel s terasama na svakom spratu. */
function hotel(g: Gradja, m: THREE.Matrix4, w: number, katova: number, nx: number) {
  const k = 0.3, h = katova * k, d = 0.8;
  g.kutija(0, 0, 0, w, h, d, '#e9e6dd', m, { bez: 'dz', vrh: '#cfcabd' });
  prozori(g, nx, katova, w, h, d / 2, m, false, 0.02, 0.98);
  for (let i = 0; i <= katova; i++) g.kutija(0, i * k - 0.03, d / 2 + 0.06, w * 1.03, 0.06, 0.16, '#ffffff', m, { bez: 'z' });
  g.kutija(w * 0.3, h, -0.1, w * 0.24, 0.24, 0.4, '#dcd7ca', m, { bez: 'dz' });
}

function* grad(g: Gradja): Posao<void> {
  const zid = ['#fbf8f0', '#f4ead2', '#ffffff', '#f3dfc0', '#f7f3e6'], krov = ['#cf7a4a', '#c46a3e', '#d98a5a', '#b95f38'];
  let i = 0;
  for (const [x, y] of [[4.9, 6.95], [5.7, 7.35], [6.5, 7.62], [7.3, 7.9], [4.45, 6.45], [5.15, 6.62], [5.95, 6.95], [6.8, 7.2], [7.6, 7.42], [3.95, 5.95], [4.75, 6.05], [5.5, 6.25], [6.3, 6.5], [7.1, 6.72], [7.9, 6.9], [3.5, 5.45], [4.2, 5.5], [5.0, 5.62], [6.9, 6.15]] as const) {
    const v = 0.3 + 0.05 * Math.sin(i * 4.1), w = 1.1 + 0.35 * Math.abs(Math.sin(i * 2.7));
    g.magla = 0.1 + 0.08 * ((y - 5) / 3);
    kuca(g, { w, h: 0.75 + 0.35 * Math.abs(Math.sin(i * 1.9)), d: 0.8, zid: zid[i % 5]!, krov: krov[(i * 3) % 4]!, k: 0.34, snijeg: 0, prozori: [2, 2], cetiri: i % 3 === 1, zabat: i % 3 === 2 }, mj(x, y - 0.1, naPadini(OBALA, x, y) + 0.5, v, 0.25 * Math.sin(i * 3.3)));
    if (i++ % 7 === 6) yield;
  }
  g.magla = 0.08;
  hotel(g, mj(6.35, 5.08, -31, 0.92, -0.14), 2.3, 4, 8);
  hotel(g, mj(4.55, 4.96, -31.4, 0.72, -0.05), 1.7, 3, 6);
  g.magla = 0;
}

function* more(g: Gradja): Posao<void> {
  brdo(g, { z: -47, greben: [[-10, 7.6], [-6, 7.35], [-2, 7.55], [1, 7.25], [4, 7.45], [8, 7.2], [14, 7.5]], dno: 6.3, magla: 0.74, gusto: 1.6, sjeme: 3, neravno: 0.12, boje: ['#c9d2c0', '#c9d2c0'] });
  brdo(g, { z: -43.5, greben: [[-10, 7.2], [-5, 7.05], [-2, 6.95], [0.4, 6.8], [2.4, 6.7], [4.4, 6.5]], dno: 6.2, magla: 0.46, gusto: 1.8, sjeme: 8, neravno: 0.09, boje: ['#ffffff', '#efe9d6'] });
  yield;
  // Zaliv: kod obale tirkizan, dalje plav.
  for (const [a, b, c, m, j] of [[[5.42, -33.5], [6.52, -42.5], '#1f6fa8', '#2a84b8', 1.05], [[4.62, -28.4], [5.46, -33.6], '#1f8fb4', '#2f9fc0', 0.95], [[3.86, -25.2], [4.66, -28.6], '#4fc4c4', '#38aebc', 0.8]] as const) {
    g.sjaj = VODA * j;
    teren(g, { x: [-9, 14], blizu: a, daleko: b, sjeme: 5, boja: c, mrlje: m, kvrge: 0.015, mreza: [14, 3] });
  }
  g.sjaj = 0;
  // Pjena uz plažu.
  for (let i = 0; i < 26; i++) {
    const x = -6 + i * 0.68, M = mj(x, 3.86 + 0.05 * Math.sin(i * 1.9), -25.0, 1, 0, 0.03 * Math.sin(i * 3));
    g.mice(NA_VALU, 0, 0, 0, (i * 0.09) % 1, () => g.lice([[-0.38, -0.05, 0], [0, -0.09, 0], [0.38, -0.05, 0], [0.36, 0.04, 0], [-0.36, 0.04, 0]], '#f7fcfc', M), M);
  }
  // Bove i mul s ljestvama.
  for (const [x, y, z] of [[0.2, 5.0, -30.6], [1.6, 5.05, -30.8], [3.0, 5.0, -30.6]] as const) {
    const M = mj(x, y, z, 0.16);
    g.mice(NA_VALU, 0, 0, 0, x * 0.3 + 0.1, () => g.obrtno(0, -0.2, 0, [[0.4, 0, '#d8402f'], [0.5, 0.35, '#e8553f'], [0, 0.8, '#ff9a7a']], 7, M, true), M);
  }
  const P = mj(-0.9, 4.02, -27.4, 1, 0.5);
  g.kutija(0, 0, 0, 3.4, 0.2, 0.62, '#d9d2c2', P, { bez: 'dz', vrh: '#ece6d8' });
  for (const x of [-0.9, 0.2, 1.3]) g.kutija(x, 0.2, 0.2, 0.09, 0.14, 0.09, '#6a5a48', P);
}

const KUPACI: readonly OpisCovjeka[] = [
  { gore: '#e0ac88', dolje: '#c8362c' }, { gore: '#2f7f8f', dolje: '#2f7f8f', suknja: true, kosa: '#8a5a2c' }, { gore: '#e3b494', dolje: '#2f4f9a', sesir: '#efdcaa' },
  { gore: '#e8a03a', dolje: '#e8a03a', suknja: true, sesir: '#f4ead0' }, { gore: '#c98f6a', dolje: '#3a8f5a', koza: '#c98f6a' }, { gore: '#d0486a', dolje: '#d0486a', suknja: true, kosa: '#241812' },
];

function* plaza(g: Gradja): Posao<void> {
  teren(g, { x: [-6, 11], blizu: [0.7, -18.25], daleko: [3.92, -25.4], sjeme: 9, boja: '#f0e6cf', mrlje: '#ddcfb2', kvrge: 0.04, mreza: [24, 8] });
  // Suncobrani: bliži viri iznad reda, pa ih se vidi i kad je gužva.
  const S: readonly (readonly [number, number, number, number, readonly [string, string]])[] = [
    [-1.35, 2.15, -21.6, 3.5, ['#e2492f', '#fbf6ea']], [1.15, 2.75, -23.0, 2.75, ['#2f86c4', '#fbf6ea']], [4.55, 2.85, -23.3, 2.6, ['#f0b429', '#fbf6ea']],
    [-0.1, 3.3, -24.3, 1.7, ['#f0b429', '#fbf6ea']], [2.75, 3.3, -24.4, 1.65, ['#e2492f', '#fbf6ea']], [5.75, 3.3, -24.3, 1.7, ['#2f86c4', '#fbf6ea']], [-2.3, 3.3, -24.4, 1.7, ['#3fa08a', '#fbf6ea']],
  ];
  for (const [i, [x, y, z, v, b]] of S.entries()) {
    const M = mj(x, y, z, v, 0.3 * i, 0.05 * Math.sin(i * 2.3));
    g.mice(LJETNO, 0, 0, 0, i * 0.14, () => suncobran(g, M, b), M);
    const N = mj(x + 0.22 * v, y - 0.12, z + 0.5, v * 0.42, -0.35);
    g.mice(LJETNO, 0, 0, 0, i * 0.14 + 0.1, () => lezaljka(g, N, b[0]), N);
  }
  yield;
  // Kupači na plaži i u plićaku.
  for (const [i, [x, y, z, v, ry]] of ([[0.15, 2.5, -22.8, 1.5, 2.6], [2.2, 3.1, -24.0, 1.05, 0.4], [3.55, 2.95, -23.8, 1.2, 3.4], [-0.9, 3.42, -24.7, 0.95, 2.9], [5.2, 3.4, -24.7, 0.95, 0.2], [6.6, 2.7, -22.9, 1.35, 3.6], [-1.6, 4.3, -27.2, 0.7, 1.2]] as const).entries()) {
    const M = mj(x, y, z, v, ry);
    g.mice(ODLAZI, 0, 0, 0, i * 0.17, () => covjek(g, M, KUPACI[i % KUPACI.length]!), M);
  }
  for (const [i, [x, y, z]] of ([[1.5, 4.5, -28], [2.3, 4.62, -28.6], [3.2, 4.42, -27.6], [4.4, 4.66, -28.8]] as const).entries()) {
    const M = mj(x, y - 0.42, z, 0.62, 2 + i);
    g.mice(LJETNO, 0, 0.6, 0, i * 0.2, () => covjek(g, M, KUPACI[(i + 2) % KUPACI.length]!), M);
  }
  yield;
  // Kiosk sa sladoledom; zimi spušten kapak.
  const K = mj(6.75, 2.0, -21.4, 2.9, -0.34);
  stand(g, K, ['#e8707a', '#fbf6ea'], () => {
    for (let i = 0; i < 6; i++) g.obrtno(-0.35 + i * 0.14, 0.44, 0.12, [[0.045, 0, '#c9ced2'], [0.05, 0.05, '#e4e8ea'], [0.045, 0.06, ['#f6c9d2', '#f7efd8', '#8a5a3a', '#c4e0b0', '#f2b05a', '#e05a6a'][i]!], [0, 0.1, ['#f6c9d2', '#f7efd8', '#8a5a3a', '#c4e0b0', '#f2b05a', '#e05a6a'][i]!]], 8, K, true);
  });
  g.mice(ZIMSKO, 0, 0.9, 0.24, 0.2, () => {
    for (let i = 0; i < 7; i++) g.kutija(0, 0.44 + i * 0.075, 0.27, 0.96, 0.07, 0.02, i % 2 ? '#8f9aa2' : '#a2adb4', K, { bez: 'dz' });
  }, K);
  // Kornet na krovu.
  const C = K.clone().multiply(mat(0.1, 1.2, 0, 1, 0, -0.12));
  g.obrtno(0, 0, 0, [[0, 0, '#a8682f'], [0.12, 0.34, '#d8964a']], 9, C, true);
  g.obrtno(0, 0.34, 0, [[0.13, 0, '#f7e6c4'], [0.15, 0.08, '#fbf0d8'], [0.1, 0.18, '#fff8e8'], [0, 0.22, '#fff8e8']], 9, C, true);
  // Zimi: ležaljke složene i vezane ispod cerade.
  const Z = mj(3.2, 2.55, -22.6, 1.9, 0.12);
  g.mice(ZIMSKO, 0, 0, 0, 0.5, () => {
    for (let i = 0; i < 6; i++) g.kutija(0.02 * Math.sin(i * 3), i * 0.13, 0, 1.12, 0.1, 0.6, i % 2 ? '#e8e4d8' : '#cfc9ba', Z, { bez: 'dz' });
    g.kutija(0, 0.72, 0, 1.24, 0.14, 0.72, '#3f6f8a', Z, { vrh: '#4f86a2', bez: 'dz' });
    for (const x of [-0.36, 0.36]) g.kutija(x, 0, 0.32, 0.035, 0.84, 0.1, '#c9a04a', Z, { bez: 'dz' });
  }, Z);
  // Svezani suncobrani naslonjeni pored.
  for (let i = 0; i < 3; i++) {
    const N = mj(4.5 + i * 0.16, 2.6, -22.9, 2.3, 0, -0.1 + i * 0.07);
    g.mice(ZIMSKO, 0, 0, 0, 0.6 + i * 0.1, () => g.obrtno(0, 0, 0, [[0.02, 0, '#e9e4d8'], [0.02, 0.2, '#e9e4d8'], [0.075, 0.24, ['#b83a26', '#2a6a9a', '#c08f24'][i]!], [0.045, 0.85, ['#d0452f', '#3480b8', '#dca52a'][i]!], [0.012, 1, '#f4f1e8']], 7, N, true), N);
  }
}

function* gradi(g: Gradja): Posao<void> {
  yield* more(g);
  yield;
  brdo(g, OBALA);
  yield;
  yield* grad(g);
  yield;
  yield* plaza(g);
  yield;
  for (const [x, y, z, v, s, n] of [[-2.35, 1.6, -20.6, 7.2, 1, 0.1], [7.95, 1.7, -20.4, 6.6, 4, -0.12]] as const) palma(g, mj(x, y, z, v), s, n);
  // Galebovi kruže iznad zaliva.
  for (let i = 0; i < 4; i++) {
    const x = 0.8 + i * 0.7, y = 7.5 + 0.25 * Math.sin(i * 2), z = -31, r = 5 + i;
    g.mice(KRUZI, X(x, z), Y(y, z), z, i * 0.27, () => {
      const M = mat(X(x, z) + r, Y(y, z), z, 0.55);
      for (const s of [-1, 1]) g.lice(s > 0 ? [[-0.12, 0, 0], [0.12, 0, 0], [0.5, 0.2, 0.5], [0.3, 0.2, 0.55]] : [[0.12, 0, 0], [-0.12, 0, 0], [0.3, 0.2, -0.55], [0.5, 0.2, -0.5]], '#ffffff', M);
      for (const s of [-1, 1]) g.lice(s > 0 ? [[0.3, 0.19, 0.55], [0.5, 0.19, 0.5], [0.12, -0.01, 0], [-0.12, -0.01, 0]] : [[0.5, 0.19, -0.5], [0.3, 0.19, -0.55], [-0.12, -0.01, 0], [0.12, -0.01, 0]], '#b9c4cc', M);
      g.obrtno(0, -0.05, 0, [[0, -0.25, '#f2f4f4'], [0.09, 0, '#ffffff'], [0, 0.28, '#ffffff']], 5, M.clone().multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)), true);
    });
  }
}

/** Izletnički brod s tendom i zastavicama; ide prema +x, dužina 1. */
function brod(g: Gradja, m: THREE.Matrix4) {
  const w = 0.13;
  g.lice([[-0.46, 0, w], [0.36, 0, w], [0.52, 0.17, w * 0.3], [-0.5, 0.13, w]], '#ffffff', m);
  g.lice([[-0.5, 0, w + 0.002], [0.385, 0, w + 0.002], [0.41, 0.035, w + 0.002], [-0.5, 0.035, w + 0.002]], '#2a6a9a', m);
  g.lice([[-0.5, 0.13, w], [0.52, 0.17, w * 0.3], [0.52, 0.17, -w * 0.3], [-0.5, 0.13, -w]], '#c79a62', m);
  g.kutija(0.12, 0.13, 0, 0.3, 0.12, w * 1.5, '#f6f1e4', m, { bez: 'dz' });
  g.sjaj = 0.8;
  for (let i = 0; i < 4; i++) g.kutija(0.02 + i * 0.07, 0.165, w * 0.76, 0.05, 0.055, 0.004, '#3c5266', m, { bez: 'dgzlr' });
  g.sjaj = 0;
  for (const x of [-0.42, -0.12]) g.kutija(x, 0.12, w * 0.8, 0.012, 0.2, 0.012, '#c9ced2', m, { bez: 'dgz' });
  for (let i = 0; i < 6; i++) g.lice([[-0.47 + i * 0.065, 0.31, w], [-0.405 + i * 0.065, 0.31, w], [-0.405 + i * 0.065, 0.35, 0], [-0.47 + i * 0.065, 0.35, 0]], i % 2 ? '#e2492f' : '#fbf6ea', m);
  for (let i = 0; i < 4; i++) covjek(g, m.clone().multiply(mat(-0.42 + i * 0.09, 0.09, 0.04, 0.17, 0.4 * i)), { gore: ['#e8a03a', '#2f7f8f', '#c8362c', '#f4f0e4'][i]!, dolje: '#4a5a6a' });
  // Bijeli trag iza broda.
  g.lice([[-0.5, 0.004, w], [-0.5, 0.004, -w], [-1.5, 0.004, -w * 2.4], [-1.5, 0.004, w * 2.4]].reverse() as T[], ['#dff2f2', '#dff2f2', '#3f9fbc', '#3f9fbc'].reverse(), m);
}

/** Mačka: sjedi leđima moru i gleda u prozor, ili hoda. Visina oko 1. */
function macka(g: Gradja, hoda: boolean) {
  const b = '#d98a3a', t = '#a85f22', s = '#f7ecd8';
  const uho = (m: THREE.Matrix4, x: number) => g.obrtno(x, 0.14, 0, [[0.055, 0, b], [0, 0.11, t]], 4, m, false, 0.8);
  const glava = (m: THREE.Matrix4) => {
    g.obrtno(0, 0, 0, [[0.05, -0.13, s], [0.15, -0.06, b], [0.165, 0.04, b], [0.11, 0.14, t], [0, 0.18, t]], 9, m, true);
    uho(m, -0.09);
    uho(m, 0.09);
    for (const x of [-0.062, 0.062]) g.kutija(x, 0.02, 0.15, 0.035, 0.045, 0.02, '#1d2a16', m, { bez: 'dz' });
    g.obrtno(0, -0.05, 0.13, [[0, -0.03, s], [0.06, 0, s], [0, 0.04, '#d07a6a']], 6, m, true);
  };
  if (hoda) {
    const T0 = new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(-0.42, 0.42, 0);
    g.obrtno(0, 0, 0, [[0, 0, b], [0.15, 0.08, b], [0.16, 0.24, t], [0.15, 0.4, b], [0.16, 0.56, t], [0.11, 0.72, b], [0, 0.8, b]], 9, T0, true);
    for (const [x, z, f] of [[-0.26, 0.08, 0.1], [-0.2, -0.08, 0.6], [0.24, 0.08, 0.6], [0.3, -0.08, 0.1]] as const) g.mice(NA_VJETRU, x, 0.4, z, f, () => g.obrtno(x, 0, z, [[0.05, 0, s], [0.04, 0.1, b], [0.05, 0.4, b]], 6, undefined, true));
    glava(mat(0.46, 0.62, 0, 1, Math.PI / 2 - 0.5));
    g.mice(NA_VJETRU, -0.4, 0.45, 0, 0.3, () => g.obrtno(0, 0, 0, [[0.04, 0, b], [0.035, 0.45, t], [0, 0.52, s]], 6, mat(-0.4, 0.42, 0, 1, 0, 0.5), true));
    return;
  }
  g.obrtno(0, 0, 0, [[0.2, 0, b], [0.24, 0.08, b], [0.21, 0.24, t], [0.17, 0.36, b], [0.13, 0.5, t], [0.08, 0.6, b]], 11, undefined, true);
  g.obrtno(0, 0.06, 0.12, [[0.06, 0, s], [0.1, 0.16, s], [0.07, 0.42, s], [0, 0.46, s]], 8, undefined, true);
  for (const x of [-0.07, 0.07]) g.obrtno(x, 0, 0.2, [[0.055, 0, s], [0.05, 0.08, b], [0.045, 0.3, b]], 6, undefined, true);
  glava(mat(0, 0.72, 0.04, 1, 0.15));
  // Rep preko ivice; vrh se mrda na vjetru.
  g.mice(NA_VJETRU, 0.2, 0.1, 0.05, 0.4, () => g.obrtno(0, 0, 0, [[0.045, 0, b], [0.045, 0.2, t], [0.04, 0.36, b], [0, 0.44, s]], 6, mat(0.16, 0.07, 0.1, 1, 0, -2.2), true));
}

function* zivo(nap: Napolju): Posao<Zivo[]> {
  const mreza = (f: (g: Gradja) => void) => {
    const g = new Gradja();
    f(g);
    const m = new THREE.Mesh(g.zavrsi(true), nap.materijal);
    m.raycast = () => {};
    m.visible = false;
    return m;
  };
  const BZ = -34.6, plovi = mreza((g) => brod(g, new THREE.Matrix4()));
  plovi.scale.setScalar(1.9 * mjera(BZ));
  yield;
  const hoda = mreza((g) => macka(g, true)), sjedi = mreza((g) => macka(g, false));
  const MZ = -22.55, VEL = 1.05 * mjera(MZ);
  hoda.scale.setScalar(VEL);
  sjedi.scale.setScalar(VEL);
  const vrh = Y(2.55, -22.6) + 0.86 * 1.9 * mjera(-22.6), tlo = Y(2.55, -22.6), sx = X(3.2, MZ);
  // 0 = daleko desno, 1 = na složenim ležaljkama.
  let mx = 0;
  const OKRET = 64;
  let bt = 6;
  return [
    {
      grupa: plovi,
      zivi(dt, t, sezona) {
        // Zimi brod više ne isplovi; onaj koji je u zalivu dovrši krug.
        const f = bt / OKRET;
        if (f > 0.02 || sezona < 0.3) bt = (bt + dt) % OKRET;
        plovi.visible = f > 0.02 && f < 0.98;
        const x = -4 + 13.5 * f;
        plovi.position.set(X(x, BZ), Y(5.62, BZ) + 0.05 * Math.sin(t * 1.3), BZ);
        plovi.rotation.z = 0.02 * Math.sin(t * 1.1);
      },
    },
    {
      grupa: hoda,
      zivi(dt, t, sezona) {
        const cilj = sezona > 0.85 ? 1 : sezona < 0.4 ? 0 : mx;
        mx += Math.sign(cilj - mx) * Math.min(Math.abs(cilj - mx), dt * 0.3);
        const naVrhu = mx > 0.995;
        sjedi.visible = naVrhu;
        hoda.visible = !naVrhu && mx > 0.01;
        if (!hoda.visible) return;
        // Dođe po pijesku, pa skoči.
        const skok = Math.min(1, Math.max(0, (mx - 0.8) / 0.2)), k = Math.min(1, mx / 0.8);
        hoda.position.set(sx + (1 - k) * 7.5 + (1 - skok) * 1.4, tlo + (vrh - tlo) * skok + Math.sin(Math.PI * skok) * 0.7 + 0.04 * Math.abs(Math.sin(t * 9)), MZ + 0.1);
        hoda.rotation.y = cilj > 0.5 ? Math.PI : 0;
        sjedi.position.set(sx, vrh, MZ);
      },
    },
    { grupa: sjedi, zivi: () => {} },
  ];
}

export const LJUDI_NEUM: readonly OpisPjesaka[] = [
  { kaput: '#e0ac86', rub: '#e0ac86', hlace: '#2f86c4', cizme: '#c8362c', dno: 5.3, nosi: 'guma', brzina: 1.5, odjeca: 'kosulja', noge: 'gole', glava: 'kosa', kosa: '#3c281b' },
  { kaput: '#f0b429', rub: '#fbf6ea', hlace: '#f0b429', cizme: '#8a5a34', dno: 2.7, nosi: 'suncobran', brzina: 1.25, odjeca: 'haljina', noge: 'gole', glava: 'sesir', kosa: '#6a3a1c' },
  { kaput: '#33506a', rub: '#c9a04a', hlace: '#3a3f46', cizme: '#2c2a28', dno: 3.4, nosi: 'torba', brzina: 1.55, noge: 'cipele' },
];

/** Slika terena; dijeli je i dolazak. */
export const TEREN_NEUM: OpisSlike = ['mjesto-makija', 1024, 512, krosnje({
  tlo: '#b8b184', mrlje: ['#c9c09a', '#9aa068', '#d2c8a6'], kamen: ['#ddd8c8', 0.8], krosnje: [['#46603a', '#6d8a4c'], ['#5a7040', '#8a9f58'], ['#3a5234', '#5a7844']], vel: 17, gusto: 0.6, smreka: 0.05,
})];

export function* pogledNeum(alat: Alat): Posao<MjestoScena> {
  const slika = yield* naslikaj(alat, ...TEREN_NEUM);
  return yield* slozi(alat, {
    id: 'neum', slika, g: new Gradja(), gradi, paleta: LJETO, zimi: TMURNO, kisa: 240, prolaznici: LJUDI_NEUM, oblacno: 0.16, zivo,
    svjetla: [[6.75, 4.4, -20.9, 2.6], [6.35, 5.7, -30.5, 2.4], [4.55, 5.4, -31, 1.8]],
    smije: (i, _v, sezona) => (i === 2) === sezona > 0.5,
    vrijeme(v, t, sezona) {
      // Ljeti povjetarac, zimi jugo s mora i sitna kiša s prekidima.
      v.vjetar = 0.22 + 0.62 * sezona + 0.08 * Math.sin(t * 0.31);
      v.kisa = Math.max(0, sezona - 0.6) * 2.5 * (0.35 + 0.35 * Math.sin(t * 0.11));
      v.magla = 0.25 * sezona;
    },
  });
}
