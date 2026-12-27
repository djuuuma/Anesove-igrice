import * as THREE from 'three';
import type { Posao } from '../likovi/posao';
import { ZIMA } from './doba';
import { kuca, smreka, type Gradja } from './gradja';
import { ZIMSKI } from './prolaznici';
import { suma } from './slike';
import { cetvorougao, hodnik, klupa, lampa, LIST, mrlja, obrni, prozor, SAT, SJENA, SNIJEG, STUB, tablaMjesta, tablaUprave, type OpisDolaska } from './uprava';
import { vozniAutobus } from './vozila';

/**
 * Općina Vareš, zimsko jutro. Zgrada prati stvarnu fasadu u Zvijezdi 34: istaknuti srednji dio na tri
 * sprata s pet osa prozora, svijetli okvir i tamnije polje na spratovima, okrugla ploča pri vrhu,
 * ravna nadstrešnica preko ulaza, niža krila s crvenim krovovima i šumovito brdo iza.
 */
const ZID = '#d3d2cc';
const POD_SNIJEGOM = { snijeg: true };
const BIJELA = new THREE.Color('#fbfdfe');
const stegniVis = (x: number) => Math.min(1, Math.max(0, x));

function* zgrada(g: Gradja): Posao<void> {
  const zid = ZID, polje = '#878c93', trim = '#dfddd5';
  // Srednji dio.
  g.kutija(0, 0, -5, 15.2, 0.85, 10.2, '#8d8982', undefined, { bez: 'dz' });
  for (let i = 0; i < 12; i++) g.kutija(-7.0 + i * 1.27, 0.02 + (i % 2) * 0.4, 0.11, 1.2, 0.36, 0.03, i % 3 ? '#99958d' : '#827e77', undefined, { bez: 'zd' });
  g.lice([[-7.5, 0.85, 0], [-1.35, 0.85, 0], [-1.35, 11.9, 0], [-7.5, 11.9, 0]], zid);
  g.lice([[1.35, 0.85, 0], [7.5, 0.85, 0], [7.5, 11.9, 0], [1.35, 11.9, 0]], zid);
  g.lice(cetvorougao(-1.35, 3.35, 1.35, 11.9, 0), zid);
  g.kutija(0, 0.85, -5, 15, 11.05, 10, zid, undefined, { bez: 'nzdg' });
  g.kutija(0, 11.9, -5, 15.3, 0.16, 10.3, trim, undefined, { bez: 'z' });
  g.kutija(0, 12.06, -5, 15.2, 0.26, 10.2, '#dfe8f0', undefined, { vrh: SNIJEG, bez: 'zd' });
  // Tamnije polje na spratovima sa svijetlim okvirom.
  g.kutija(0, 4.35, 0.0, 13.2, 6.0, 0.05, polje, undefined, { bez: 'zd' });
  for (const y of [4.25, 10.3]) g.kutija(0, y, 0.03, 13.5, 0.14, 0.12, trim, undefined, { bez: 'zd', vrh: SNIJEG });
  for (const x of [-6.68, 6.68]) g.kutija(x, 4.3, 0.03, 0.14, 6.1, 0.12, trim, undefined, { bez: 'zd' });
  g.kutija(0, 7.2, 0.02, 13.2, 0.08, 0.06, '#7c8188', undefined, { bez: 'zd' });
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 2.5;
    prozor(g, x, 5.85, 0.05, 1.5, 1.85, [0.9, 0, 0.95, 0.8, 0][i]!, POD_SNIJEGOM);
    prozor(g, x, 8.85, 0.05, 1.5, 1.85, [0, 0.85, 0, 0, 0.9][i]!, POD_SNIJEGOM);
    if (i !== 2) prozor(g, x + (i === 1 ? -0.75 : i === 3 ? 0.75 : 0), 2.45, 0, 1.4, 1.55, [0.9, 0.75, 0, 0.9, 0.7][i]!, POD_SNIJEGOM);
  }
  yield;
  // Okrugla ploča pri vrhu.
  g.slika(cetvorougao(-0.6, 10.52, 0.6, 11.72, 0.08), SAT);

  // Ulaz: udubljenje, topao hodnik, natpis za podrum i stepenice dolje.
  g.kutija(0, 0.85, 0.02, 3.1, 0.06, 0.2, '#6d6a65', undefined, { bez: 'zd' });
  for (const s of [-1, 1]) g.kutija(s * 1.42, 0.85, 0.0, 0.16, 2.55, 0.16, '#e9ebe8', undefined, { bez: 'zd' });
  g.kutija(0, 3.3, 0.0, 3.0, 0.16, 0.18, '#e9ebe8', undefined, { bez: 'z' });
  hodnik(g);

  // Nadstrešnica na stubovima, sa snijegom i ledenicama.
  g.kutija(0, 3.75, 1.75, 8.2, 0.34, 3.5, '#d9d8d2', undefined, { bez: 'zg' });
  g.kutija(0, 3.86, 1.78, 8.26, 0.1, 3.54, '#7a1f1c', undefined, { bez: 'zgd' });
  for (let i = 0; i < 12; i++) {
    const x0 = -4.15 + i * 0.692, y = (t: number) => 0.24 + 0.07 * Math.sin(t * 2.1) + 0.04 * Math.sin(t * 5.3);
    const a = y(x0), b = y(x0 + 0.692);
    g.lice([[x0, 4.07, 3.56], [x0 + 0.692, 4.07, 3.56], [x0 + 0.692, 4.09 + b, 3.42], [x0, 4.09 + a, 3.42]], [SJENA, SJENA, SNIJEG, SNIJEG]);
    g.lice([[x0, 4.09 + a, 3.42], [x0 + 0.692, 4.09 + b, 3.42], [x0 + 0.692, 4.2 + b, 0.05], [x0, 4.2 + a, 0.05]], SNIJEG);
    for (let k = 0; k < 2; k++) g.obrtno(x0 + 0.1 + k * 0.36, 3.77, 3.47, [[0, -0.16 - 0.3 * Math.abs(Math.sin(i * 3.7 + k * 2)), '#f2f9fd'], [0.035, 0, '#c9dceb']], 5);
  }
  g.sjaj = 1;
  for (const x of [-2.4, 0, 2.4]) g.kutija(x, 3.7, 1.8, 0.5, 0.06, 0.5, '#fff0cc', undefined, { bez: 'g' });
  g.sjaj = 0;
  for (const x of [-3.8, 3.8]) {
    g.obrtno(x, 0, 3.15, [[0.13, 0, '#a9aca9'], [0.13, 3.76, '#c4c6c2']], 10, undefined, true);
    g.obrtno(x, 0, 3.15, [[0.36, 0, SJENA], [0.24, 0.16, SNIJEG], [0.1, 0.24, SNIJEG]], 10, undefined, true);
  }
  yield;
  // Podest, stepenice i ograda.
  g.kutija(0, 0, 1.3, 6.4, 0.85, 2.6, '#a19d95', undefined, { bez: 'dz', vrh: '#b9b5ac' });
  for (let i = 0; i < 4; i++) {
    g.kutija(0, 0, 2.6 + 0.17 + i * 0.34, 5.2, 0.68 - i * 0.17, 0.34, i % 2 ? '#a8a49b' : '#9b978f', undefined, { bez: 'dz', vrh: '#c5c2ba' });
    for (const s of [-1, 1]) g.kutija(s * 2.25, 0.68 - i * 0.17, 2.6 + 0.17 + i * 0.34, 0.7, 0.07, 0.33, SNIJEG, undefined, { bez: 'dz' });
  }
  for (const s of [-1, 1]) {
    g.kutija(s * 2.85, 0.85, 1.4, 0.5, 0.1, 2.3, SNIJEG, undefined, { bez: 'dz' });
    for (let i = 0; i < 5; i++) g.kutija(s * 2.68, 0.85 - Math.max(0, i - 2) * 0.36, 0.5 + i * 0.86, 0.05, 0.95, 0.05, '#3b4046', undefined, { bez: 'dg' });
    g.kutija(s * 2.68, 1.78, 1.36, 0.07, 0.07, 1.85, '#3b4046');
    const m = new THREE.Matrix4().makeRotationX(0.42).setPosition(s * 2.68, 1.4, 3.13);
    g.kutija(0, 0, 0, 0.07, 0.07, 1.95, '#3b4046', m);
  }
  // Rampa.
  g.lice(obrni([[3.2, 0.85, 2.5], [3.2, 0.85, 1.0], [8.6, 0.05, 1.0], [8.6, 0.05, 2.5]]), '#c9d3dc');
  g.lice([[3.2, 0, 2.5], [8.6, 0, 2.5], [8.6, 0.05, 2.5], [3.2, 0.85, 2.5]], '#8f8b83');
  // Tabla, papir na zidu i stub ispred zgrade.
  tablaUprave(g, 1.98, 2.32, 0);
  g.kutija(-1.95, 1.9, 0.02, 0.6, 0.8, 0.03, '#59606a', undefined, { bez: 'z' });
  g.slika(cetvorougao(-2.22, 1.93, -1.68, 2.67, 0.045), LIST);
  g.kutija(-5.0, 0, 5.2, 1.3, 0.35, 0.7, '#8d8982', undefined, { vrh: SNIJEG });
  g.kutija(-5.0, 0.3, 5.2, 1.08, 2.75, 0.26, '#27406a');
  g.slika(cetvorougao(-5.52, 0.42, -4.48, 3.02, 5.34), STUB);
  g.kutija(-5.0, 3.05, 5.2, 1.16, 0.16, 0.36, SNIJEG);

  yield;
  // Niža krila s crvenim krovovima.
  for (const s of [-1, 1]) {
    const m = new THREE.Matrix4().makeTranslation(s * 10.6, 0, -6.2);
    kuca(g, { w: 6.4, h: 7.2, d: 8, zid: '#c4c2ba', krov: '#8e2f27', k: 2.5, cetiri: true, snijeg: 0.7, blizu: true, zabat: true, dimnjak: s * 0.18 }, m);
    prozor(g, s * 10.4, 2.6, -2.2, 1.5, 1.6, s > 0 ? 0.8 : 0, POD_SNIJEGOM);
    prozor(g, s * 10.4, 5.6, -2.2, 1.5, 1.7, s > 0 ? 0 : 0.9, POD_SNIJEGOM);
  }
  // Zgrada do Općine, od smeđe cigle.
  const c = new THREE.Matrix4().makeTranslation(-21, 0, -5);
  kuca(g, { w: 11, h: 9.6, d: 9, zid: '#8a5b45', krov: '#6d3a30', k: 2.2, snijeg: 0.85, prozori: [4, 3], dimnjak: 0.2 }, c);
  kuca(g, { w: 9, h: 6.4, d: 8, zid: '#d9c7a2', krov: '#8a3a2c', k: 3, snijeg: 0.75, prozori: [3, 2], dimnjak: -0.24, zabat: true }, new THREE.Matrix4().makeTranslation(21, 0, -7));
}

