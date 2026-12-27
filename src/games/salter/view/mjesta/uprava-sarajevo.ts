import type { Posao } from '../likovi/posao';
import { kandelabar, otvorUZidu, padina, prsten, stup, vijenac, zidSLukom } from './fasada';
import { hex, kuca, type Gradja } from './gradja';
import { drvo, mat } from './predmeti';
import { cetvorougao, hodnik, stepenice, tablaMjesta, tablaUprave, type OpisDolaska, type T3 } from './uprava';
import { vozniTramvaj } from './vozila';
import { JUTRO, LJUDI_SARAJEVO, TEREN_SARAJEVO } from './sarajevo';

/**
 * Vijećnica u Sarajevu, prema fotografijama „Vijećnica Sarajevo 2014“ i „Sarajevo City Hall 01“ (Wikimedia
 * Commons): vodoravne pruge žute i crvene opeke, istaknut srednji dio s dva reda od pet potkovičastih
 * lukova na bijelim stubovima, bijela kruna zubaca, i krila s bogato uokvirenim prozorima. Ispred su
 * tramvajska pruga, kameni zid i Miljacka.
 */
const POD = 1.0;
const ZUTA = '#ecc079', CRVENA = '#c9714a', BIJELA = '#f6efdf', KAMEN = '#d9cdb4', OKVIR = '#a8472f';
const S = 2.9, SR = 2.5 * S + 0.75, K = 21, Zk = -1.6;

/** Pruge opeke na četverouglu; `h` je visina jednog reda. */
function pruge(g: Gradja, x0: number, x1: number, y0: number, y1: number, z: number, h = 0.46) {
  g.lice(cetvorougao(x0, y0, x1, y1, z), ZUTA);
  for (let y = y0 + h * 0.6; y < y1 - 0.1; y += h) g.lice(cetvorougao(x0, y, x1, Math.min(y1, y + h * 0.42), z + 0.01), CRVENA);
}

/** Bijela kruna: red zubaca s trolisnim vrhom. */
function kruna(g: Gradja, x0: number, x1: number, y: number, z: number, h: number, boja = BIJELA) {
  const n = Math.max(2, Math.round((x1 - x0) / (h * 0.95))), d = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * d, w = d * 0.36;
    g.lice([[x - w * 0.6, y, z], [x + w * 0.6, y, z], [x + w * 0.45, y + h * 0.4, z], [x + w, y + h * 0.58, z], [x + w * 0.45, y + h * 0.78, z], [x, y + h, z], [x - w * 0.45, y + h * 0.78, z], [x - w, y + h * 0.58, z], [x - w * 0.45, y + h * 0.4, z]], boja);
  }
}

/** Red od pet lukova na stubovima; iza njih je zid u sjeni. */
function arkada(g: Gradja, y0: number, y1: number, h: number, w: number, z: number) {
  const r = w / 2, yc = y0 + h - r, p = 0.42;
  for (let i = -2; i <= 2; i++) {
    const x = i * S;
    zidSLukom(g, x, y0 + h * 0.52, y1, S, w, h * 0.48, z, ZUTA, p);
    prsten(g, x, yc, r, 0.34, z + 0.03, [OKVIR, BIJELA], 13, -p, Math.PI + p, 0.6);
    prsten(g, x, yc, r + 0.36, 0.1, z + 0.04, [BIJELA], 12, -p * 0.6, Math.PI + p * 0.6);
  }
  for (let i = -3; i < 3; i++) {
    const x = (i + 0.5) * S;
    // Dvostruki stubovi s bijelim kapitelima i zidić iznad njih.
    for (const s of [-1, 1]) stup(g, x + s * 0.2, y0, z - 0.3, h * 0.52, 0.13, BIJELA, 7);
    g.kutija(x, y0 + h * 0.5, z - 0.28, 0.84, 0.22, 0.6, BIJELA, undefined, { bez: 'z' });
  }
}

