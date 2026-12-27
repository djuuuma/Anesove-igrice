import type * as THREE from 'three';
import type { MjestoScena } from '../../ugovor';
import type { Alat } from '../alat';
import type { Posao } from '../likovi/posao';
import { paleta } from './doba';
import { Gradja, hex, kuca, prozori, type OpisKuce } from './gradja';
import { NA_VJETRU, PUTUJE_30, VODA } from './napolju';
import { autobusMali, covjek, drvo, mat, stand } from './predmeti';
import type { OpisPjesaka } from './prolaznici';
import { slozi, talas } from './prozor';
import { brdo, grudva, mj, mjera, teren, val, X, Y } from './ravan';
import { krosnje, naslikaj, type OpisSlike } from './slike';

/**
 * Visoko u proljeće, između dva pljuska: Visočica pravilnog trouglastog oblika iznad crvenih krovova,
 * turistički autobusi na cesti i štandovi s kristalima. Kad kiša stane, iza brda izađe duga.
 */
type T = [number, number, number];

export const PROLJECE = paleta(5.7, 19.4, {
  jutro: { gore: '#5f9fd6', sredina: '#b9dbe8', dolje: '#f8eac8', oblaci: '#ffffff', sunce: '#ffe6b0', jako: 1.15, nebo: '#b2cfdf', tlo: '#8f9f78', magla: '#cfe0dc', unutra: '#ffe6ba', jacina: 2.3 },
  podne: { gore: '#4f97d8', sredina: '#a5d2ec', dolje: '#e2f2ec', oblaci: '#ffffff', sunce: '#fff4da', jako: 1.25, nebo: '#b6d2e6', tlo: '#98a880', magla: '#c8e0e2', unutra: '#fff3d8', jacina: 2.7 },
  popodne: { gore: '#5a97cc', sredina: '#b9d3dc', dolje: '#f7e6bc', oblaci: '#fff6e4', sunce: '#ffe2a8', jako: 1.2, nebo: '#b0c8d6', tlo: '#9c9c78', magla: '#dcdcc8', unutra: '#ffdfa6', jacina: 2.5 },
});

/** Visočica: dvije ravne strane koje se sastaju na oštrom grebenu prema gledaocu. */
function visocica(g: Gradja) {
  const vrh: T = [3.55, 8.28, -40], lijevo: T = [-0.75, 4.7, -38.5], naprijed: T = [4.55, 4.35, -33.5], desno: T = [8.3, 4.75, -39];
  g.magla = 0.26;
  const strana = (a: T, b: T, sjeme: number, svijetla: string, tamna: string) => {
    const s = hex(svijetla), t = hex(tamna);
    g.polje(16, 12, (u, v, q) => {
      // v = 0 na vrhu; neravnine rastu prema dnu, a ivice ostaju prave.
      const e = Math.sin(Math.PI * u) * v, k = Math.max(0.001, v);
      const x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u, z = a[2] + (b[2] - a[2]) * u;
      const px = vrh[0] + (x - vrh[0]) * k, py = vrh[1] + (y - vrh[1]) * k + 0.05 * val(u * 7 + v * 3, sjeme) * e, pz = vrh[2] + (z - vrh[2]) * k;
      q.set(X(px, pz), Y(py, pz), pz);
    }, (u, v, _p, c) => c.copy(t).lerp(s, 0.6 + 0.4 * Math.sin(u * 9 + v * 13 + sjeme)), (u, v) => [u * 0.62 + sjeme * 0.21, 1 - v * 0.62]);
  };
  strana(lijevo, naprijed, 3, '#f4ffdf', '#d2e6bc');
  strana(naprijed, desno, 5, '#93a98c', '#788f78');
  // Krošnje po ivicama, da obris bude živ, a oblik i dalje pravilan.
  for (const [a, kom] of [[lijevo, 32], [desno, 28], [naprijed, 22]] as const)
    for (let i = 1; i < kom; i++) {
      const t = i / kom, z = vrh[2] + (a[2] - vrh[2]) * t + 0.15;
      grudva(g, X(vrh[0] + (a[0] - vrh[0]) * t, z), Y(vrh[1] + (a[1] - vrh[1]) * t + 0.01, z), z, 0.1 * mjera(z) * (0.7 + 0.5 * Math.abs(Math.sin(i * 7.3))), a === desno ? ['#2c4f2c', '#3a6334', '#577e42'] : ['#335a2e', '#4b7a38', '#7da34c'], 5, i);
    }
  g.magla = 0;
}