function* trg(g: Gradja): Posao<void> {
  g.polje(26, 20, (u, v, q) => {
    const x = -34 + 68 * u, z = -14 + 52 * v;
    const put = Math.abs(x) < 3.4 && z > 0;
    q.set(x, (z > 8.6 && z < 14.4) || put ? -0.04 : 0.02 + 0.08 * Math.sin(x * 0.7 + z * 0.4) + 0.05 * Math.sin(x * 1.9), z);
  }, (u, v, p, c) => c.set('#e9f0f6').lerp(new THREE.Color('#c3d1e0'), 0.35 + 0.25 * Math.sin(u * 31 + v * 17 + p.x)));
  yield;
  // Cesta s tragovima guma i očišćena staza do ulaza.
  g.lice([[-40, 0.03, 14], [40, 0.03, 14], [40, 0.03, 9], [-40, 0.03, 9]], '#9fabb8');
  for (const [z, w] of [[13.1, 0.34], [11.75, 0.3], [10.6, 0.34], [9.7, 0.26]] as const) g.lice([[-40, 0.045, z], [40, 0.045, z], [40, 0.045, z - w], [-40, 0.045, z - w]], '#6f7b88');
  g.lice([[-2.4, 0.05, 9], [2.4, 0.05, 9], [2.4, 0.05, 3.8], [-2.4, 0.05, 3.8]], '#a9b1b8');
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if ((i * 7 + j * 5) % 4) g.lice([[-2.3 + i * 0.77, 0.06, 8.9 - j * 0.85], [-1.6 + i * 0.77, 0.06, 8.9 - j * 0.85], [-1.6 + i * 0.77, 0.06, 8.12 - j * 0.85], [-2.3 + i * 0.77, 0.06, 8.12 - j * 0.85]], (i + j) % 2 ? '#959da5' : '#8b939b');
  // Nasip snijega uz stazu i cestu.
  const nasip = (x0: number, z0: number, x1: number, z1: number, v: number) => {
    const d = Math.hypot(x1 - x0, z1 - z0), n = Math.max(5, Math.round(d / 0.75));
    // Poprečno na pravac, tako da je mreža okrenuta prema gore.
    const px = (z1 - z0) / d, pz = -(x1 - x0) / d;
    g.polje(n, 6, (u, w, q) => {
      const t = u * d, k = 1 - w * 2;
      const vis = v * (0.95 + 0.35 * Math.sin(t * 1.1 + x0) + 0.18 * Math.sin(t * 2.9 + z0)) * Math.min(1, Math.min(u, 1 - u) * n * 0.7 + 0.1);
      const sir = v * (1.9 + 0.35 * Math.sin(t * 1.7 + 2));
      q.set(x0 + (x1 - x0) * u - px * k * sir, 0.02 + vis * Math.pow(Math.cos((k * Math.PI) / 2), 1.4) * (1 + 0.12 * Math.sin(t * 5 + w * 9)), z0 + (z1 - z0) * u - pz * k * sir);
    }, (_u, w, p, c) => c.set('#c9d7e5').lerp(BIJELA, stegniVis(p.y / v) * (0.8 + 0.2 * Math.sin(w * 20 + p.x * 3))));
  };
  nasip(-2.9, 8.6, -2.9, 4.4, 0.42);
  nasip(2.9, 8.6, 2.9, 4.4, 0.42);
  nasip(-30, 8.7, -3.2, 8.7, 0.46);
  nasip(3.2, 8.7, 30, 8.7, 0.46);
  nasip(-30, 14.6, 30, 14.6, 0.4);
  yield;
  lampa(g, -7.6, 7.2, true);
  lampa(g, 7.2, 7.2, true);
  klupa(g, 5.2, 6.3, -0.2, true);
  klupa(g, -8.8, 5.4, 0.25, true);
  // Park.
  for (const [x, z, v] of [[-11.5, 4.2, 8.6], [-14.5, 6.4, 6.2], [11.8, 3.6, 9.2], [14.8, 6.0, 6.8], [9.6, 6.6, 3.0], [-17.5, 3.6, 9.4], [18, 4, 8.2], [-10.2, 7.2, 2.2]] as const) {
    mrlja(g, x, z, v * 0.26, v * 0.16, '#a9bbd0', 0.09);
    smreka(g, x, 0, z, v, 0.24, x * 2.7, v > 4 ? 6 : 4, 10, 0.8);
  }
  yield;
  mrlja(g, 0, 1.6, 8.6, 1.6, '#b3c2d3', 0.1);
  // Tabla mjesta uz cestu, stajalište i stopala u snijegu.
  tablaMjesta(g, -4.3, 25, true);
  g.obrtno(3.5, 0, 15.5, [[0.05, 0, '#8b9298'], [0.05, 2.7, '#8b9298']], 6, undefined, true);
  g.kutija(3.5, 2.05, 15.6, 0.62, 0.62, 0.05, '#2b4f8f');
  g.kutija(3.5, 2.16, 15.64, 0.4, 0.3, 0.02, '#f3f1ea');
  g.kutija(3.5, 2.67, 15.6, 0.66, 0.1, 0.14, SNIJEG);
  for (let i = 0; i < 16; i++) mrlja(g, 0.3 + (i % 2) * 0.34 + i * 0.07, 25.4 - i * 0.66, 0.11, 0.2, '#a9bbd0', 0.16 + 0.02 * Math.sin(i));
  smreka(g, 5.4, 0, 22.5, 6.4, 0.25, 2.2, 6, 11, 0.8);
  smreka(g, -10.4, 0, 21.5, 7.2, 0.25, 4.2, 6, 11, 0.8);
  mrlja(g, 5.4, 22.7, 1.9, 1.1, '#a9bbd0', 0.16);
  mrlja(g, -10.4, 21.7, 1.9, 1.1, '#a9bbd0', 0.16);
}