function* zgrada(g: Gradja): Posao<void> {
  // Krila: prizemlje od kamena, pa pruge.
  g.kutija(0, 0, Zk - 8, K * 2, 15, 15.8, ZUTA, undefined, { bez: 'dzgn' });
  for (const s of [-1, 1]) {
    const a = s > 0 ? SR : -K, b = s > 0 ? K : -SR;
    g.kutija((a + b) / 2, 0, Zk + 0.03, b - a, 1.0, 0.2, KAMEN, undefined, { bez: 'zd' });
    pruge(g, a, b, 1.0, 15, Zk);
    for (let i = 0; i < 4; i++) {
      const x = s * (SR + 1.7 + i * 3.05), sv = i % 2 ? 0.5 : 0.15;
      for (const k of [-0.62, 0.62]) otvorUZidu(g, x + k, 1.8, 0.92, 1.9, Zk, { okvir: BIJELA, rub: 0.12, sjaj: sv, sprosci: '#5e4634' });
      // Prvi sprat: par lučnih prozora u bijelom i crvenom okviru.
      g.lice(cetvorougao(x - 1.3, 5.1, x + 1.3, 9.0, Zk + 0.015), OKVIR);
      g.lice(cetvorougao(x - 1.18, 5.2, x + 1.18, 8.88, Zk + 0.018), BIJELA);
      for (const k of [-0.56, 0.56]) otvorUZidu(g, x + k, 5.5, 0.86, 2.7, Zk + 0.02, { okvir: OKVIR, rub: 0.08, sjaj: sv, luk: true, sprosci: '#5e4634' });
      stup(g, x, 5.45, Zk + 0.12, 2.3, 0.07, BIJELA, 6);
      g.kutija(x, 4.86, Zk + 0.14, 2.8, 0.2, 0.3, BIJELA, undefined, { bez: 'z' });
      // Drugi sprat: jedan visok prozor s prstenom od crvenih i bijelih klesanaca.
      otvorUZidu(g, x, 10.3, 1.3, 2.9, Zk, { okvir: BIJELA, rub: 0.1, sjaj: sv * 0.6, luk: true, sprosci: '#5e4634' });
      prsten(g, x, 12.55, 0.76, 0.3, Zk + 0.04, [OKVIR, BIJELA], 11);
      g.kutija(x, 10.02, Zk + 0.1, 1.9, 0.16, 0.24, BIJELA, undefined, { bez: 'z' });
    }
    vijenac(g, a, b, 9.35, Zk, [[0.16, 0.1, BIJELA], [0.16, 0.2, KAMEN]]);
    vijenac(g, a, b, 13.9, Zk, [[0.3, 0.12, BIJELA], [0.2, 0.3, OKVIR], [0.24, 0.5, KAMEN]]);
    // Kosi crveni crijep iznad vijenca, pa zupci.
    g.lice([[a, 14.62, Zk + 0.55], [b, 14.62, Zk + 0.55], [b, 15.3, Zk - 0.5], [a, 15.3, Zk - 0.5]], '#a8472f');
    kruna(g, a, b, 15.2, Zk - 0.5, 0.8);
    yield;
  }
  // Srednji dio: bočni zidovi, dvije arkade i zid iza njih.
  const Zi = Zk + 0.02;
  for (const s of [-1, 1]) {
    g.kutija(s * SR, 0, -0.75, 0.04, 17.2, 1.7, '#d3a566', undefined, { bez: 'zdg' });
    pruge(g, s > 0 ? SR - 0.76 : -SR, s > 0 ? SR : -SR + 0.76, POD, 16.4, 0);
  }
  // Zid iza donje arkade s ulazom; hodnik je tik iza njega.
  for (const s of [-1, 1]) {
    pruge(g, s > 0 ? 1.35 : -SR, s > 0 ? SR : -1.35, POD, 6.1, Zi);
    for (const i of [1, 2]) otvorUZidu(g, s * i * S, POD + 0.6, 1.3, 3.1, Zi, { okvir: BIJELA, rub: 0.14, sjaj: 0.75, luk: true, sprosci: '#5e4634' });
  }
  g.lice(cetvorougao(-1.35, POD + 2.5, 1.35, 6.1, Zi), ZUTA);
  g.sjaj = 0.9;
  g.lice([[-1.2, POD + 2.55, Zi + 0.02], [1.2, POD + 2.55, Zi + 0.02], ...Array.from({ length: 9 }, (_, i): T3 => [Math.cos((i / 8) * Math.PI) * 1.2, POD + 2.55 + Math.sin((i / 8) * Math.PI) * 1.2, Zi + 0.02])], '#8a6a44');
  g.sjaj = 0;
  prsten(g, 0, POD + 2.55, 1.2, 0.3, Zi + 0.04, [OKVIR, BIJELA], 13);
  g.lice([[-SR, 6.1, Zk], [SR, 6.1, Zk], [SR, 6.1, 0], [-SR, 6.1, 0]], '#b58a55');
  const M = g.M;
  g.M = mat(0, 0, Zk);
  hodnik(g, POD);
  g.M = M;
  tablaUprave(g, 2.0, POD + 1.6, Zi + 0.02);
  arkada(g, POD, 6.5, 4.7, 2.15, 0);
  yield;
  vijenac(g, -SR, SR, 6.4, 0, [[0.18, 0.1, BIJELA], [0.22, 0.26, KAMEN]]);
  // Balustrada gornje arkade.
  g.kutija(0, 6.8, -0.12, SR * 2 - 1.5, 0.9, 0.12, BIJELA, undefined, { bez: 'zd' });
  for (let i = 0; i < 26; i++) g.lice(cetvorougao(-SR + 1.0 + i * 0.57, 6.95, -SR + 1.24 + i * 0.57, 7.55, -0.05), i % 2 ? OKVIR : '#d8b27c');
  pruge(g, -SR, SR, 6.8, 13.6, Zi);
  for (let i = -2; i <= 2; i++) otvorUZidu(g, i * S, 7.4, 1.35, 4.2, Zi, { okvir: BIJELA, rub: 0.14, sjaj: 0.55, luk: true, sprosci: '#5e4634' });
  arkada(g, 7.6, 13.9, 5.6, 2.15, 0);
  yield;
  // Friz s rozetama, vijenac i kruna.
  g.lice(cetvorougao(-SR, 13.8, SR, 16.2, 0.02), ZUTA);
  for (let i = 0; i < 11; i++) {
    const x = (i - 5) * 1.42;
    prsten(g, x, 15.0, 0, 0.5, 0.04, [BIJELA], 8, 0, Math.PI * 2);
    prsten(g, x, 15.0, 0, 0.32, 0.05, [OKVIR, '#d8b27c'], 8, 0, Math.PI * 2);
  }
  vijenac(g, -SR, SR, 13.75, 0, [[0.2, 0.1, BIJELA], [0.14, 0.18, OKVIR]]);
  vijenac(g, -SR, SR, 15.9, 0, [[0.24, 0.14, OKVIR], [0.26, 0.36, BIJELA], [0.2, 0.55, KAMEN]]);
  kruna(g, -SR - 0.4, SR + 0.4, 16.6, 0.45, 1.35);
  for (const s of [-1, 1]) g.kutija(s * (SR - 0.1), 16.5, -0.3, 0.7, 2.0, 0.7, BIJELA, undefined, { bez: 'zd' });
  // Podest i stepenište.
  g.kutija(0, 0, -0.55, SR * 2 + 0.6, POD, 2.2, KAMEN, undefined, { bez: 'zd', vrh: '#e6dcc6' });
  stepenice(g, POD, 0.55, SR * 2 - 0.4, 5, '#c9bda4', '#e0d6c0', 0.38);
}

