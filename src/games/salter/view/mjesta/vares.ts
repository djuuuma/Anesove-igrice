import * as THREE from 'three';
import type { MjestoScena } from '../../ugovor';
import type { Alat } from '../alat';
import type { Posao } from '../likovi/posao';
import { Gradja, hex, kuca, smreka, prozori, type OpisKuce } from './gradja';
import { ZIMSKI } from './prolaznici';
import { slozi } from './prozor';
import { brdo, mj, mjera, teren, X, Y } from './ravan';
import { naslikaj, suma } from './slike';

/**
 * Vareš kroz prozor podruma, zimi: uska dolina između strmih brda sa smrekama, piramidalno brdo u
 * dnu, crveni krovovi uz Stavnju, crkva sv. Mihovila s dva zvonika, Čaršijska džamija i pravoslavna
 * crkva, kameni most i dim iz dimnjaka. Međusobni položaj zgrada je sažet da stane u prozor.
 */
const SNIJEG = '#f4f8fb';

function* grad(g: Gradja): Posao<void> {
  const krov = ['#94392a', '#843326', '#9f4833', '#75352a', '#8f4836'];
  const zid = ['#efe6d2', '#e4cfa8', '#d9d4ca', '#e8d9bd', '#c9b79a', '#f0ead9', '#d8b48c'];
  let i = 0;
  const kuce = (l: readonly (readonly [number, number, number, number, Partial<OpisKuce>?])[], z: number, magla: number) => {
    for (const [x, y, v, ry, o] of l) {
      g.magla = magla;
      const w = 1 + 0.35 * Math.abs(Math.sin(i * 3.1)), h = 0.72 + 0.4 * Math.abs(Math.sin(i * 5.7));
      kuca(g, {
        w, h, d: 0.8, zid: zid[i % zid.length]!, krov: krov[(i * 3) % krov.length]!, k: 0.46, snijeg: 0.52 + 0.3 * Math.abs(Math.sin(i * 2.2)),
        prozori: v > 0.42 ? [3, 2] : [2, 2], zabat: i % 3 === 0, cetiri: i % 4 === 1, dimnjak: i % 2 ? 0.24 : -0.26, ...o,
      }, mj(x, y, z - 0.02 * i, v, ry));
      i++;
    }
  };
  // Dno doline: daleke kuće i dva stambena bloka.
  kuce([[2.35, 4.86, 0.2, 0.3], [2.62, 4.8, 0.22, -0.3], [2.98, 4.86, 0.2, 0.2], [3.3, 4.94, 0.2, -0.4], [1.98, 4.94, 0.22, 0.5], [3.62, 5.08, 0.2, 0.3], [1.7, 5.12, 0.2, -0.2]], -31.5, 0.42);
  yield;
  kuce([[2.78, 4.5, 0.42, 0.18, { w: 0.9, h: 1.7, k: 0.2, cetiri: true, prozori: [4, 5], zid: '#d9cfbd', snijeg: 0.9 }], [3.2, 4.56, 0.42, -0.2, { w: 0.9, h: 1.45, k: 0.2, cetiri: true, prozori: [4, 4], zid: '#cdbfa8', snijeg: 0.9 }]], -30.4, 0.32);
  yield;
  kuce([[1.5, 4.72, 0.33, 0.55], [1.96, 4.52, 0.35, 0.3], [2.34, 4.3, 0.36, 0.1], [3.62, 4.5, 0.36, -0.35], [4.02, 4.74, 0.33, -0.6], [1.08, 5.02, 0.32, 0.7], [0.66, 5.4, 0.3, 0.6]], -28.6, 0.24);
  yield;
  // Padine: kuće penju se uz brdo, kao i stvarne.
  kuce([[-0.1, 5.35, 0.42, 0.55], [0.42, 4.78, 0.46, 0.5], [-0.72, 5.86, 0.4, 0.6], [6.0, 5.1, 0.42, -0.5], [6.62, 5.62, 0.42, -0.6], [7.2, 6.05, 0.4, -0.5], [5.6, 4.62, 0.42, -0.35]], -26.8, 0.16);
  yield;
  kuce([[0.02, 4.0, 0.62, 0.4], [-0.86, 4.5, 0.6, 0.55], [-1.75, 5.1, 0.58, 0.6], [6.75, 4.36, 0.62, -0.5], [7.6, 4.86, 0.6, -0.55]], -25.2, 0.09);
  g.magla = 0;
}

