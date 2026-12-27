import type { Posao } from '../likovi/posao';
import { cempres, kandelabar, otvorUZidu, padina, ploce, ulica, vijenac } from './fasada';
import { hex, kuca, type Gradja } from './gradja';
import { drvo, mat } from './predmeti';
import { grudva } from './ravan';
import { cetvorougao, hodnik, klupa, stepenice, tablaMjesta, tablaUprave, zidSUlazom, type OpisDolaska, type T3 } from './uprava';
import { vozniAutobus } from './vozila';
import { LJUDI_VISOKO, PROLJECE, TEREN_VISOKO } from './visoko';

/**
 * Gradska uprava Visoko (Alije Izetbegovića 12A), prema fotografijama „Visoko town hall 1“ i „Visoko opština“:
 * duga oker zgrada na tri sprata, rešetke u prizemlju, visoki bijeli prozori s ukrasom iznad na prvom
 * spratu, mali na drugom, i zidani balkon sa zastavama iznad ulaza. Iza nje je Visočica.
 */
const POD = 0.4;
const ZID = '#dcab74', SVIJETLO = '#ecd2ac', TAMNO = '#c2925c', SOKL = '#8f8778';
const W = 25;

function* zgrada(g: Gradja): Posao<void> {
  const X = W / 2;
  g.kutija(0, 0, -7, W, 12.4, 14, ZID, undefined, { bez: 'dzgn' });
  zidSUlazom(g, -X, X, 0, 12.4, 0, ZID, POD);
  for (const s of [-1, 1]) {
    // Sokl i klesani redovi prizemlja.
    g.kutija(s * (X + 1.8) / 2, 0, 0.02, X - 1.8, 0.75, 0.1, SOKL, undefined, { bez: 'zd', vrh: '#a69d8c' });
    for (let i = 0; i < 6; i++) g.lice(cetvorougao(s > 0 ? 1.8 : -X, 1.3 + i * 0.56, s > 0 ? X : -1.8, 1.35 + i * 0.56, 0.012), TAMNO);
    // Lisene na uglovima i uz srednji dio.
    for (const x of [X - 0.4, 4.05]) g.kutija(s * x, 4.75, 0.02, 0.62, 7.5, 0.1, SVIJETLO, undefined, { bez: 'zdg' });
  }
  vijenac(g, -X, X, 4.5, 0, [[0.14, 0.08, SVIJETLO], [0.14, 0.16, '#f6dcb2']]);
  vijenac(g, -X, X, 9.05, 0, [[0.16, 0.08, SVIJETLO]]);
  vijenac(g, -X, X, 12.3, 0, [[0.18, 0.12, SVIJETLO], [0.2, 0.32, '#f6dcb2'], [0.14, 0.44, '#d9b47e']]);
  yield;
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 2.72, sv = (i * 5) % 7 < 3 ? 0.5 : 0.15;
    if (i !== 4) {
      otvorUZidu(g, x, 1.55, 1.3, 2.15, 0, { okvir: SVIJETLO, rub: 0.22, sjaj: sv, resetka: '#2f2b28', klupica: '#d9b47e' });
      otvorUZidu(g, x, 5.35, 1.34, 2.55, 0, { okvir: SVIJETLO, rub: 0.2, sjaj: sv, sprosci: '#fbf8f0', klupica: '#f6dcb2' });
      // Ukras iznad prozora: greda, dvije volute i zaglavni kamen.
      g.kutija(x, 8.2, 0.08, 1.95, 0.12, 0.2, '#f6dcb2', undefined, { bez: 'z' });
      for (const s of [-1, 1]) g.obrtno(x + s * 0.5, 8.32, 0.06, [[0.24, 0, SVIJETLO], [0.17, 0.22, '#f6dcb2'], [0, 0.32, '#f6dcb2']], 6, undefined, true);
      g.kutija(x, 8.05, 0.1, 0.24, 0.62, 0.2, '#f9e6c6', undefined, { bez: 'zd' });
    }
    otvorUZidu(g, x, 9.85, 1.12, 1.4, 0, { okvir: SVIJETLO, rub: 0.16, sjaj: 0.2, sprosci: '#fbf8f0', klupica: '#f6dcb2' });
  }
  yield;
  // Crveni krov na četiri vode i dimnjaci.
  const kv = [[-X - 0.6, 12.8, 0.6], [X + 0.6, 12.8, 0.6], [X - 6, 16, -7], [-X + 6, 16, -7]] as const;
  g.lice(kv, ['#8f3a28', '#8f3a28', '#b2563c', '#b2563c']);
  for (let i = 0; i < 24; i++) {
    const a = -X + 0.4 + i * ((W - 0.8) / 23), v = Math.min(1, (X + 0.6 - Math.abs(a)) / 6.6);
    g.lice([[a - 0.03, 12.83, 0.61], [a + 0.03, 12.83, 0.61], [a + 0.03, 12.83 + 3.2 * v, 0.61 - 7.6 * v], [a - 0.03, 12.83 + 3.2 * v, 0.61 - 7.6 * v]], '#7d3020');
  }
  for (const x of [-6.2, 5.4]) {
    g.kutija(x, 13.8, -4.5, 1, 2.6, 0.8, '#b98a62');
    g.kutija(x, 16.4, -4.5, 1.2, 0.2, 1, '#8a6242');
  }

  // Portal: kameni okvir, tamno udubljenje i natpis od grba s tablom.
  hodnik(g, POD);
  for (const s of [-1, 1]) {
    g.kutija(s * 1.62, 0, 0.12, 0.54, 3.35, 0.36, SVIJETLO, undefined, { bez: 'zd' });
    g.kutija(s * 1.62, 0, 0.16, 0.66, 0.6, 0.44, SOKL, undefined, { bez: 'zd' });
    // Konzole pod balkonom.
    for (const x of [1.75, 3.7]) {
      g.kutija(s * x, 3.55, 0.55, 0.4, 0.55, 1.1, '#e4bd86', undefined, { bez: 'z' });
      g.kutija(s * x, 3.2, 0.3, 0.32, 0.38, 0.6, '#d3aa72', undefined, { bez: 'z' });
    }
  }
  g.kutija(0, POD + 2.5, 0.12, 3.3, 0.45, 0.36, SVIJETLO, undefined, { bez: 'z' });
  tablaUprave(g, 2.5, 2.05, 0.02);
  // Balkon preko tri ose: zidana ograda sa zaobljenim uglovima.
  const B: [number, number][] = [[-4.2, 0], [-4.2, 1.15], [-3.5, 1.7], [3.5, 1.7], [4.2, 1.15], [4.2, 0]];
  g.lice([[4.2, 4.08, 0], [4.2, 4.08, 1.15], [3.5, 4.08, 1.7], [-3.5, 4.08, 1.7], [-4.2, 4.08, 1.15], [-4.2, 4.08, 0]], '#a8804e');
  for (let i = 0; i < 5; i++) {
    const [x0, z0] = B[i]!, [x1, z1] = B[i + 1]!, n: [number, number] = [z1 - z0, x0 - x1], l = Math.hypot(...n), dx = (-n[0] / l) * 0.12, dz = (-n[1] / l) * 0.12;
    const traka = (y0: number, y1: number, e: number, b: string) => g.lice([[x0 + dx * e, y0, z0 + dz * e], [x1 + dx * e, y0, z1 + dz * e], [x1 + dx * e, y1, z1 + dz * e], [x0 + dx * e, y1, z0 + dz * e]], b);
    traka(4.08, 4.42, 1, '#f1d3a4');
    traka(4.42, 5.2, 0, '#e3b87c');
    traka(5.2, 5.4, 1, '#f6dcb2');
    g.lice([[x0 + dx, 5.4, z0 + dz], [x1 + dx, 5.4, z1 + dz], [x1 - dx * 2, 5.4, z1 - dz * 2], [x0 - dx * 2, 5.4, z0 - dz * 2]], '#fbe8c8');
  }
  for (let i = 0; i < 6; i++) g.kutija(-2.9 + i * 1.16, 4.52, 1.71, 0.72, 0.58, 0.03, '#cf9f62', undefined, { bez: 'zdg' });
  otvorUZidu(g, 0, 5.0, 1.5, 3.0, 0, { okvir: SVIJETLO, rub: 0.24, sjaj: 0.7, sprosci: '#fbf8f0' });
  g.kutija(0, 8.3, 0.1, 2.3, 0.18, 0.24, '#f6dcb2', undefined, { bez: 'z' });
  stepenice(g, POD, 0, 3.8, 2, '#b3ac9e', '#c9c2b3', 0.4);
  yield;

  // Susjedne kuće: žuta s crvenim krovom i terakota s velikim prozorima.
  kuca(g, { w: 12, h: 8, d: 11, zid: '#e9c26a', krov: '#9c4230', k: 3, cetiri: true, snijeg: 0, prozori: [4, 2], dimnjak: 0.2 }, mat(-23, 0, -4));
  kuca(g, { w: 15, h: 7.4, d: 11, zid: '#c98f64', krov: '#8f3a2a', k: 2.4, snijeg: 0, prozori: [5, 1] }, mat(24, 0, -4));
}