/** Brdo iza zgrade, obraslo smrekama. */
function* brdo(g: Gradja): Posao<void> {
  const pad = (x0: number, x1: number, z: number, vrh: (x: number) => number, magla: number, gust: number, s: number) => {
    g.magla = magla;
    g.polje(30, 6, (u, v, q) => {
      const x = x0 + (x1 - x0) * u;
      q.set(x, vrh(x) * (1 - v), z + v * 16 + 2 * Math.sin(x * 0.12 + s) * v);
    }, (_u, v, _p, c) => c.set('#ffffff').multiplyScalar(1 - v * 0.15), (u, v) => [(x0 + (x1 - x0) * u) * gust + s, 1 - v * 0.9]);
    for (let i = 0; i < 40; i++) {
      const x = x0 + ((i + 0.5 + 0.4 * Math.sin(i * 9.1)) / 40) * (x1 - x0);
      smreka(g, x, vrh(x) - 0.6, z + 0.4, 3.2 + 1.8 * Math.abs(Math.sin(i * 5.3)), 0.26, i, 3, 5, 0.6);
    }
    g.magla = 0;
  };
  pad(-90, 90, -78, (x) => 40 + 9 * Math.sin(x * 0.045 + 2) + 3 * Math.sin(x * 0.13), 0.55, 0.016, 0.2);
  yield;
  pad(-64, 64, -44, (x) => 21 + 7 * Math.sin(x * 0.06 + 0.7) + 2 * Math.sin(x * 0.19), 0.28, 0.02, 0.5);
}

