import * as THREE from 'three';
import type { MjestoScena } from '../../ugovor';
import type { Alat } from '../alat';
import type { Posao } from '../likovi/posao';
import { paleta } from './doba';
import { Gradja, kuca } from './gradja';
import { NA_VALU, VODA, type Napolju } from './napolju';
import { covjek, dajakCamac, dajakas, drvo, mat, otvor } from './predmeti';
import type { OpisPjesaka } from './prolaznici';
import { slozi, type Zivo } from './prozor';
import { brdo, mj, mjera, teren, X, Y } from './ravan';
import { krosnje, naslikaj, type OpisSlike } from './slike';

/**
 * Banja Luka u oktobru: zlatni kestenovi nad Vrbasom, zidine Kastela s kulom preko vode i dajak čamac
 * koji čovjek tjera motkom o dno (sve prema fotografijama Kastela i dajaka).
 */
export const ZLATNO = paleta(6.7, 17.9, {
  jutro: { gore: '#6d9fc8', sredina: '#c4d6da', dolje: '#fbe3b4', oblaci: '#fff4e0', sunce: '#ffd894', jako: 1.25, nebo: '#b4bfc0', tlo: '#a8956a', magla: '#ecd9b4', unutra: '#ffd894', jacina: 2.5 },
  podne: { gore: '#5596cc', sredina: '#b0d0de', dolje: '#f7ecc8', oblaci: '#fffdf4', sunce: '#ffe6b0', jako: 1.35, nebo: '#b6c6cc', tlo: '#ab9a70', magla: '#e6dcc0', unutra: '#ffe4ac', jacina: 2.8 },
  popodne: { gore: '#5f92c2', sredina: '#cfcfc0', dolje: '#ffd68c', oblaci: '#ffe9c4', sunce: '#ffca78', jako: 1.35, nebo: '#b4b4a8', tlo: '#b0905a', magla: '#f0d09c', unutra: '#ffca78', jacina: 2.7 },
});

