import type * as THREE from 'three';
import type { MjestoScena } from '../../ugovor';
import type { Alat } from '../alat';
import type { Posao } from '../likovi/posao';
import { paleta } from './doba';
import { Gradja, kuca } from './gradja';
import { POD_LISCEM } from './napolju';
import { covjek, drvo, gajba, mat, otvor, platan, suncobran, tamnije } from './predmeti';
import type { OpisPjesaka } from './prolaznici';
import { slozi, talas } from './prozor';
import { brdo, mj, naPadini, teren, type Brdo } from './ravan';
import { krosnje, naslikaj, type OpisSlike } from './slike';

/**
 * Trebinje krajem ljeta: trg ispod platana, kamena zgrada s bordo škurama (prema fotografijama Hotela
 * Platani), pijaca pod zelenim suncobranima i kraška brda s Hercegovačkom Gračanicom. Svjetlo pada
 * pjegavo kroz lišće.
 */
export const JUZNO = paleta(6.1, 18.8, {
  jutro: { gore: '#4b97d6', sredina: '#aed6ea', dolje: '#f6ecd0', oblaci: '#ffffff', sunce: '#ffeabc', jako: 1.35, nebo: '#b9cfd8', tlo: '#b3a686', magla: '#d8dfd8', unutra: '#ffe9bc', jacina: 2.6 },
  podne: { gore: '#3285d2', sredina: '#92c8ea', dolje: '#eef3e8', oblaci: '#ffffff', sunce: '#fff3d4', jako: 1.5, nebo: '#bcd2de', tlo: '#b8ac8e', magla: '#d6e0de', unutra: '#fff2d2', jacina: 2.9 },
  popodne: { gore: '#4a8fcc', sredina: '#b4cfdb', dolje: '#fae3b2', oblaci: '#fff6e2', sunce: '#ffdf9e', jako: 1.45, nebo: '#b4c4c8', tlo: '#b6a07a', magla: '#e2d8c0', unutra: '#ffdc98', jacina: 2.7 },
});

const LEOTAR: Brdo = { z: -41, greben: [[-9, 7.9], [-5, 7.5], [-2, 7.0], [0.6, 6.6], [2.4, 6.4], [4.2, 7.0], [6, 7.5], [9, 7.8], [14, 8]], dno: 4.6, magla: 0.36, gusto: 1.6, sjeme: 6, neravno: 0.13, boje: ['#ffffff', '#efe6d2'] };
const CRKVINA: Brdo = { z: -37, greben: [[1.8, 4.9], [3.0, 5.9], [4.0, 6.5], [4.9, 6.52], [6.2, 5.9], [8.5, 5.5], [13, 5.4]], dno: 4.3, magla: 0.2, gusto: 1.4, sjeme: 11, neravno: 0.05, boje: ['#ffffff', '#e8e2cc'], smreka: 24, visinaSmreke: 0.17, krosnje: ['#3b5632', '#58773f', '#839a55'] };

/** Hercegovačka Gračanica na Crkvini: naizmjenični redovi kamena i opeke, pet kupola. */
function gracanica(g: Gradja, m: THREE.Matrix4) {
  const red = ['#e6d2ac', '#c07a54'];
  for (let i = 0; i < 6; i++) g.kutija(0, i * 0.12, 0, 1.3, 0.12, 0.9, red[i % 2]!, m, { bez: i < 5 ? 'dgz' : 'dz', vrh: '#a8452f' });
  for (let i = 0; i < 4; i++) g.kutija(0, 0.72 + i * 0.1, 0, 0.7, 0.1, 0.6, red[i % 2]!, m, { bez: i < 3 ? 'dgz' : 'dz', vrh: '#a8452f' });
  otvor(g, 0, 0, 0.24, 0.42, 0.456, '#4a3020', m);
  for (const x of [-0.4, 0.4]) otvor(g, x, 0.2, 0.12, 0.32, 0.456, '#3a4048', m, 4);
  const kube = (x: number, y: number, z: number, r: number, h: number) =>
    g.obrtno(x, y, z, [[r, 0, red[0]!], [r, h, red[1]!], [r * 1.25, h + 0.02, '#a8452f'], [r * 0.9, h + r * 0.9, '#b5553a'], [0, h + r * 1.3, '#c06a48']], 8, m, true);
  kube(0, 1.1, 0, 0.2, 0.34);
  for (const x of [-0.46, 0.46]) for (const z of [0.28, -0.28]) kube(x, 0.72, z, 0.12, 0.24);
}