export const UPRAVA_VARES: OpisDolaska = {
  paleta: ZIMA,
  sat: 7.02,
  smjer: [-0.55, 0.42, 0.72],
  // Plavo jutro: hladno nebo, trag rumenila s istoka i topli prozori.
  boji(u) {
    u.uSunce.value.set('#ffc9a4').multiplyScalar(0.46);
    u.uNebo.value.set('#9db4e0').multiplyScalar(0.74);
    u.uTlo.value.set('#7e90ba').multiplyScalar(0.6);
    u.uMagla.value.set('#8f9fc4');
  },
  prozori: 0.95,
  zvijezde: 0.35,
  slika: ['mjesto-suma', 1024, 512, suma],
  natpisi: {
    tabla: { redovi: ['BOSNA I HERCEGOVINA', 'FEDERACIJA BOSNE I HERCEGOVINE', 'ZENIČKO-DOBOJSKI KANTON'], veliki: [['OPĆINA', 44], ['VAREŠ', 50]] },
    stub: ['OPĆINA', 'VAREŠ'],
    pravac: 'VAREŠ  6:15',
    bok: 'zimski red vožnje',
    mjesto: ['Vareš'],
    // Autobus od 6:15 je opet zakasnio.
    sat: [6, 52],
    zid: ZID,
  },
  pod: 0.85,
  vrata: { boja: '#eef0ee', papir: true },
  pozadina: brdo,
  *zgrada(g) {
    yield* zgrada(g);
    yield;
    yield* trg(g);
  },
  vozilo: vozniAutobus(-7.4, 11.2, { gore: '#e9e2cf', dolje: '#8a2a2a', pruga: '#f3ead0', krilo: '#7a2424', snijeg: true, bok: true }),
  // Zastave na nosačima iznad nadstrešnice.
  zastave: [[-0.9, 4.2, 0.5, -1, 0.42, 2.9], [0.9, 4.2, 0.5, 1, 0.42, 2.9]],
  ljudi: [{ opis: ZIMSKI[1]!, x: 3.9, z: 6.6, vx: 0, vz: 0, okret: 2.5, kopa: true }, { opis: ZIMSKI[0]!, x: -6.4, z: 7.2, vx: 0.85, vz: -0.1 }],
  odsjaj: [[-7.6, 4, 7.3, 5], [7.2, 4, 7.3, 5], [0, 2.4, 0.8, 6.5], [-5, 5.85, 0.3, 3], [0, 5.85, 0.3, 3], [2.5, 5.85, 0.3, 3], [-2.5, 8.85, 0.3, 3], [5, 8.85, 0.3, 3]],
  dim: [[-10, 10.3, -7, 1.5], [-19, 12, -6, 1.6], [19, 10, -8, 1.5]],
  snijeg: true,
  put: [[-4.6, 2.7, 34], [-3.2, 2.6, 30.5], [1.5, 2.4, 21], [1.0, 2.2, 11.5], [0.1, 2.35, 5], [0, 2.45, 1.2]],
  cilj: [[-3.4, 5.3, 0], [-2.4, 5.2, 0], [0.2, 4.3, 0], [0, 3.0, 0], [0, 2.3, -2], [0, 2.2, -5]],
};