function* gradic(g: Gradja): Posao<void> {
  const zid = ['#f2ead8', '#ead9b4', '#e9e4da', '#dfc9a0', '#f4efe2', '#e2b98f'];
  const krov = ['#a8452f', '#9a3d2a', '#b5523a', '#8f3a2a'];
  let i = 0;
  const kuce = (l: readonly (readonly [number, number, number, number, Partial<OpisKuce>?])[], z: number, magla: number) => {
    g.magla = magla;
    for (const [x, y, v, ry, o] of l) {
      const w = 1.05 + 0.35 * Math.abs(Math.sin(i * 3.1)), h = 0.7 + 0.4 * Math.abs(Math.sin(i * 5.7));
      kuca(g, { w, h, d: 0.8, zid: zid[(i * 5) % zid.length]!, krov: krov[(i * 3) % krov.length]!, k: 0.46, snijeg: 0, prozori: v > 0.36 ? [3, 2] : [2, 1], zabat: i % 3 === 0, cetiri: i % 4 === 1, dimnjak: v > 0.36 ? (i % 2 ? 0.24 : -0.26) : undefined, ...o }, mj(x, y, z - 0.02 * i, v, ry));
      i++;
    }
    g.magla = 0;
  };
  // Grad u podnožju, od dalekih prema bližim kućama.
  kuce([[-1.8, 5.45, 0.28, 0.3], [-1.2, 5.4, 0.3, -0.2], [-0.6, 5.36, 0.28, 0.1], [0, 5.32, 0.3, 0.3], [0.62, 5.28, 0.29, -0.3], [1.25, 5.24, 0.3, 0.2], [5.4, 5.24, 0.3, -0.2], [6.0, 5.28, 0.29, 0.2], [6.65, 5.34, 0.3, -0.3], [7.3, 5.4, 0.29, 0.1]], -33, 0.22);
  yield;
  kuce([[-2.0, 5.2, 0.38, 0.4], [-1.1, 5.12, 0.4, 0.2], [-0.25, 5.06, 0.38, -0.2], [0.62, 5.02, 0.4, 0.3], [1.55, 5.0, 0.38, 0.1], [2.35, 4.98, 0.34, -0.2], [3.0, 4.98, 0.32, 0.3], [4.9, 5.0, 0.36, 0.2], [5.7, 5.02, 0.39, -0.25], [6.55, 5.08, 0.4, 0.15], [7.4, 5.16, 0.4, -0.35]], -31.6, 0.15);
  yield;
  // Džamija s munarom.
  const D = mj(1.05, 4.94, -30.9, 0.5, 0.2);
  g.magla = 0.1;
  kuca(g, { w: 1.5, h: 1.05, d: 1.4, zid: '#f6f2e6', krov: '#8e7f72', k: 0.7, cetiri: true, snijeg: 0 }, D);
  prozori(g, 3, 1, 1.5, 1.05, 0.7, D, false, 0.2, 0.92);
  g.obrtno(1.02, 0, 0.3, [[0.2, 0, '#efeadd'], [0.13, 0.9, '#f7f3e8'], [0.12, 2.75, '#f7f3e8'], [0.22, 2.9, '#e8e2d2'], [0.22, 3.04, '#e8e2d2'], [0.11, 3.05, '#cfc8b8'], [0.11, 3.5, '#f7f3e8'], [0.16, 3.52, '#5f7077'], [0, 4.4, '#7f8c92']], 9, D, true);
  g.magla = 0;
  for (const [x, y, z, v, s] of [[-1.5, 4.72, -30.4, 0.6, 1], [2.0, 4.7, -30.4, 0.42, 2], [3.55, 4.68, -30.6, 0.5, 3], [4.25, 4.7, -30.5, 0.44, 6], [6.1, 4.74, -30.4, 0.5, 4], [7.7, 4.8, -30.2, 0.62, 5]] as const) drvo(g, mj(x, y, z, v), { sjeme: s, daleko: true, sara: 0.12 });
}

/** Cesta ispod brda i autobusi koji dovoze turiste. */
function cesta(g: Gradja) {
  teren(g, { x: [-9, 14], blizu: [4.5, -28.6], daleko: [4.76, -30.2], sjeme: 4, boja: '#8d9094', mrlje: '#7c7f84', kvrge: 0, mreza: [8, 1] });
  for (let i = 0; i < 16; i++) g.kutija(0, 0, 0, 0.4, 0.012, 0.04, '#e9e6da', mj(-6 + i * 0.95, 4.64, -29.4), { bez: 'dzlr' });
  const boje = [['#f3f1ea', '#2f7f8f'], ['#f0c23a', '#b3261e'], ['#dfe6ea', '#7a3f9a'], ['#c9402f', '#f3ead0']] as const;
  boje.forEach(([b, p], i) => {
    const y = i % 2 ? 4.7 : 4.56, z = i % 2 ? -29.8 : -29;
    g.mice(PUTUJE_30, 25 * mjera(z), 0, 0, i * 0.25, () => autobusMali(g, mj(-9, y, z, 1.75), b, p));
  });
}