/** Kamena zgrada na trgu: tri sprata, bordo škure, prizemlje s lukovima, mansarda. */
function* platani(g: Gradja, m: THREE.Matrix4): Posao<void> {
  const w = 4.6, h = 2.5, z = 0.5;
  g.kutija(0, 0, 0, w, h, 1, '#cdc6b2', m, { bez: 'dzg' });
  // Kvaderi raznih tonova.
  for (let i = 0; i < 46; i++) {
    const x = -w / 2 + 0.2 + ((i * 0.618) % 1) * (w - 0.4), y = 0.1 + ((i * 0.377) % 1) * (h - 0.25);
    g.lice([[x - 0.13, y, z + 0.004], [x + 0.13, y, z + 0.004], [x + 0.13, y + 0.07, z + 0.004], [x - 0.13, y + 0.07, z + 0.004]], i % 3 ? '#beb59e' : '#dcd6c4', m);
  }
  yield;
  for (const y of [0.92, 1.72, 2.44]) g.kutija(0, y, z, w * 1.01, 0.06, 0.08, '#e6e0ce', m, { bez: 'z' });
  for (let i = 0; i < 8; i++) {
    const x = -w / 2 + ((i + 0.5) / 8) * w;
    otvor(g, x, 0, 0.4, 0.8, z + 0.008, '#efe9d8', m);
    g.sjaj = 0.8;
    otvor(g, x, 0, 0.32, 0.75, z + 0.014, '#3a3630', m);
    for (const y of [1.06, 1.84]) {
      g.sjaj = 0;
      g.kutija(x, y - 0.03, z, 0.3, 0.56, 0.02, '#efe9d8', m, { bez: 'dzg' });
      g.sjaj = (i * 5 + y * 10) % 3 > 1 ? 0.9 : 0.05;
      g.lice([[x - 0.1, y, z + 0.016], [x + 0.1, y, z + 0.016], [x + 0.1, y + 0.48, z + 0.016], [x - 0.1, y + 0.48, z + 0.016]], '#42525e', m);
      g.sjaj = 0;
      for (const s of [-1, 1]) g.kutija(x + s * 0.165, y - 0.01, z, 0.12, 0.5, 0.05, '#8a2430', m, { bez: 'dzg' });
    }
  }
  yield;
  // Mansarda s malim prozorima.
  const K = 0.62, e = 0.08;
  g.lice([[-w / 2 - e, h, z + e], [w / 2 + e, h, z + e], [w / 2 - 0.3, h + K, 0.1], [-w / 2 + 0.3, h + K, 0.1]], '#8f8578', m);
  g.lice([[-w / 2 + 0.3, h + K, 0.1], [w / 2 - 0.3, h + K, 0.1], [w / 2 - 0.3, h + K, -0.4], [-w / 2 + 0.3, h + K, -0.4]], '#7d7468', m);
  for (let i = 0; i < 4; i++) {
    const x = -1.6 + i * 1.07;
    kuca(g, { w: 0.3, h: 0.3, d: 0.4, zid: '#e6e0ce', krov: '#8f8578', k: 0.16, snijeg: 0, zabat: true }, m.clone().multiply(mat(x, h + 0.06, 0.24)));
    g.sjaj = 0.7;
    g.kutija(x, h + 0.12, 0.445, 0.14, 0.2, 0.01, '#42525e', m, { bez: 'dgzlr' });
    g.sjaj = 0;
  }
}

