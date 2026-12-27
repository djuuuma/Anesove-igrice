import type { Posao } from '../likovi/posao';
import { cempres, otvorUZidu, padina, ulica, vijenac, zbun } from './fasada';
import { kuca, type Gradja } from './gradja';
import { mat, palma, suncobran } from './predmeti';
import { cetvorougao, hodnik, SVOJ, tablaMjesta, tekst, zidSUlazom, type OpisDolaska } from './uprava';
import { vozniAutobus } from './vozila';
import { LJETO, LJUDI_NEUM, TEREN_NEUM } from './neum';

/**
 * Općina Neum (Kralja Tomislava 1), nova zgrada otvorena 20. 11. 2024., prema fotografijama s otvaranja
 * (neum.online, neum.ba): bijela, na dva sprata s povučenim trećim, sive trake, ulaz između dva stuba
 * obložena kamenom, tamna tabla „OPĆINA NEUM“ na nadstrešnici, balkon s bež letvama i crno-bijeli pločnik.
 */
const POD = 0.16;
const BIJELO = '#f2f3f1', SIVO = '#9fa8ae', KAMEN = '#e6dac6', TAMNO = '#33383d';
const L = -7.4, D = 12.4;

function* zgrada(g: Gradja): Posao<void> {
  const sr = (L + D) / 2, w = D - L;
  g.kutija(sr, 0, -6, w, 7.6, 12, BIJELO, undefined, { bez: 'dzn', vrh: '#c9cdd0' });
  zidSUlazom(g, L, D, 0, 7.6, 0, BIJELO, POD);
  g.kutija(sr, 0, 0.01, w, 0.5, 0.06, SIVO, undefined, { bez: 'zdlr' });
  // Kamene ploče oko ulaza.
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) {
    const x0 = s > 0 ? 1.4 + j * 0.92 : -1.4 - (j + 1) * 0.92, y0 = 0.02 + i * 0.7;
    g.lice(cetvorougao(x0 + 0.012, y0 + 0.012, x0 + 0.908, y0 + 0.688, 0.03), (i * 3 + j * 5 + (s > 0 ? 1 : 0)) % 4 ? KAMEN : '#d9cbb3');
  }
  g.kutija(0, POD + 2.5, 0.02, 2.9, 0.85, 0.04, KAMEN, undefined, { bez: 'zdlr' });
  // Sive trake: vijenac, pojas između spratova i lisene.
  vijenac(g, L, D, 7.4, 0, [[0.2, 0.1, SIVO], [0.24, 0.2, '#c3c9cd']]);
  for (const x of [L + 0.35, -5.4, 5.4, 9.1, D - 0.35]) g.kutija(x, 0.5, 0.02, 0.5, 6.9, 0.07, '#ccd2d5', undefined, { bez: 'zdg' });
  g.kutija((L - 5.4) / 2, 3.5, 0.02, -5.4 - L, 0.42, 0.08, SIVO, undefined, { bez: 'z' });
  g.kutija((5.4 + D) / 2, 3.5, 0.02, D - 5.4, 0.42, 0.08, SIVO, undefined, { bez: 'z' });
  yield;
  const okvir = { okvir: '#a9b4bb', rub: 0.2, sprosci: '#8a979f', klupica: '#c3c9cd', staklo: ['#4d7a94', '#a8d2e4'] as const };
  for (const x of [-6.2, 7.2, 10.7]) {
    otvorUZidu(g, x, 1.35, x < 0 ? 0.9 : 1.5, 1.5, 0, { ...okvir, sjaj: 0.2 });
    otvorUZidu(g, x, 4.7, x < 0 ? 0.9 : 1.5, 1.6, 0, { ...okvir, sjaj: x === 7.2 ? 0.6 : 0.15 });
  }
  for (const s of [-1, 1]) otvorUZidu(g, s * 3.5, 1.2, 1.2, 1.7, 0.02, { ...okvir, sjaj: 0.4 });
  for (const x of [-3.4, 0, 3.4]) otvorUZidu(g, x, 4.0, 2.5, 2.5, 0, { ...okvir, sjaj: x ? 0.2 : 0.55 });
  // Povučeni treći sprat.
  g.kutija(1.9, 7.8, -5.5, 12, 2.9, 7, '#eceeec', undefined, { bez: 'dz', vrh: '#c9cdd0' });
  vijenac(g, -4.1, 7.9, 10.6, -2, [[0.22, 0.22, SIVO]]);
  for (let i = 0; i < 4; i++) otvorUZidu(g, -2.4 + i * 2.9, 8.5, 1.9, 1.6, -2, { ...okvir, klupica: undefined, sjaj: 0.2 });
  yield;

  hodnik(g, POD);
  // Dva kamena stuba, ploča nadstrešnice i tabla s natpisom.
  for (const s of [-1, 1]) {
    g.kutija(s * 2.25, 0, 2.5, 1.05, 3.6, 1.05, KAMEN, undefined, { bez: 'dgz' });
    for (let i = 1; i < 6; i++) g.kutija(s * 2.25, i * 0.6, 2.5, 1.07, 0.03, 1.07, '#c7b89e', undefined, { bez: 'dgz' });
    // Niska bijela lampa na stubu.
    g.sjaj = 0.6;
    g.kutija(s * 2.25, 2.5, 3.06, 0.16, 0.34, 0.08, '#f3f4f2', undefined, { bez: 'z' });
    g.sjaj = 0;
  }
  g.kutija(0, 3.6, 1.6, 10.6, 0.5, 3.4, '#4a4f54', undefined, { bez: 'z', vrh: '#8d9397' });
  g.kutija(0, 3.58, 3.33, 4.5, 0.62, 0.1, TAMNO, undefined, { bez: 'z' });
  g.slika(cetvorougao(-2.2, 3.6, 2.2, 4.18, 3.39), SVOJ);
  // Ograda balkona: okomite bež letve i sivi rukohvat.
  for (let i = 0; i < 34; i++) g.kutija(-5.12 + i * 0.31, 4.1, 3.16, 0.17, 0.92, 0.08, i % 2 ? '#e0d2ba' : '#ecdfc9', undefined, { bez: 'dgz' });
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) g.kutija(s * 5.2, 4.1, 0.3 + i * 0.32, 0.08, 0.92, 0.17, '#e0d2ba', undefined, { bez: 'dg' });
  g.kutija(0, 5.02, 3.16, 10.6, 0.12, 0.26, '#8f989e', undefined, { bez: 'd' });
  for (const s of [-1, 1]) g.kutija(s * 5.2, 5.02, 1.6, 0.26, 0.12, 3.2, '#8f989e', undefined, { bez: 'd' });
  g.kutija(0, 0, 1.6, 3.3, POD, 3.2, '#cfd2d0', undefined, { bez: 'dz' });
}