/** Kastel: kameni bedemi s otvorima i kula sa šiljatim krovom. */
function* kastel(g: Gradja): Posao<void> {
  const k = ['#a6a498', '#928f82', '#bab7aa', '#85826f'];
  const Z = -33;
  // Bedem se lomi, pa svaki dio hvata drugačije svjetlo.
  const D: readonly (readonly [number, number, number, number])[] = [[-1.6, 5.62, 0.72, 0.15], [-0.35, 5.6, 0.76, -0.05], [0.95, 5.58, 0.8, 0.12], [2.25, 5.56, 0.84, -0.1], [4.85, 5.56, 0.84, 0.14], [6.15, 5.58, 0.78, -0.06], [7.45, 5.6, 0.72, 0.1]];
  g.magla = 0.04;
  for (const [i, [x, y, h, ry]] of D.entries()) {
    const M = mj(x, y, Z, 1, ry);
    g.kutija(0, -0.3, 0, 1.36, h + 0.3, 0.3, k[i % 4]!, M, { bez: 'dz', vrh: '#cfc7b2' });
    for (let j = 0; j < 12; j++) {
      const a = -0.6 + ((j * 0.618 + i * 0.2) % 1) * 1.2, b = -0.1 + ((j * 0.377 + i * 0.3) % 1) * (h - 0.05);
      g.lice([[a - 0.08, b, 0.154], [a + 0.08, b, 0.154], [a + 0.08, b + 0.05, 0.154], [a - 0.08, b + 0.05, 0.154]], k[(i + j) % 4]!, M);
    }
    if (i % 2) otvor(g, 0.1, 0.12, 0.13, 0.26, 0.156, '#4a4438', M, 5);
  }
  yield;
  const T = mj(3.55, 5.26, Z + 0.2, 1);
  g.kutija(0, 0, 0, 0.95, 1.5, 0.8, '#a09d8e', T, { bez: 'dz' });
  for (let j = 0; j < 26; j++) {
    const a = -0.42 + ((j * 0.618) % 1) * 0.84, b = 0.05 + ((j * 0.377) % 1) * 1.38;
    g.lice([[a - 0.06, b, 0.404], [a + 0.06, b, 0.404], [a + 0.06, b + 0.05, 0.404], [a - 0.06, b + 0.05, 0.404]], k[j % 4]!, T);
  }
  otvor(g, 0, 0.72, 0.2, 0.4, 0.408, '#3a342a', T);
  g.obrtno(0, 1.46, 0, [[0.78, 0, '#3f3d3a'], [0.74, 0.03, '#5a5752'], [0, 1.05, '#7a766e']], 4, T, false, Math.PI / 4);
  yield;
  // Krovovi grada iza bedema: Ferhadija i kupole Hrama Hrista Spasitelja u daljini.
  g.magla = 0.3;
  const F = mj(0.85, 6.02, -37, 0.62);
  g.kutija(0, 0, 0, 1.1, 0.5, 0.8, '#ddd6c4', F, { bez: 'dz', vrh: '#8a9298' });
  g.obrtno(0, 0.5, 0, [[0.42, 0, '#cfc8b6'], [0.42, 0.12, '#ddd6c4'], [0.38, 0.14, '#7d868c'], [0.3, 0.36, '#8f999f'], [0, 0.5, '#a3adb2']], 10, F, true);
  g.obrtno(0.78, 0, 0, [[0.12, 0, '#ddd6c4'], [0.085, 0.6, '#e9e3d4'], [0.08, 1.9, '#e9e3d4'], [0.15, 2.0, '#d3ccba'], [0.15, 2.08, '#d3ccba'], [0.075, 2.1, '#e9e3d4'], [0.075, 2.4, '#e9e3d4'], [0.1, 2.42, '#6d777e'], [0, 3.1, '#87929a']], 8, F, true);
  const H = mj(6.0, 6.0, -37.5, 0.74);
  for (let i = 0; i < 5; i++) g.kutija(0, i * 0.16, 0, 1.2, 0.16, 0.8, i % 2 ? '#d8a878' : '#f0e4c8', H, { bez: i < 4 ? 'dgz' : 'dz', vrh: '#c9a24a' });
  const kupola = (x: number, y: number, r: number, h: number) => g.obrtno(x, y, 0, [[r, 0, '#f0e4c8'], [r, h, '#e4c89c'], [r * 1.15, h + 0.01, '#b8862e'], [r * 0.95, h + r * 0.8, '#dba93e'], [0, h + r * 1.35, '#f2cc66']], 9, H, true);
  kupola(0, 0.8, 0.3, 0.36);
  kupola(-0.44, 0.8, 0.13, 0.2);
  kupola(0.44, 0.8, 0.13, 0.2);
  // Kućice između njih.
  for (const [i, [x, y]] of ([[-1.8, 5.95], [-0.9, 5.98], [-0.1, 5.96], [2.0, 5.98], [2.75, 5.96], [4.5, 5.96], [5.1, 5.98], [7.0, 5.98], [7.8, 5.95]] as const).entries())
    kuca(g, { w: 1.2, h: 0.8, d: 0.7, zid: ['#ead9b8', '#dcc09a', '#efe6d0'][i % 3]!, krov: ['#a8543a', '#b5653f'][i % 2]!, k: 0.4, snijeg: 0, prozori: [2, 1], cetiri: i % 2 === 0 }, mj(x, y + 0.18, -36, 0.42, 0.2 * Math.sin(i)));
  g.magla = 0;
}

const JESEN: readonly [string, string] = ['#ffffff', '#8a6a48'];