const VOCE = {
  narandze: ['#c8641a', '#f09a35'], jabuke: ['#a3231c', '#d8452f'], groznje: ['#3f2550', '#6d4584'], sipak: ['#8f1f2c', '#c23a44'], smokve: ['#4a3050', '#75506e'], limun: ['#c9a01e', '#f2d24a'], paradajz: ['#a8200f', '#e2432a'], paprika: ['#3f6b22', '#7fae3a'],
} as const;

function* pijaca(g: Gradja): Posao<void> {
  // Tezge: [x, y, z, veličina, okret, voće].
  const T: readonly (readonly [number, number, number, number, number, readonly (keyof typeof VOCE)[]])[] = [
    [-0.95, 1.9, -21.4, 1.75, 0.2, ['narandze', 'jabuke', 'limun']], [6.05, 1.95, -21.4, 1.75, -0.24, ['sipak', 'groznje', 'smokve']], [3.35, 2.85, -23.9, 1.15, 0.04, ['paradajz', 'paprika', 'limun']],
  ];
  for (const [k, [x, y, z, v, ry, voce]] of T.entries()) {
    const M = mj(x, y, z, v, ry);
    g.kutija(0, 0, 0, 1.7, 0.5, 0.75, '#7a5a3c', M, { bez: 'dz', vrh: '#a37c50' });
    g.kutija(0, 0.08, 0.38, 1.72, 0.36, 0.01, k === 1 ? '#6d2430' : '#2f5f3a', M, { bez: 'dzg' });
    for (let i = 0; i < 3; i++) gajba(g, M.clone().multiply(mat(-0.56 + i * 0.56, 0.5, 0.06, 0.52)), [VOCE[voce[i]!]]);
    // Vaga i tegle meda.
    if (k < 2) for (let i = 0; i < 3; i++) g.obrtno(-0.72 + i * 0.16, 0.5, -0.24, [[0.06, 0, '#a86a14'], [0.065, 0.17, '#d8942a'], [0.05, 0.18, '#f0e6c8'], [0, 0.23, '#f0e6c8']], 7, M, true);
    const S = M.clone().multiply(mat(0.1, 0, -0.35, 1.95, 0.2 * k, 0.02 - 0.03 * k));
    suncobran(g, S, ['#2f6f42', k === 1 ? '#e9e0c4' : '#3f8452'], 0.6);
    covjek(g, M.clone().multiply(mat(0.42 - 0.8 * (k % 2), 0.1, -0.55, 1.05, 0.2)), [{ gore: '#7a3b4a', dolje: '#3a3444', suknja: true, kosa: '#8f8a86' }, { gore: '#e6dcc4', dolje: '#4a4238', sesir: '#d9c48c' }, { gore: '#3f6a8a', dolje: '#4a4238', kosa: '#2c1c14' }][k]!);
    yield;
  }
  // Kafa ispod platana.
  const K = mj(1.75, 2.75, -24.2, 1.1);
  g.obrtno(0, 0, 0, [[0.16, 0, '#3a3a3a'], [0.03, 0.03, '#4a4a4a'], [0.03, 0.44, '#4a4a4a'], [0.3, 0.45, '#8a5a34'], [0.3, 0.49, '#b8814e'], [0, 0.495, '#c9925c']], 10, K, true);
  for (const x of [-0.12, 0.12]) g.obrtno(x, 0.5, 0, [[0.05, 0, '#f4f0e4'], [0.05, 0.02, '#f4f0e4'], [0.03, 0.03, '#ffffff'], [0.035, 0.08, '#ffffff'], [0, 0.07, '#3a2114']], 7, K, true);
  covjek(g, K.clone().multiply(mat(-0.5, 0, 0, 1.15, 1.3)), { gore: '#c9b48a', dolje: '#4a5a6a', sjedi: true, kosa: '#b8b4ae' });
  covjek(g, K.clone().multiply(mat(0.5, 0, 0, 1.15, -1.3)), { gore: '#b8503a', dolje: '#e6dcc4', sjedi: true, kosa: '#4a2a18' });
}