function* okolina(g: Gradja): Posao<void> {
  ulica(g, { plocnik: '#b4ada0', cesta: '#6f7277', preko: '#a9a294', mrlje: '#bcb5a6', crta: true });
  ploce(g, -13, 13, 1, 8.4, 20, 6, ['#b9b2a4', '#ada698', '#c2bbad', '#b4ad9f']);
  // Lokve poslije pljuska.
  for (const [x, z, a, b] of [[-4.4, 6.4, 1.3, 0.5], [4.9, 4.2, 1.0, 0.4], [6.5, 12.8, 1.7, 0.35], [-1.6, 19, 1.8, 0.7]] as const) {
    const t: T3[] = [];
    for (let k = 0; k < 14; k++) t.push([x + Math.cos((k / 14) * 6.283) * a, z > 8.6 && z < 14 ? -0.08 : 0.09, z - Math.sin((k / 14) * 6.283) * b]);
    g.sjaj = -0.7;
    g.lice(t, '#8fb0c4');
    g.sjaj = 0;
  }
  yield;
  kandelabar(g, -5.4, 7.3, { h: 4.4 });
  kandelabar(g, 6.6, 7.3, { h: 4.4 });
  klupa(g, 5.4, 5.6, -0.15);
  klupa(g, -8.2, 5.2, 0.2);
  tablaMjesta(g, -4.3, 25);
  g.obrtno(3.5, 0, 15.5, [[0.05, 0, '#8b9298'], [0.05, 2.7, '#8b9298']], 6, undefined, true);
  g.kutija(3.5, 2.05, 15.6, 0.62, 0.62, 0.05, '#2b4f8f');
  g.kutija(3.5, 2.16, 15.64, 0.4, 0.3, 0.02, '#f3f1ea');
}