function* okolina(g: Gradja): Posao<void> {
  // Pločnik, šine u kaldrmi, zid uz rijeku i voda.
  g.lice([[-46, 0, 8.4], [46, 0, 8.4], [46, 0, -16], [-46, 0, -16]], '#c3baa8');
  g.lice([[-46, -0.03, 16], [46, -0.03, 16], [46, -0.03, 8.4], [-46, -0.03, 8.4]], '#7f7d7a');
  g.kutija(0, -0.12, 8.4, 92, 0.13, 0.2, '#b9b6ae', undefined, { bez: 'dzlr' });
  for (const z of [10.6, 12.05]) {
    g.lice([[-46, -0.02, z + 0.22], [46, -0.02, z + 0.22], [46, -0.02, z - 0.22], [-46, -0.02, z - 0.22]], '#6b6967');
    g.lice([[-46, -0.012, z + 0.045], [46, -0.012, z + 0.045], [46, -0.012, z - 0.045], [-46, -0.012, z - 0.045]], '#c9ced2');
  }
  // Kontaktna mreža.
  g.kutija(0, 4.42, 11.3, 92, 0.03, 0.03, '#2a2e33', undefined, { bez: 'lrz' });
  for (const x of [-14, 13]) {
    g.obrtno(x, 0, 8.9, [[0.14, 0, '#3a4a44'], [0.09, 0.8, '#3a4a44'], [0.07, 6, '#3a4a44']], 7, undefined, true);
    g.kutija(x, 5.0, 10.2, 0.05, 0.05, 2.7, '#3a4a44');
  }
  yield;
  const kamen = ['#d2c9b6', '#bdb39e', '#ddd5c4', '#aaa08c'];
  const zid = (z: number, y0: number, y1: number, s: 1 | -1) => {
    for (let j = 0; j < Math.round((y1 - y0) / 0.42); j++) for (let i = 0; i < 26; i++) {
      const x = -13 + i + (j % 2) * 0.5, y = y0 + j * 0.42;
      const t: [T3, T3, T3, T3] = [[x + 0.02, y + 0.02, z], [x + 0.98, y + 0.02, z], [x + 0.98, y + 0.4, z], [x + 0.02, y + 0.4, z]];
      g.lice(s > 0 ? t : t.reverse(), kamen[(i * 5 + j * 7) % 4]!);
    }
  };
  // Zid prema nama (preko rijeke) i ograda obale na kojoj stojimo.
  g.lice(cetvorougao(-46, -2.6, 46, 0.02, 16.28), '#8f8672');
  zid(16.3, -2.4, 0.12, 1);
  g.kutija(0, 0, 16.1, 92, 0.2, 0.6, '#e2dac8', undefined, { bez: 'dzlr' });
  for (let i = 0; i < 15; i++) g.kutija(-14 + i * 2, 0.2, 16.1, 0.07, 0.85, 0.07, '#33403a', undefined, { bez: 'dz' });
  for (const y of [0.6, 1.02]) g.kutija(0, y, 16.1, 60, 0.05, 0.05, '#33403a', undefined, { bez: 'dzlr' });
  g.sjaj = -0.85;
  g.polje(24, 6, (u, v, q) => q.set(-40 + 80 * u, -2.3, 16.3 + 14.2 * v), (u, v, _p, c) => c.set('#6d8a7a').lerp(hex('#93a88a'), 0.5 + 0.5 * Math.sin(u * 23 + v * 7)));
  g.sjaj = 0;
  yield;
  g.lice([[-46, 0, 60], [46, 0, 60], [46, 0, 30.4], [-46, 0, 30.4]], '#b9b09e');
  g.kutija(0, 0, 30.6, 92, 0.7, 0.45, '#cfc6b3', undefined, { bez: 'dzlr', vrh: '#e2dac8' });
  kandelabar(g, -8.8, 7.6, { h: 4.4, boja: '#2a3a34' });
  kandelabar(g, 9.0, 7.6, { h: 4.4, boja: '#2a3a34' });
  tablaMjesta(g, -4.9, 33);
  // Stare kuće desno i lijevo od Vijećnice.
  kuca(g, { w: 10, h: 7.4, d: 9, zid: '#efe6d2', krov: '#9a4630', k: 2.8, cetiri: true, snijeg: 0, prozori: [4, 2], dimnjak: 0.2 }, mat(K + 9, 0, -4));
  kuca(g, { w: 9, h: 6.6, d: 9, zid: '#d9c7a2', krov: '#a8482f', k: 2.6, cetiri: true, snijeg: 0, prozori: [3, 2] }, mat(-K - 9, 0, -4));
}