function* gradi(g: Gradja): Posao<void> {
  brdo(g, { z: -45, greben: [[-10, 7.9], [-6, 7.5], [-3, 7.65], [0, 7.2], [3, 7.05], [6, 7.35], [9, 7.8], [14, 8]], dno: 5.4, magla: 0.46, gusto: 1.9, sjeme: 5, neravno: 0.14 });
  brdo(g, { z: -40.5, greben: [[-10, 7.4], [-5, 7.05], [-2.4, 6.65], [0.5, 6.4], [4, 6.35], [6.5, 6.65], [9, 7.2], [14, 7.4]], dno: 5.4, magla: 0.24, gusto: 1.7, sjeme: 9, neravno: 0.1, boje: ['#ffffff', '#e6d6b8'] });
  yield;
  yield* kastel(g);
  yield;
  // Drveće ispod bedema i na drugoj obali.
  for (const [i, [x, y, z, v]] of ([[-2.4, 5.24, -31.4, 1.35], [-1.1, 5.26, -31.6, 0.85], [0.2, 5.24, -31.6, 0.7], [1.75, 5.22, -31.5, 0.62], [5.0, 5.22, -31.4, 0.7], [6.6, 5.26, -31.5, 0.95], [7.9, 5.24, -31.2, 1.4]] as const).entries())
    drvo(g, mj(x, y, z, v), { sjeme: i * 3 + 1, daleko: true, sara: 0.12, boje: JESEN });
  yield;
  // Obala, Vrbas i njegov odsjaj.
  teren(g, { x: [-8, 13], blizu: [5.12, -30.6], daleko: [5.68, -33.4], sjeme: 4, boja: '#a89a4c', mrlje: '#8a8a40', kvrge: 0.03, mreza: [20, 2] });
  g.sjaj = VODA * 0.72;
  teren(g, { x: [-8, 13], blizu: [4.5, -27.6], daleko: [5.16, -30.8], sjeme: 5, boja: '#4f8a72', mrlje: '#8f8a48', kvrge: 0.01, mreza: [16, 2] });
  g.sjaj = VODA * 0.86;
  teren(g, { x: [-8, 13], blizu: [3.5, -23.6], daleko: [4.54, -27.7], sjeme: 7, boja: '#2f8a7a', mrlje: '#47a08a', kvrge: 0.01, mreza: [18, 4] });
  g.sjaj = 0;
  yield;
  // Šetalište: trava s lišćem, staza, ograda i klupa.
  teren(g, { x: [-6, 11], blizu: [2.2, -21.2], daleko: [3.62, -23.9], sjeme: 9, boja: '#9a9a48', mrlje: '#b8923c', kvrge: 0.06, mreza: [24, 5] });
  teren(g, { x: [-6, 11], blizu: [0.7, -18.25], daleko: [2.3, -21.4], sjeme: 11, boja: '#c4b08a', mrlje: '#b09a70', kvrge: 0.02, mreza: [20, 4] });
  for (let i = 0; i < 90; i++) {
    const x = -4 + ((i * 0.618) % 1) * 13, t = (i * 0.377) % 1, M = mj(x, 1.0 + t * 2.4, -18.9 - t * 4.4, 0.12 + 0.05 * Math.sin(i), i * 1.3);
    g.lice([[-0.5, 0.06, 0], [0, 0.06, 0.4], [0.5, 0.06, 0], [0, 0.12, -0.45]], ['#d88a24', '#b8601e', '#e2b23c', '#9a4a1c', '#c9a02c'][i % 5]!, M);
  }
  for (let i = 0; i < 18; i++) g.kutija(0, 0, 0, 0.05, 0.62, 0.05, '#3a4a42', mj(-3.2 + i * 0.66, 3.1, -23.4), { bez: 'dz' });
  for (const y of [0.3, 0.6]) g.kutija(0, y, 0, 12.4, 0.045, 0.04, '#4a5c52', mj(2.4, 3.1, -23.4), { bez: 'dz' });
  const K = mj(3.3, 2.3, -22.2, 1.35, Math.PI + 0.1);
  for (let i = 0; i < 3; i++) {
    g.kutija(0, 0.3, -0.12 + i * 0.12, 1.3, 0.035, 0.09, '#a8703a', K, { bez: 'd' });
    g.kutija(0, 0.42 + i * 0.12, -0.2, 1.3, 0.09, 0.035, '#b87c42', K, { bez: 'd' });
  }
  for (const x of [-0.5, 0.5]) g.kutija(x, 0, -0.08, 0.05, 0.72, 0.34, '#33403a', K, { bez: 'd' });
  // Dvoje na klupi gleda rijeku.
  covjek(g, K.clone().multiply(mat(-0.25, 0.08, 0, 0.95)), { gore: '#a8402f', dolje: '#3a3f52', sjedi: true, kosa: '#5a3420' });
  covjek(g, K.clone().multiply(mat(0.2, 0.08, 0, 1.0)), { gore: '#3f5a4a', dolje: '#4a4238', sjedi: true, sesir: '#5a4a38' });
  yield;
  // Kestenovi sprijeda: krošnje drže gornje uglove.
  for (const [x, y, z, v, s] of [[-2.55, 1.7, -20.9, 7.7, 2], [7.95, 1.7, -20.7, 7.9, 5]] as const) {
    drvo(g, mj(x, y, z, v), {
      sjeme: s, sara: 0.62, boje: ['#ffffff', '#6f4a30'], deblo: '#5f4632', debljina: 0.05,
      krosnje: [[0, 0.82, -0.04, 0.22], [-0.2, 0.7, 0, 0.18], [0.19, 0.71, 0.02, 0.17], [0.02, 0.6, 0.1, 0.13], [-0.11, 0.88, 0.05, 0.15], [0.13, 0.9, 0.05, 0.15], [s < 4 ? 0.3 : -0.3, 0.86, 0, 0.14], [s < 4 ? 0.24 : -0.24, 0.6, 0.05, 0.1]],
    });
    yield;
  }
  // Patke.
  for (let i = 0; i < 4; i++) {
    const M = mj(0.4 + i * 0.42 + (i > 2 ? 2.6 : 0), 4.02 + 0.08 * (i % 2), -26.2, 0.32, 0.3);
    g.mice(NA_VALU, 0, 0, 0, i * 0.23, () => {
      g.obrtno(0, 0, 0, [[0.16, -0.04, '#6a5a48'], [0.2, 0.08, '#8f7f68'], [0, 0.2, '#c4b8a0']], 7, M.clone().multiply(mat(0, 0, 0, 1)), true);
      g.obrtno(0.17, 0.14, 0, [[0.05, 0, '#f0ead8'], [0.075, 0.1, i % 2 ? '#2f6a4a' : '#8a7458'], [0, 0.19, i % 2 ? '#3f8a5e' : '#a08a6a']], 7, M, true);
      g.kutija(0.27, 0.22, 0, 0.09, 0.03, 0.05, '#e0a030', M);
    }, M);
  }
}