function* pozadina(g: Gradja): Posao<void> {
  padina(g, { x: [-110, 110], z: -118, vrh: (x) => 34 + 8 * Math.sin(x * 0.04 + 1) + 2 * Math.sin(x * 0.11), magla: 0.62, gust: 0.012, s: 0.2, boje: ['#ffffff', '#dfe6cc'] });
  yield;
  // Visočica: ravne strane i oštre ivice, kao kroz prozor kancelarije.
  const vrh: T3 = [-13, 70, -104], L: T3 = [-98, 4, -92], D: T3 = [70, 4, -98], N: T3 = [8, 0, -48];
  g.magla = 0.34;
  for (const [a, b, s, svijetla, tamna] of [[L, N, 3, '#f4ffdf', '#d2e6bc'], [N, D, 5, '#a3b99a', '#8aa088']] as const) {
    const sv = hex(svijetla), t = hex(tamna);
    g.polje(14, 12, (u, v, q) => {
      const k = Math.max(0.001, v), e = Math.sin(Math.PI * u) * v * 0.5 * Math.sin(u * 19 + v * 11 + s);
      q.set(vrh[0] + (a[0] + (b[0] - a[0]) * u - vrh[0]) * k, vrh[1] + (a[1] + (b[1] - a[1]) * u - vrh[1]) * k + e, vrh[2] + (a[2] + (b[2] - a[2]) * u - vrh[2]) * k);
    }, (u, v, _p, c) => c.copy(t).lerp(sv, 0.6 + 0.4 * Math.sin(u * 9 + v * 13 + s)), (u, v) => [u * 0.62 + s * 0.21, 1 - v * 0.62]);
  }
  for (const [a, kom] of [[L, 30], [D, 30], [N, 20]] as const)
    for (let i = 2; i < kom; i++) {
      const t = i / kom;
      grudva(g, vrh[0] + (a[0] - vrh[0]) * t, vrh[1] + (a[1] - vrh[1]) * t, vrh[2] + (a[2] - vrh[2]) * t + 0.4, 1.4 * (0.7 + 0.5 * Math.abs(Math.sin(i * 7.3))), a === D ? ['#2c4f2c', '#3a6334', '#577e42'] : ['#335a2e', '#4b7a38', '#7da34c'], 5, i);
    }
  g.magla = 0;
  yield;
  for (const [x, z, h, s] of [[-10.6, 4.6, 9.5, 1], [11.4, 4.2, 8.6, 2], [-12.5, 22, 9, 3], [8.6, 24, 7.2, 5]] as const) {
    drvo(g, mat(x, 0, z, h, s), { sjeme: s, deblo: '#6d5a48' });
    yield;
  }
  cempres(g, -15.5, 3.6, 9, 2);
  cempres(g, 16, 3.8, 8, 4);
}