/** Župna crkva sv. Mihovila: krem fasada, dva zvonika sa šiljatim sivozelenim kapama, rozeta. */
export function crkva(g: Gradja, m: THREE.Matrix4, magla: number) {
  g.magla = magla;
  const zid = '#ecd9a8', okvir = '#f6ecd2', kapa = '#6f8279';
  kuca(g, { w: 1.5, h: 1.5, d: 2.2, zid, krov: '#8f3d2c', k: 0.75, zabat: true, snijeg: 0.72 }, m);
  g.kutija(0, 0, 1.12, 1.0, 1.75, 0.12, zid, m);
  g.lice([[-0.56, 1.75, 1.18], [0.56, 1.75, 1.18], [0, 2.3, 1.18]], okvir, m);
  // Rozeta i portal.
  const krug = (r: number, z: number, y: number, b: string, sj = 0) => {
    g.sjaj = sj;
    const t: [number, number, number][] = [];
    for (let k = 0; k < 12; k++) t.push([Math.cos((k / 12) * 6.2832) * r, y + Math.sin((k / 12) * 6.2832) * r, z]);
    g.lice(t, b, m);
    g.sjaj = 0;
  };
  krug(0.25, 1.195, 1.4, okvir);
  krug(0.18, 1.2, 1.4, '#4d6076', 0.8);
  g.kutija(0, 0, 1.2, 0.36, 0.62, 0.03, '#5a3a26', m);
  g.lice([[-0.24, 0.62, 1.23], [0.24, 0.62, 1.23], [0, 0.92, 1.23]], okvir, m);
  for (const s of [-1, 1]) {
    const x = s * 0.78;
    g.kutija(x, 0, 1.0, 0.5, 2.55, 0.5, zid, m);
    for (const y of [0.9, 1.75, 2.55]) g.kutija(x, y, 1.0, 0.56, 0.07, 0.56, okvir, m, { vrh: '#eef4f8' });
    g.sjaj = 0.75;
    g.lice([[x - 0.08, 1.95, 1.256], [x + 0.08, 1.95, 1.256], [x + 0.08, 2.4, 1.256], [x - 0.08, 2.4, 1.256]], '#4d5a66', m);
    g.sjaj = 0.5;
    g.lice([[x - 0.06, 1.1, 1.256], [x + 0.06, 1.1, 1.256], [x + 0.06, 1.5, 1.256], [x - 0.06, 1.5, 1.256]], '#4d5a66', m);
    g.sjaj = 0;
    g.obrtno(x, 2.62, 1.0, [[0.38, 0, kapa], [0.2, 0.42, kapa], [0, 1.35, '#dfe9ec']], 4, m, false, Math.PI / 4);
    // Križ.
    g.kutija(x, 3.92, 1.0, 0.035, 0.34, 0.035, '#d8b25a', m);
    g.kutija(x, 4.1, 1.0, 0.18, 0.035, 0.035, '#d8b25a', m);
  }
  g.magla = 0;
}

/** Čaršijska džamija: četverovodni krov i bijela munara s jednom šerefom. */
function dzamija(g: Gradja, m: THREE.Matrix4, magla: number) {
  g.magla = magla;
  kuca(g, { w: 1.7, h: 1.25, d: 1.5, zid: '#f3efe4', krov: '#9e4a34', k: 0.75, cetiri: true, snijeg: 0.6 }, m);
  prozori(g, 3, 1, 1.7, 1.25, 0.75, m, false, 0.2, 0.92);
  g.kutija(-0.15, 0, 0.98, 1.3, 0.62, 0.46, '#e6ddc9', m, { vrh: '#eef4f8' });
  const x = 1.08, z = 0.45;
  g.obrtno(x, 0, z, [[0.24, 0, '#efeadd'], [0.24, 0.8, '#efeadd'], [0.155, 1.05, '#f7f3e8'], [0.14, 2.9, '#f7f3e8'], [0.25, 3.05, '#e8e2d2'], [0.25, 3.2, '#e8e2d2'], [0.125, 3.2, '#cfc8b8'], [0.12, 3.75, '#f7f3e8'], [0.18, 3.78, '#6d7a80'], [0, 4.75, '#7f8c92']], 9, m, true);
  g.kutija(x, 4.7, z, 0.03, 0.24, 0.03, '#d8b25a', m);
  g.magla = 0;
}