function* pozadina(g: Gradja): Posao<void> {
  // Kotlina: strme strane s obje strane grada, a kuće niz njih.
  padina(g, { x: [-130, 130], z: -128, vrh: (x) => 92 + 30 * Math.pow(Math.abs(x - 10) / 130, 0.9) + 4 * Math.sin(x * 0.07), magla: 0.62, gust: 0.011, s: 0.2, boje: ['#ffffff', '#dfe4d0'], dubina: 24 });
  yield;
  padina(g, { x: [-110, 110], z: -80, vrh: (x) => 54 + 34 * Math.pow(Math.abs(x - 12) / 110, 0.8) + 3 * Math.sin(x * 0.11 + 1), magla: 0.42, gust: 0.014, s: 0.7, boje: ['#ffffff', '#dfe4d0'], dubina: 30, krosnje: [['#2f5236', '#4a7340', '#7a9a52'], 70, 0.95] });
  yield;
  for (const [x, z, h, s] of [[-14.6, 5.4, 8.4, 1], [15.2, 5.2, 8, 2], [9.6, 35, 7.6, 3], [-14, 36, 8.6, 4]] as const) {
    drvo(g, mat(x, 0, z, h, s), { sjeme: s, deblo: '#6d5a48', debljina: 0.034 });
    yield;
  }
}