/** Dajak: čovjek zabode motku, potisne tijelom i čamac se zaleti, pa ga rijeka uspori. */
function* zivo(nap: Napolju): Posao<Zivo[]> {
  const mreza = (f: (g: Gradja) => void) => {
    const g = new Gradja();
    f(g);
    const m = new THREE.Mesh(g.zavrsi(true), nap.materijal);
    m.raycast = () => {};
    return m;
  };
  const E = new THREE.Matrix4(), Z = -28.6, V = 2.6 * mjera(Z);
  const grupa = new THREE.Group();
  const camac = mreza((g) => {
    dajakCamac(g, E, '#efe8d6', '#b3261e');
    // Brazda na vodi.
    g.lice([[-0.42, 0.004, 0.05], [-1.15, 0.004, 0.16], [-1.15, 0.004, -0.16], [-0.42, 0.004, -0.05]], ['#cfe6dc', '#3f9482', '#3f9482', '#cfe6dc']);
  });
  yield;
  const covjek = mreza((g) => dajakas(g, E, false));
  const motka = mreza((g) => g.obrtno(0, -1.35, 0, [[0.017, 0, '#8a6a3a'], [0.017, 1.1, '#c79a5a'], [0.017, 2.5, '#d9b074']], 6, undefined, true));
  covjek.scale.setScalar(0.5);
  motka.scale.setScalar(0.5);
  covjek.position.set(-0.3, 0.035, 0);
  camac.add(covjek, motka);
  grupa.add(camac);
  camac.scale.setScalar(V);
  let x = 0.6, f = 0;
  const glatko = (a: number, b: number, t: number) => {
    const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };
  return [{
    grupa,
    zivi(dt, t) {
      f = (f + dt / 2.9) % 1;
      // 0–0,3 digne i zabode motku; 0,3–0,7 gura; dalje je izvlači.
      const zabij = glatko(0.02, 0.28, f) * (1 - glatko(0.74, 0.98, f)), gura = glatko(0.28, 0.72, f) * (1 - glatko(0.74, 1, f));
      x += dt * (0.34 + 0.95 * glatko(0.3, 0.5, f) * (1 - glatko(0.62, 1, f)));
      if (x > 10.5) x = -5.5;
      camac.position.set(X(x, Z), Y(4.72, Z) + 0.03 * Math.sin(t * 1.7), Z);
      camac.rotation.z = 0.02 * Math.sin(t * 1.3) + 0.035 * gura;
      covjek.rotation.z = 0.2 * zabij - 0.42 * gura;
      covjek.position.x = -0.26 - 0.1 * gura;
      motka.position.set(-0.13 - 0.16 * gura, 0.42 - 0.16 * zabij - 0.05 * gura, 0.075);
      motka.rotation.z = -0.12 - 0.62 * gura;
    },
  }];
}