export const UPRAVA_VISOKO: OpisDolaska = {
  paleta: PROLJECE, sat: 9, smjer: [-0.6, 0.62, 0.55], prozori: 0.12, oblacno: 0.4,
  slika: TEREN_VISOKO,
  natpisi: { tabla: { redovi: ['BOSNA I HERCEGOVINA'], veliki: [['GRAD', 40], ['VISOKO', 52]] }, pravac: 'VISOKO', mjesto: ['Visoko'] },
  pod: POD,
  vrata: { boja: '#5b3d28', kvaka: '#d8b25a' },
  pozadina,
  *zgrada(g) {
    yield* zgrada(g);
    yield;
    yield* okolina(g);
  },
  vozilo: vozniAutobus(-7.4, 11.4, { gore: '#f2efe4', dolje: '#3d7a4a', pruga: '#e9c25a', krilo: '#2f5f3a', sjena: '#4f5357' }),
  zastave: [[-1.9, 5.3, 1.75, -1, 0.5, 2.7], [1.9, 5.3, 1.75, 1, 0.5, 2.7]],
  ljudi: [{ opis: LJUDI_VISOKO[2]!, x: 6.8, z: 6.6, vx: -0.8, vz: 0 }, { opis: LJUDI_VISOKO[0]!, x: -6.8, z: 4.6, vx: 0.95, vz: 0.1 }],
  put: [[-4.6, 2.7, 34], [-3.2, 2.6, 30.5], [1.5, 2.4, 21], [1.0, 2.1, 11.5], [0.1, 1.95, 5], [0, 2.0, 1.2]],
  cilj: [[-3.4, 6.2, 0], [-2.4, 6.0, 0], [0.2, 4.4, 0], [0, 2.8, 0], [0, 1.85, -2], [0, 1.75, -5]],
};