/** Kristali na tezgi: ametist, ružičasti kvarc, gorski kristal, citrin, malahit. */
const KRISTALI = [['#6a3fa8', '#a878e0', '#ead8ff'], ['#c06a88', '#eeaac0', '#ffe6ee'], ['#8fb4c4', '#d6ecf4', '#ffffff'], ['#c48a2a', '#f0c860', '#fff2c4'], ['#2f8f7a', '#76d0b4', '#dcfff0']] as const;
function kristal(g: Gradja, x: number, y: number, z: number, h: number, vrsta: number, m: THREE.Matrix4, siljaka = 3) {
  const b = KRISTALI[vrsta % KRISTALI.length]!;
  for (let i = 0; i < siljaka; i++) {
    const a = i * 2.1 + vrsta, k = i ? 0.55 + 0.2 * Math.sin(i * 3) : 1, r = h * 0.17 * (i ? 0.8 : 1);
    const M = m.clone().multiply(mat(x + (i ? Math.sin(a) * h * 0.2 : 0), y, z + (i ? Math.cos(a) * h * 0.14 : 0), 1, a, i ? -Math.sin(a) * 0.35 : 0.05));
    // Donji dio je mutan, vrh hvata svjetlo.
    g.obrtno(0, 0, 0, [[r * 0.85, 0, b[0]], [r, h * k * 0.62, b[1]], [0, h * k, b[2]]], 5, M);
  }
}

function* tezge(g: Gradja): Posao<void> {
  const S: readonly (readonly [number, number, number, number, number, readonly [string, string]])[] = [
    [-1.35, 1.72, -20.9, 3.1, 0.22, ['#7a3f9a', '#f3ead8']], [6.35, 1.72, -20.9, 3.1, -0.24, ['#2f7f8f', '#f3ead8']], [3.15, 2.62, -23.3, 1.9, 0.05, ['#c9402f', '#f6eeda']],
  ];
  for (const [k, [x, y, z, v, ry, boje]] of S.entries()) {
    const M = mj(x, y, z, v, ry);
    stand(g, M, boje, () => {
      for (let i = 0; i < 7; i++) kristal(g, -0.38 + i * 0.125, 0.46, 0.08 * (i % 2) - 0.02, 0.17 + 0.11 * Math.abs(Math.sin(i * 2.2 + k)), i + k, M);
      // Veliki kristal u sredini i privjesci ispod tende.
      kristal(g, 0.05 - 0.2 * k, 0.46, -0.08, 0.42, k, M, 4);
      for (let i = 0; i < 7; i++) {
        const h = 0.08 + 0.05 * (i % 3), b = KRISTALI[(i + k) % 5]!;
        g.obrtno(-0.42 + i * 0.14, 0.86 - h, 0.28, [[0, 0, b[0]], [0.02, 0.03, b[1]], [0, 0.075, b[2]]], 4, M);
      }
    });
    yield;
  }
  // Turisti koji gledaju brdo.
  const L: readonly (readonly [number, number, number, number, number, string, string, string?])[] = [
    [2.3, 2.5, -22.6, 1.25, 2.9, '#e0902c', '#4a5a7a', '#efdcaa'], [4.05, 2.46, -22.5, 1.2, 3.4, '#3f8f9a', '#6a543d', '#d9e4e8'], [4.5, 2.5, -22.8, 1.28, 2.6, '#c23a4a', '#2f3a50'], [0.6, 2.5, -22.4, 1.22, 3.0, '#6d9a3f', '#77695a', '#efdcaa'],
  ];
  for (const [x, y, z, v, ry, gore, dolje, sesir] of L) covjek(g, mj(x, y, z, v, ry), { gore, dolje, sesir });
}