function* okolina(g: Gradja): Posao<void> {
  ulica(g, { plocnik: '#dcd8cc', cesta: '#7d8186', preko: '#cbbf98', mrlje: '#b6ad82', crta: true });
  // Pločnik od crnih i bijelih trouglova.
  const x0 = -6.4, d = 0.72;
  g.lice([[x0, 0.02, 8.5], [-x0, 0.02, 8.5], [-x0, 0.02, 3], [x0, 0.02, 3]], '#eceae2');
  for (let j = 0; j < 7; j++) for (let i = 0; i < 17; i++) {
    const x = x0 + 0.25 + i * d, z = 8.4 - j * d;
    g.lice([[x, 0.03, z], [x + d, 0.03, z], [x + d / 2, 0.03, z - d]], (i * 3 + j) % 5 ? '#4b4f53' : '#6d7175');
  }
  yield;
  // Oleandri, palme i suncobran uz pločnik.
  for (const [x, z, r] of [[-6.9, 6.8, 0.8], [-8.6, 3.4, 0.75], [7.2, 6.6, 0.95], [9.4, 7, 0.8], [8.6, 2.2, 0.8]] as const) {
    zbun(g, x, z, r, ['#3f6a34', '#5a8a42', '#7ba655'], 4);
    for (let k = 0; k < 9; k++) g.obrtno(x + Math.sin(k * 2.4) * r * 0.85, r * (0.75 + 0.45 * Math.abs(Math.sin(k * 1.7))), z + 0.25 * r + Math.cos(k * 2.4) * r * 0.6, [[0, 0, '#d8487a'], [0.1, 0.07, '#ef7ba0'], [0, 0.15, '#f7a6bf']], 5, undefined, true);
  }
  palma(g, mat(-11.6, 0, 5.4, 6.8, 0.4), 1, 0.1);
  palma(g, mat(9.6, 0, 5.4, 7.4, 2.4), 3, 0.08);
  palma(g, mat(-10.6, 0, 20, 7.2, 1.1), 5, 0.12);
  yield;
  suncobran(g, mat(6.4, 0, 21.4, 2.5), ['#2f7fb8', '#fbf8ee'], 0.52);
  tablaMjesta(g, -4.3, 25);
  // Smilje i sivi kamen u prvom planu.
  for (let i = 0; i < 22; i++) {
    const x = -13 + ((i * 7.7) % 27), z = 17.5 + ((i * 3.1) % 9);
    if (i % 3) zbun(g, x, z, 0.2 + 0.07 * Math.sin(i * 5), ['#6f7d46', '#8f9a5a', '#c2bd66'], 3);
    else g.obrtno(x, 0, z, [[0.4, 0, '#b3ac98'], [0.34, 0.2, '#d8d2c0'], [0, 0.3, '#ece8da']], 5, undefined, false, i);
  }
  // Suhozid uz cestu.
  for (const [a, b] of [[-13, -1.4], [4.4, 14]] as const) for (let j = 0; j < 3; j++) for (let x = a + (j % 2) * 0.3, i = 0; x < b; i++) {
    const w = 0.5 + 0.3 * Math.abs(Math.sin(i * 3.7 + j));
    g.kutija(x + w / 2, j * 0.21, 16.2, w - 0.04, 0.2, 0.45 - j * 0.05, ['#d8d2c0', '#c4bda8', '#e6e1d2', '#b3ac98'][(i * 5 + j * 3) % 4]!, undefined, { bez: j < 2 ? 'dzg' : 'dz' });
    x += w;
  }
  // More iza zgrade: vidi se lijevo od nje, s brodom.
  g.magla = 0.14;
  g.sjaj = -0.95;
  g.polje(10, 5, (u, v, q) => q.set(-170 + 230 * u, -1.4, -188 + 170 * v), (_u, v, _p, c) => c.set('#1f86b8').lerp(c.clone().set('#49bcc8'), v * v));
  g.sjaj = 0;
  const M = mat(-30, -1.4, -78, 1, 0.2);
  g.lice([[-3.4, 0, 0.9], [2.8, 0, 0.9], [4.2, 1.2, 0.9], [-3.6, 1.0, 0.9]], '#fbfbf8', M);
  g.kutija(-0.6, 1.0, 0, 3.6, 1.1, 1.4, '#ffffff', M, { bez: 'dz' });
  g.lice([[-2.1, 1.35, 0.72], [0.9, 1.35, 0.72], [0.9, 1.85, 0.72], [-2.1, 1.85, 0.72]], '#2f5f80', M);
  g.magla = 0;
  // Kuće niz padinu prema moru.
  for (const [x, y, z, ry, i] of [[-24, -5, -20, 0.3, 0], [20, 12, -58, -0.25, 1], [6, 13.5, -62, 0.2, 2], [33, 17, -60, 0.1, 3], [14, 20.5, -65, 0.15, 3]] as const)
    kuca(g, { w: 8, h: 5.4, d: 7, zid: ['#f4f0e4', '#efe6d2', '#f7f4ec', '#f1e4cc'][i]!, krov: ['#b5523a', '#c0603f', '#a8482f', '#b5523a'][i]!, k: 1.8, snijeg: 0, prozori: [3, 2], cetiri: i % 2 === 0 }, mat(x, y, z, 1, ry));
}