/** Pravoslavna crkva: naizmjenični redovi kamena i cigle, zvonik s malom kupolom. */
function pravoslavna(g: Gradja, m: THREE.Matrix4, magla: number) {
  g.magla = magla;
  for (let k = 0; k < 7; k++) g.kutija(0, k * 0.2, 0, 1.3 - (k % 2) * 0.012, 0.2, 1.9, k % 2 ? '#b56a4c' : '#e9dcc2', m, { bez: 'dgz' });
  kuca(g, { w: 1.3, h: 0.01, d: 1.9, zid: '#e9dcc2', krov: '#7f3527', k: 0.6, zabat: true, snijeg: 0.7 }, m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 1.4, 0)));
  for (let k = 0; k < 12; k++) g.kutija(0, k * 0.2, 1.05, 0.6 - (k % 2) * 0.012, 0.2, 0.6, k % 2 ? '#b56a4c' : '#e9dcc2', m, { bez: 'dgz' });
  g.sjaj = 0.7;
  g.lice([[-0.1, 1.75, 1.36], [0.1, 1.75, 1.36], [0.1, 2.2, 1.36], [-0.1, 2.2, 1.36]], '#4d5a66', m);
  g.sjaj = 0;
  g.obrtno(0, 2.4, 1.05, [[0.36, 0, '#e9dcc2'], [0.36, 0.06, '#eef4f8'], [0.24, 0.1, '#55656b'], [0.3, 0.3, '#5d6f76'], [0.24, 0.5, '#6b7d83'], [0.05, 0.72, '#dfe9ec'], [0, 0.82, '#dfe9ec']], 8, m, true);
  g.kutija(0, 3.18, 1.05, 0.035, 0.32, 0.035, '#d8b25a', m);
  g.kutija(0, 3.36, 1.05, 0.17, 0.035, 0.035, '#d8b25a', m);
  g.kutija(0, 3.27, 1.05, 0.1, 0.03, 0.035, '#d8b25a', m);
  g.magla = 0;
}

/** Stavnja i kameni most. */
function rijeka(g: Gradja) {
  const put: readonly (readonly [number, number, number, number])[] = [[2.72, 4.74, -31.8, 0.05], [2.5, 4.36, -29.6, 0.09], [2.82, 4.0, -27.6, 0.15], [2.62, 3.56, -25.4, 0.24], [3.0, 3.06, -23.4, 0.4], [2.7, 2.5, -21.6, 0.62], [3.2, 1.9, -20.0, 0.9]];
  const tamna = hex('#3f5f70'), svijetla = hex('#8fb2c0'), led = hex('#dcebf2');
  g.polje(4, 18, (u, v, q) => {
    const t = v * (put.length - 1), i = Math.min(put.length - 2, Math.floor(t)), f = t - i, s = f * f * (3 - 2 * f);
    const a = put[i]!, b = put[i + 1]!;
    const x = a[0] + (b[0] - a[0]) * s, y = a[1] + (b[1] - a[1]) * f, z = a[2] + (b[2] - a[2]) * f, w = a[3] + (b[3] - a[3]) * f;
    q.set(X(x + (u - 0.5) * 2 * w, z), Y(y + 0.05, z) + (u === 0 || u === 1 ? 0.04 : 0), z);
  }, (u, v, _p, c) => {
    if (u === 0 || u === 1) c.copy(led);
    else c.copy(tamna).lerp(svijetla, 0.4 + 0.4 * Math.sin(v * 46 + u * 9));
  });
  // Most: luk od kamena, snijeg na ogradi.
  const m = mj(2.86, 3.12, -23.7, 1);
  const kamen = ['#9a958c', '#a8a297', '#8b867e'];
  const n = 11;
  const donji = (t: number) => (Math.abs(t) < 0.62 ? 0.42 * Math.sqrt(1 - (t / 0.62) ** 2) : -0.12);
  const gornji = (t: number) => 0.62 - 0.2 * t * t;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 - 1, b = ((i + 1) / n) * 2 - 1;
    const S = 0.92;
    g.lice([[a * S, donji(a), 0.22], [b * S, donji(b), 0.22], [b * S, gornji(b), 0.22], [a * S, gornji(a), 0.22]], kamen[i % 3]!, m);
    g.lice([[a * S, gornji(a), 0.25], [b * S, gornji(b), 0.25], [b * S, gornji(b) + 0.07, 0.25], [a * S, gornji(a) + 0.07, 0.25]], '#e9f0f5', m);
    g.lice([[a * S, gornji(a) + 0.07, 0.25], [b * S, gornji(b) + 0.07, 0.25], [b * S, gornji(b) + 0.05, -0.25], [a * S, gornji(a) + 0.05, -0.25]], '#f4f8fb', m);
  }
}