export const LJUDI_BANJA_LUKA: readonly OpisPjesaka[] = [
  { kaput: '#b8863a', rub: '#8a2f24', hlace: '#3a3040', cizme: '#5a3222', dno: 2.9, nosi: 'kesteni', brzina: 1.25, noge: 'cizme', glava: 'marama', kosa: '#4a2a18' },
  { kaput: '#4a5a4a', rub: '#b8863a', hlace: '#3a3f46', cizme: '#4a3020', dno: 3.6, nosi: 'torba', brzina: 1.5, noge: 'cipele', glava: 'sesir', kosa: '#8f8a84' },
  { kaput: '#8a2f3a', rub: '#e9dcc0', hlace: '#3f5272', cizme: '#efe8dc', dno: 4.9, nosi: 'ruksak', brzina: 1.75, noge: 'cipele', glava: 'kosa', kosa: '#9a5a2c' },
];

/** Slika terena; dijeli je i dolazak. */
export const TEREN_BANJA_LUKA: OpisSlike = ['mjesto-jesen', 1024, 512, krosnje({
  tlo: '#a89a4e', mrlje: ['#b8a254', '#8f8a42', '#c4a04a'], krosnje: [['#a8641e', '#e0a03a'], ['#b8801f', '#f0c04e'], ['#8f4a1c', '#cf7a30'], ['#7a7a2c', '#b5a840'], ['#a03f1c', '#d86a34'], ['#5f6f2e', '#93983e']], vel: 23, gusto: 0.78, smreka: 0.05,
})];

export function* pogledBanjaLuka(alat: Alat): Posao<MjestoScena> {
  const slika = yield* naslikaj(alat, ...TEREN_BANJA_LUKA);
  return yield* slozi(alat, {
    id: 'banja-luka', slika, g: new Gradja(), gradi, paleta: ZLATNO, prolaznici: LJUDI_BANJA_LUKA, oblacno: 0.3, zivo,
    lisce: { kom: 70, boja: '#d98f28', vel: 0.85 },
    svjetla: [[3.55, 5.9, -32, 1.6], [0.85, 6.0, -36, 1.4], [6.0, 6.1, -36.5, 1.6]],
    kotlina: [5.9, 3.6],
    vrijeme(v, t) {
      v.vjetar = 0.26 + 0.12 * Math.sin(t * 0.19) + 0.1 * Math.sin(t * 0.53);
      // Tanka izmaglica nad rijekom, koja dođe i prođe.
      v.magla = 0.04 + 0.04 * Math.sin(t * 0.05);
    },
  });
}