function* pozadina(g: Gradja): Posao<void> {
  // Klek i Pelješac preko zaliva, pa padina s borovima iza zgrade.
  padina(g, { x: [-190, 130], z: -206, vrh: (x) => 30 + 9 * Math.sin(x * 0.021 + 0.5) + 3 * Math.sin(x * 0.07), magla: 0.52, gust: 0.007, s: 0.3, dno: -2 });
  yield;
  padina(g, { x: [-9, 100], z: -72, vrh: (x) => -2 + Math.min(42, Math.max(0, x + 9) * 1.15) + 1.8 * Math.sin(x * 0.17) * Math.min(1, (x + 9) / 9), magla: 0.24, gust: 0.016, s: 0.7, dno: -2, dubina: 34 });
  yield;
  for (const [x, z, h, i] of [[-14.6, -8, 9, 1], [14.4, 1, 9.5, 2], [16, -3, 11, 3], [11, 20, 7, 4]] as const) cempres(g, x, z, h, i);
}

export const UPRAVA_NEUM: OpisDolaska = {
  paleta: LJETO, sat: 11, smjer: [-0.45, 0.78, 0.52], prozori: 0, oblacno: 0.14,
  slika: TEREN_NEUM,
  natpisi: {
    tabla: { redovi: ['BOSNA I HERCEGOVINA'], veliki: [['OPĆINA', 40], ['NEUM', 52]] }, pravac: 'NEUM', mjesto: ['Neum'],
    svoj(g) {
      g.fillStyle = TAMNO;
      g.fillRect(0, 880, 384, 96);
      tekst(g, 'OPĆINA NEUM', 192, 930, 47, '#f6f7f5', { font: 'Arial, sans-serif', sir: 350 });
    },
  },
  pod: POD,
  vrata: { boja: '#dfe3e4', kvaka: '#9aa3a8' },
  pozadina,
  *zgrada(g) {
    yield* zgrada(g);
    yield;
    yield* okolina(g);
  },
  vozilo: vozniAutobus(-7.4, 11.4, { gore: '#fbfbf7', dolje: '#2f7fb8', pruga: '#f0b429', krilo: '#256a9c', sjena: '#5a5f64' }),
  zastave: [[-3.6, 5.1, 3.2, -1, 0.5, 2.6], [3.6, 5.1, 3.2, 1, 0.5, 2.6]],
  ljudi: [{ opis: LJUDI_NEUM[0]!, x: 6.4, z: 7.2, vx: -0.9, vz: 0 }, { opis: LJUDI_NEUM[1]!, x: -6.8, z: 5.4, vx: 0.75, vz: 0 }],
  put: [[-4.6, 2.7, 34], [-3.2, 2.6, 30.5], [1.5, 2.4, 21], [1.0, 2.0, 11.5], [0.1, 1.75, 5], [0, 1.78, 1.2]],
  cilj: [[-3.6, 4.9, 0], [-2.4, 4.8, 0], [0.2, 3.7, 0], [0, 2.4, 0], [0, 1.65, -2], [0, 1.52, -5]],
};