function* gradi(g: Gradja): Posao<void> {
  brdo(g, LEOTAR);
  yield;
  brdo(g, CRKVINA);
  g.magla = 0.14;
  gracanica(g, mj(4.42, 6.42, -36.4, 0.62, -0.3));
  g.magla = 0;
  yield;
  // Kuće pod brdom.
  const zid = ['#ddd4be', '#e9e2d0', '#cfc4aa', '#e2d2b4'];
  for (const [i, [x, y, v]] of ([[2.75, 5.3, 0.36], [3.4, 5.5, 0.34], [4.1, 5.62, 0.34], [5.0, 5.6, 0.36], [5.8, 5.48, 0.36], [6.6, 5.32, 0.38], [7.5, 5.22, 0.38], [3.0, 4.98, 0.4], [3.85, 5.05, 0.42], [4.75, 5.08, 0.42], [5.65, 5.0, 0.42], [6.6, 4.92, 0.44]] as const).entries()) {
    g.magla = 0.12;
    kuca(g, { w: 1.2 + 0.3 * Math.sin(i * 2), h: 0.85, d: 0.8, zid: zid[i % 4]!, krov: ['#b5613f', '#a8553a', '#c4714a'][i % 3]!, k: 0.36, snijeg: 0, prozori: [2, 2], cetiri: i % 2 === 0, dimnjak: i % 3 ? undefined : 0.2 }, mj(x, y - 0.12, naPadini(CRKVINA, x, y) + 0.7, v, 0.3 * Math.sin(i * 2.2)));
  }
  g.magla = 0;
  yield;
  teren(g, { x: [-8, 13], blizu: [2.6, -23.5], daleko: [5.0, -34], sjeme: 3, boja: '#d6cbb2', mrlje: '#c2b698', magla: [0.3, 0], bojaMagle: '#e0dccc', mreza: [20, 6] });
  yield* platani(g, mj(0.05, 4.42, -29, 0.98, 0.1));
  yield;
  // Trg i sve ispod krošnji: pjegavo sunce.
  g.sjaj = POD_LISCEM;
  teren(g, { x: [-6, 11], blizu: [0.7, -18.25], daleko: [3.7, -26.4], sjeme: 11, boja: '#e2d8c0', mrlje: '#cbbfa2', kvrge: 0.02, mreza: [30, 12] });
  for (const [x, y, z, h, r, s, nagib] of [[-1.95, 1.7, -21.2, 8.4, 0.05, 2, 0.03], [7.15, 1.7, -21.0, 8.4, 0.052, 5, -0.04], [2.72, 3.05, -25.2, 6.3, 0.034, 8, 0.02], [5.35, 3.2, -25.8, 6.0, 0.034, 11, -0.03]] as const) {
    const M = mj(x, y, z, h, 0, nagib);
    platan(g, M, r, s);
    for (const [a, d, dy] of [[0.5, 0.2, 0.62], [-0.55, 0.2, 0.68]] as const) g.obrtno(0, 0, 0, [[r * 0.55, 0, '#cfc7a8'], [r * 0.3, d * 1.4, '#b0a784']], 7, M.clone().multiply(mat(0.02, dy, 0, 1, 0, -a)), true);
  }
  g.sjaj = 0;
  yield;
  yield* pijaca(g);
  yield;
  // Krošnje platana preko vrha prozora.
  const B: readonly [string, string] = ['#ffffff', '#5f7850'];
  const K: readonly (readonly [number, number, number, number, number])[] = [
    // Dalji red, pa bliži, da ispadne jedan svod.
    [-1.6, 8.5, -24, 1.0, 11], [0.1, 8.75, -25, 0.95, 12], [1.7, 8.75, -26, 0.95, 13], [3.3, 8.55, -26, 0.9, 14], [4.9, 8.7, -26, 0.95, 15], [6.6, 8.45, -24, 1.05, 16],
    [-2.5, 8.0, -20.8, 1.45, 1], [-0.7, 8.95, -21.6, 1.2, 2], [1.0, 9.2, -22.6, 1.05, 3], [4.3, 9.15, -23.4, 1.05, 5], [6.0, 8.95, -21.8, 1.2, 6], [7.75, 8.0, -20.6, 1.5, 7], [-2.9, 6.7, -21.6, 0.85, 8], [8.3, 6.7, -21.4, 0.9, 9],
  ];
  for (const [x, y, z, r, s] of K) drvo(g, mj(x, y, z, 1), { krosnje: [[0, 0, 0, r]], sjeme: s, boje: B, sara: 0.34 + 0.1 * r, bezDebla: true });
  // Kamena klupa i kameni potporni zid sprijeda.
  for (let i = 0; i < 9; i++) g.kutija(0, 0, 0, 0.62, 0.3, 0.2, ['#d6cdb8', '#c4baa0', '#e0d8c6'][i % 3]!, mj(-2.6 + i * 0.63 + (i > 3 ? 4.0 : 0), 1.42, -20.0), { bez: 'dz', vrh: tamnije('#efe8d8', 1) });
}