function* gradi(g: Gradja): Posao<void> {
  brdo(g, { z: -45, greben: [[-9, 6.6], [-4, 7.0], [-1, 6.5], [2, 6.3], [5, 6.6], [8, 6.9], [11, 7.2], [15, 6.8]], dno: 4.4, magla: 0.7, gusto: 1.8, sjeme: 2, boje: ['#d6e6c4', '#c2d8b4'] });
  yield;
  visocica(g);
  yield;
  brdo(g, { z: -36, greben: [[-9, 6.9], [-5, 6.5], [-2.6, 6.0], [-1.0, 5.3], [0.6, 4.8]], dno: 4.0, magla: 0.24, gusto: 1.4, sjeme: 9, boje: ['#ffffff', '#dbe8c8'], smreka: 22, visinaSmreke: 0.24, krosnje: ['#335a2e', '#4b7a38', '#7da34c'] });
  brdo(g, { z: -35.4, greben: [[6.2, 4.8], [7.4, 5.5], [9, 6.2], [14, 6.8]], dno: 4.0, magla: 0.22, gusto: 1.4, sjeme: 13, boje: ['#f4ffe4', '#dbe8c8'], smreka: 14, visinaSmreke: 0.26, krosnje: ['#335a2e', '#4b7a38', '#7da34c'] });
  yield;
  teren(g, { x: [-8, 13], blizu: [2.2, -21.5], daleko: [5.3, -36], sjeme: 3, boja: '#8fb558', mrlje: '#6f9a45', magla: [0.4, 0], bojaMagle: '#c8dcc8' });
  // Bosna između livada.
  g.sjaj = VODA;
  teren(g, { x: [-8, 13], blizu: [3.9, -26.4], daleko: [4.16, -27.1], sjeme: 7, boja: '#4f8f8a', mrlje: '#76b0a4', kvrge: 0.02, mreza: [20, 2] });
  g.sjaj = 0;
  yield;
  yield* gradic(g);
  yield;
  cesta(g);
  yield;
  yield* tezge(g);
  yield;
  // Trg od kocke ispred prozora.
  teren(g, { x: [-6, 11], blizu: [0.7, -18.25], daleko: [2.52, -23.6], sjeme: 11, boja: '#cdbfa8', mrlje: '#b3a48c', kvrge: 0.03, mreza: [30, 10] });
  // Lipe uz rub prozora, iza tezgi.
  for (const [x, y, z, v, s] of [[-2.7, 2.1, -22.6, 5.6, 3], [8.1, 2.1, -22.4, 5.9, 7]] as const) drvo(g, mj(x, y, z, v), { sjeme: s, sara: 0.4, boje: ['#ffffff', '#6f8468'] });
  // Zastavice na konopcu preko trga.
  const n = 22;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), M = mj(-1.6 + 8.6 * t, 6.35 - 0.84 * (1 - (2 * t - 1) ** 2), -21, 1, 0.1 * Math.sin(i));
    g.mice(NA_VJETRU, 0, 0, 0, i * 0.13, () => g.lice([[-0.13, 0, 0], [0, -0.3, 0.01], [0.13, 0, 0]], ['#c9402f', '#f0c23a', '#2f7f8f', '#7a3f9a', '#f6f1e4'][i % 5]!, M), M);
  }
}

export const LJUDI_VISOKO: readonly OpisPjesaka[] = [
  { kaput: '#e0902c', rub: '#3f6a7a', hlace: '#c9b48a', cizme: '#6d4a2c', dno: 5.0, nosi: 'ruksak', brzina: 1.5, odjeca: 'kosulja', noge: 'gole', glava: 'sesir', kosa: '#8a5a2c' },
  { kaput: '#c9402f', rub: '#f6eeda', hlace: '#3a4356', cizme: '#2a2a2e', dno: 3.6, nosi: 'kisobran', brzina: 1.6, odjeca: 'kaput', noge: 'cipele', glava: 'kosa', kosa: '#2c1c14' },
  { kaput: '#6d5aa8', rub: '#efe6f4', hlace: '#4a4458', cizme: '#5a3a5a', dno: 2.9, nosi: 'kristal', brzina: 1.2, odjeca: 'haljina', noge: 'gole', glava: 'kosa', kosa: '#7a3b1e' },
];

/** Pljusak dođe, prođe, i iza njega ostane duga: ciklus od 110 s. */
const CIKLUS = 110;

/** Slika terena; dijeli je i dolazak. */
export const TEREN_VISOKO: OpisSlike = ['mjesto-proljece', 1024, 512, krosnje({
  tlo: '#7fa850', mrlje: ['#95b85a', '#6b9444', '#a9c26a'], krosnje: [['#3c6a33', '#5f9145'], ['#477838', '#74a54c'], ['#2f5a30', '#4d8040'], ['#5a8a3c', '#93bb58']], vel: 24, gusto: 0.62, smreka: 0.12,
})];

export function* pogledVisoko(alat: Alat): Posao<MjestoScena> {
  const slika = yield* naslikaj(alat, ...TEREN_VISOKO);
  return yield* slozi(alat, {
    id: 'visoko', slika, g: new Gradja(), gradi, paleta: PROLJECE, kisa: 320, prolaznici: LJUDI_VISOKO, oblacno: 0.42,
    svjetla: [[-1.35, 4.2, -20.4, 2.6], [6.35, 4.2, -20.4, 2.6], [3.15, 4.3, -22.9, 1.8], [0.4, 4.8, -28, 1.6]],
    // S kišobranom se izlazi samo dok pada.
    smije: (i, v) => (i === 1) === v.kisa > 0.25,
    vrijeme(v, t) {
      v.kisa = talas(t % CIKLUS, 52, 84, 5);
      v.vjetar = 0.25 + 0.45 * v.kisa + 0.1 * Math.sin(t * 0.2);
    },
    duga: (t) => talas(t % CIKLUS, 80, 108, 6),
  });
}