export const UPRAVA_SARAJEVO: OpisDolaska = {
  paleta: JUTRO, sat: 8, smjer: [-0.52, 0.56, 0.64], prozori: 0.35, oblacno: 0.45,
  // Jutarnja magla se diže dok igrač stiže.
  izmaglica: [1.75, 0.75],
  slika: TEREN_SARAJEVO,
  natpisi: { tabla: { redovi: ['BOSNA I HERCEGOVINA'], veliki: [['GRAD', 40], ['SARAJEVO', 50]] }, pravac: 'SARAJEVO', mjesto: ['Sarajevo'] },
  pod: POD,
  vrata: { boja: '#4a3222', kvaka: '#d8b25a', z: Zk },
  pozadina,
  *zgrada(g) {
    g.magla = 0.22;
    yield* zgrada(g);
    yield;
    g.magla = 0.1;
    yield* okolina(g);
    g.magla = 0;
  },
  vozilo: vozniTramvaj(-12.4, 11.3),
  zastave: [[-S / 2, 6.9, 0.3, -1, 0.5, 2.6], [S / 2, 6.9, 0.3, 1, 0.5, 2.6]],
  ljudi: [{ opis: LJUDI_SARAJEVO[1]!, x: 7.2, z: 6.2, vx: -0.85, vz: 0 }, { opis: LJUDI_SARAJEVO[2]!, x: -7.6, z: 5.2, vx: 1.0, vz: 0 }],
  put: [[-5.4, 3.2, 43], [-3.8, 3.1, 39], [1.7, 2.8, 25], [1.0, 2.5, 13], [0.1, 2.5, 5], [0, 2.6, 0.2]],
  cilj: [[-3.0, 8.6, 0], [-2.2, 8.2, 0], [0.2, 6.0, 0], [0, 3.8, -1], [0, 2.45, -3.6], [0, 2.35, -6.6]],
};