export const LJUDI_TREBINJE: readonly OpisPjesaka[] = [
  { kaput: '#3f6f8a', rub: '#f0e8d4', hlace: '#3f6f8a', cizme: '#8a5a34', dno: 2.6, nosi: 'korpa', brzina: 1.2, odjeca: 'haljina', noge: 'gole', glava: 'sesir', kosa: '#4a2a18' },
  { kaput: '#f0ead8', rub: '#d9cba4', hlace: '#6a5a44', cizme: '#4a3222', dno: 5.0, nosi: 'nista', brzina: 1.05, odjeca: 'kosulja', noge: 'cipele', glava: 'sesir', kosa: '#c4c0ba' },
  { kaput: '#a8402f', rub: '#e9dfc8', hlace: '#3a4a62', cizme: '#e9e4d8', dno: 5.0, nosi: 'ruksak', brzina: 1.7, odjeca: 'kosulja', noge: 'cipele', glava: 'kosa', kosa: '#2c1c14' },
];

/** Slika terena; dijeli je i dolazak. */
export const TEREN_TREBINJE: OpisSlike = ['mjesto-krs', 1024, 512, krosnje({
  tlo: '#b9b08e', mrlje: ['#cdc6a8', '#a3a074', '#d9d3bd'], kamen: ['#e2ddcf', 1.6], krosnje: [['#4f6a36', '#7f9c48'], ['#5d7538', '#93aa52'], ['#445c34', '#6b8844'], ['#6d7a38', '#a8ac58']], vel: 19, gusto: 0.68,
})];

export function* pogledTrebinje(alat: Alat): Posao<MjestoScena> {
  const slika = yield* naslikaj(alat, ...TEREN_TREBINJE);
  return yield* slozi(alat, {
    id: 'trebinje', slika, g: new Gradja(), gradi, paleta: JUZNO, prolaznici: LJUDI_TREBINJE, oblacno: 0.2,
    lisce: { kom: 34, boja: '#a8a044', vel: 1.15 },
    svjetla: [[-0.95, 3.9, -21, 2.2], [6.05, 3.9, -21, 2.2], [0.05, 5.0, -28.3, 2.8], [3.35, 4.2, -23.5, 1.5]],
    vrijeme(v, t) {
      // Mirno popodne, s ponekim zapuhom koji zatrese platane.
      v.vjetar = 0.18 + 0.06 * Math.sin(t * 0.27) + 0.5 * talas(t % 75, 38, 52, 4);
    },
  });
}