/** Ono što je odmah iza stakla: dva krova, ulična lampa, ograda i velike smreke uz rub. */
function* blizu(g: Gradja): Posao<void> {
  kuca(g, { w: 2.3, h: 1.35, d: 1.7, zid: '#e4c79a', krov: '#8e3a2b', k: 0.95, zabat: false, snijeg: 0.68, blizu: true, prozori: [4, 2], dimnjak: 0.22, vrata: true }, mj(-0.55, 2.3, -22.4, 1, 0.34));
  yield;
  kuca(g, { w: 1.9, h: 1.2, d: 1.5, zid: '#e9e2d3', krov: '#8f3324', k: 0.85, zabat: true, snijeg: 0.62, blizu: true, prozori: [3, 2], dimnjak: -0.24 }, mj(5.85, 2.75, -22.6, 0.95, -0.42));
  kuca(g, { w: 1.7, h: 1.25, d: 1.4, zid: '#cfb68e', krov: '#9a4632', k: 0.8, zabat: false, snijeg: 0.75, blizu: true, prozori: [3, 2], dimnjak: 0.26 }, mj(8.0, 2.75, -21.8, 1.1, -0.5));
  kuca(g, { w: 1.7, h: 1.25, d: 1.4, zid: '#efe6d2', krov: '#8f3324', k: 0.8, zabat: true, snijeg: 0.7, blizu: true, prozori: [3, 2], dimnjak: 0.26 }, mj(-3.0, 2.7, -21.6, 1.15, 0.5));
  yield;
  for (const [x, y, z, v] of [[7.35, 1.35, -19.7, 4.1], [6.62, 1.55, -20.6, 2.5], [-2.35, 1.2, -19.6, 3.5], [-1.72, 1.6, -20.6, 1.9], [4.55, 2.62, -23.0, 1.15], [4.9, 2.74, -23.4, 0.9], [1.05, 2.82, -23.2, 1.05], [1.36, 3.0, -23.8, 0.8], [9.2, 1.3, -20.2, 3.8], [-4.2, 1.3, -20.2, 4.0]] as const)
    smreka(g, X(x, z), Y(y, z), z, v * mjera(z), 0.25, x * 3.1, v > 2 ? 5 : 3, v > 2 ? 9 : 6, 0.7);
  yield;
  // Ulična lampa.
  const m = mj(4.35, 1.75, -20.2);
  g.obrtno(0, 0, 0, [[0.09, 0, '#2c3236'], [0.05, 0.18, '#2c3236'], [0.032, 2.35, '#2c3236']], 6, m, true);
  g.kutija(0, 2.33, 0, 0.2, 0.04, 0.2, '#2c3236', m, { bez: '' });
  g.sjaj = 1;
  g.obrtno(0, 2.37, 0, [[0.07, 0, '#c9d4da'], [0.12, 0.26, '#c9d4da']], 6, m, true);
  g.sjaj = 0;
  g.obrtno(0, 2.63, 0, [[0.17, 0, '#2c3236'], [0.09, 0.09, '#eef4f8'], [0, 0.17, '#f6fafc']], 6, m);
  // Drvena ograda pod snijegom.
  for (let i = 0; i < 13; i++) {
    const x = -3.2 + i * 0.36;
    const o = mj(x, 1.62 + 0.03 * Math.sin(i * 2), -20.4, 1, 0.1 * Math.sin(i * 5));
    g.kutija(0, 0, 0, 0.13, 0.62, 0.05, i % 3 ? '#7a5a40' : '#6a4c36', o, { bez: 'dzg' });
    g.kutija(0, 0.62, 0, 0.17, 0.06, 0.1, '#f2f7fb', o, { bez: 'dz' });
  }
  g.kutija(0, 0, 0, 4.7, 0.09, 0.04, '#6a4c36', mj(-1.05, 1.88, -20.48), { bez: 'dz', vrh: '#f2f7fb' });
}

function* gradi(g: Gradja): Posao<void> {
  // Daleki grebeni, piramidalno brdo u dnu doline, pa strme strane.
  brdo(g, { z: -44, greben: [[-9, 7.4], [-4, 7.9], [0, 7.35], [3, 7.75], [7, 7.3], [11, 7.9], [15, 7.4]], dno: 4.6, magla: 0.72, gusto: 1.9, sjeme: 2, neravno: 0.2 });
  yield;
  brdo(g, { z: -39, greben: [[-2, 5.2], [0.6, 5.9], [2.0, 6.9], [3.05, 7.95], [4.0, 7.0], [5.4, 6.0], [8, 5.2]], dno: 4.4, magla: 0.5, gusto: 1.7, sjeme: 5, neravno: 0.09, smreka: 26, visinaSmreke: 0.17 });
  yield;
  brdo(g, { z: -34, greben: [[-9, 8.7], [-4, 8.5], [-1.6, 7.9], [0.2, 6.9], [1.4, 5.7], [2.35, 4.7]], dno: 3.9, magla: 0.3, gusto: 1.35, sjeme: 9, smreka: 34, visinaSmreke: 0.3 });
  yield;
  brdo(g, { z: -33.4, greben: [[3.1, 4.7], [4.1, 5.9], [5.2, 7.0], [6.7, 8.0], [9, 8.6], [14, 8.8]], dno: 3.9, magla: 0.27, gusto: 1.35, sjeme: 13, smreka: 34, visinaSmreke: 0.3 });
  yield;
  brdo(g, { z: -28.6, greben: [[-9, 7.6], [-4, 7.0], [-2, 6.3], [-0.7, 5.3], [0.6, 4.3], [1.7, 3.6]], dno: 2.2, magla: 0.12, gusto: 1, sjeme: 21, smreka: 22, visinaSmreke: 0.5 });
  yield;
  brdo(g, { z: -28.2, greben: [[3.9, 3.7], [5.2, 4.3], [6.6, 5.2], [8, 6.4], [10, 7.2], [14, 7.6]], dno: 2.2, magla: 0.1, gusto: 1, sjeme: 27, smreka: 20, visinaSmreke: 0.5 });
  yield;
  teren(g, { x: [-7, 12], blizu: [1.7, -21.2], daleko: [4.95, -32.5], sjeme: 3, magla: [0.5, 0.05], boja: '#f2f7fb', mrlje: '#b9cbdd' });
  rijeka(g);
  yield;
  yield* grad(g);
  yield;
  crkva(g, mj(4.62, 4.02, -26.2, 0.52, -0.3), 0.1);
  dzamija(g, mj(1.12, 3.72, -25.4, 0.5, 0.32), 0.08);
  yield;
  pravoslavna(g, mj(5.02, 5.02, -28.0, 0.36, -0.2), 0.2);
  yield;
  yield* blizu(g);
  // Potporni zid uz cestu; Stavnja ispod nje ode u kanal.
  for (let i = 0; i < 26; i++) {
    const x = -5 + i * 0.6, m = mj(x, 1.66, -20.75);
    if (Math.abs(x - 3.0) < 0.9) g.kutija(0, 0.32, 0, 0.6, 0.12, 0.2, '#8f8a82', m, { vrh: SNIJEG });
    else g.kutija(0, 0, 0, 0.59, 0.42 + 0.02 * (i % 3), 0.2, ['#9a958c', '#8b867e', '#a39d92'][i % 3]!, m);
    g.kutija(0, 0.43, 0.02, 0.6, 0.09, 0.3, '#e6eef5', m, { vrh: SNIJEG });
  }
  // Cesta tik ispod prozora.
  teren(g, { x: [-6, 11], blizu: [0.7, -18.25], daleko: [2.05, -21.4], sjeme: 11, boja: '#f7fafc', mrlje: '#b9cbdd', kvrge: 0.07 });
}

export function* pogledVares(alat: Alat): Posao<MjestoScena> {
  const slika = yield* naslikaj(alat, 'mjesto-suma', 1024, 512, suma);
  return yield* slozi(alat, {
    id: 'vares', slika, g: new Gradja(), gradi, snijeg: 300, prolaznici: ZIMSKI,
    dim: [[-0.02, 4.75, -22.5, 0.5], [5.42, 4.7, -22.7, 0.46], [7.6, 4.9, -21.9, 0.5], [0.22, 5.18, -25.3, 0.3], [6.3, 5.32, -26.9, 0.24], [2.1, 4.95, -28.7, 0.2], [3.82, 5.0, -28.8, 0.2]],
    svjetla: [[4.35, 4.25, -20.15, 3.27], [4.35, 4.25, -20.15, 0.82], [-0.4, 2.9, -21.3, 2.28], [5.8, 3.3, -21.6, 1.91], [4.55, 4.5, -25.8, 1.24], [2.95, 4.85, -30, 1.68], [1.4, 4.85, -28, 1.76]],
    vrijeme(v) {
      v.snijeg = 0.6;
      v.vjetar = 0.2;
    },
  });
}
