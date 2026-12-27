import type { Posao } from '../likovi/posao';
import { kandelabar, otvorUZidu, padina, ploce, prsten, stup, ulica, vijenac, zbun, zidSLukom } from './fasada';
import type { Gradja } from './gradja';
import { drvo, mat } from './predmeti';
import { cetvorougao, hodnik, klupa, stepenice, tablaMjesta, tablaUprave, type OpisDolaska, type T3 } from './uprava';
import { vozniAutobus } from './vozila';
import { LJUDI_BANJA_LUKA, TEREN_BANJA_LUKA, ZLATNO } from './banja-luka';

/**
 * Gradska uprava Banja Luka (Trg srpskih vladara 1), nekadašnja palata Banske uprave, otvorena 8. 11. 1932.
 * Prema fotografijama „Gradska uprava Grada Banja Luka“ i „Gradska uprava Banja Luka“ (Wikimedia Commons):
 * klesano prizemlje s lučnim prozorima, veliki lukovi kroz dva sprata sa stubovima, srednji dio s
 * trojnim ulazom i visokim polukružnim zabatom, i niži zabati na krajevima.
 */
const POD = 1.1;
const ZID = '#ebe5d6', SVIJETLO = '#fcfaf2', PRIZEMLJE = '#d2c9b4', TAMNO = '#aca38e', SJENA = '#cdc4b0';
const SR = 6.4, RAZ = 3.2;

/** Jedno polje: veliki luk, u njemu dva prozora na prvom i trodijelni lučni na drugom spratu. */
function polje(g: Gradja, x: number, z: number, W: number, h: number, sjaj: number) {
  const w = W * 0.74;
  zidSLukom(g, x, 6.2, 14.1, W, w, h, z, ZID);
  g.lice(cetvorougao(x - w / 2, 6.2, x + w / 2, 6.2 + h, z - 0.35), SJENA);
  for (const s of [-1, 1]) {
    const t: [T3, T3, T3, T3] = s < 0 ? [[x - w / 2, 6.2, z], [x - w / 2, 6.2, z - 0.35], [x - w / 2, 6.2 + h - w / 2, z - 0.35], [x - w / 2, 6.2 + h - w / 2, z]] : [[x + w / 2, 6.2, z - 0.35], [x + w / 2, 6.2, z], [x + w / 2, 6.2 + h - w / 2, z], [x + w / 2, 6.2 + h - w / 2, z - 0.35]];
    g.lice(t, s < 0 ? '#c2b592' : '#e2d6b6');
  }
  prsten(g, x, 6.2 + h - w / 2, w / 2, 0.2, z + 0.03, [SVIJETLO], 9, 0, Math.PI, 0.38);
  for (const s of [-1, 1]) otvorUZidu(g, x + s * w * 0.24, 6.75, w * 0.36, 2.3, z - 0.35, { okvir: SVIJETLO, rub: 0.09, sjaj, sprosci: '#f6f2e6' });
  g.kutija(x, 9.5, z - 0.28, w, 0.5, 0.16, SVIJETLO, undefined, { bez: 'zlr' });
  otvorUZidu(g, x, 10.2, w * 0.62, 6.2 + h - 10.5, z - 0.35, { okvir: SVIJETLO, rub: 0.09, sjaj: sjaj * 0.7, luk: true, sprosci: '#f6f2e6' });
}

function* zgrada(g: Gradja): Posao<void> {
  const K = 19.4, Zs = 0, Zk = -1;
  // Tijelo iza pročelja.
  g.kutija(0, 0, -9, K * 2, 14.1, 15.9, ZID, undefined, { bez: 'dzgn' });
  for (const s of [-1, 1]) {
    // Klesano prizemlje krila, s lučnim prozorima.
    const a = s > 0 ? SR : -K, b = s > 0 ? K : -SR;
    g.lice(cetvorougao(a, 0, b, 6.2, Zk), PRIZEMLJE);
    for (let i = 0; i < 8; i++) g.lice(cetvorougao(a, 1.5 + i * 0.54, b, 1.56 + i * 0.54, Zk + 0.012), TAMNO);
    g.kutija((a + b) / 2, 0, Zk + 0.04, b - a, 1.35, 0.2, '#a39878', undefined, { bez: 'zd', vrh: '#c2b692' });
    for (let i = 0; i < 4; i++) {
      const x = s * (SR + RAZ * (i + 0.5) + 0.1);
      otvorUZidu(g, x, 2.0, 1.5, 2.9, Zk, { okvir: ZID, rub: 0.24, sjaj: i % 2 ? 0.5 : 0.12, luk: true, sprosci: '#f0ead8' });
      g.kutija(x, 4.86, Zk + 0.1, 0.34, 0.6, 0.2, SVIJETLO, undefined, { bez: 'zd' });
      polje(g, x, Zk, RAZ, 6.7, i % 2 ? 0.15 : 0.45);
      // Polustub između lukova.
      stup(g, s * (SR + RAZ * (i + 1) + 0.1), 6.3, Zk + 0.08, 7.4, 0.2, SVIJETLO, 6);
    }
    vijenac(g, a, b, 5.6, Zk, [[0.2, 0.12, SVIJETLO], [0.24, 0.26, '#fffaea'], [0.2, 0.1, ZID]]);
    vijenac(g, a, b, 13.9, Zk, [[0.4, 0.12, ZID], [0.2, 0.34, SVIJETLO], [0.22, 0.6, '#fffaea'], [0.16, 0.7, '#c9bc98']]);
    g.kutija((a + b) / 2, 14.9, Zk - 0.4, b - a, 1.2, 0.5, ZID, undefined, { bez: 'zd', vrh: SVIJETLO });
    for (let i = 0; i <= 4; i++) g.kutija(s * (SR + RAZ * i + 0.1), 14.9, Zk - 0.2, 0.7, 1.4, 0.7, SVIJETLO, undefined, { bez: 'zd' });
    // Zabat na kraju krila.
    prsten(g, s * (K - 2), 15.4, 0, 2.6, Zk - 0.1, [ZID], 10);
    prsten(g, s * (K - 2), 15.4, 2.4, 0.4, Zk + 0.1, [SVIJETLO], 10);
    yield;
  }
  // Srednji dio: tri lučna ulaza.
  const S = SR / 1.5;
  for (const k of [-1, 0, 1]) {
    const x = k * S, w = k ? 2.3 : 2.7;
    if (k) {
      zidSLukom(g, x, POD, 5.7, S, w, 3.85, Zs, PRIZEMLJE);
      g.lice(cetvorougao(x - w / 2, POD, x + w / 2, POD + 3.9, Zs - 0.5), '#4a3322');
      otvorUZidu(g, x, POD + 0.5, 1.7, 3.0, Zs - 0.5, { okvir: '#5e4230', rub: 0.1, sjaj: 0.8, luk: true, sprosci: '#7a5a3c' });
      for (const s of [-1, 1]) g.kutija(x + s * (w / 2 - 0.02), POD, Zs - 0.25, 0.04, 2.7, 0.5, '#b5a886', undefined, { bez: 'zdg' });
    } else {
      zidSLukom(g, x, POD, 5.7, S, w, 3.85, Zs, PRIZEMLJE);
      // Lepeza stakla iznad vrata.
      g.sjaj = 0.9;
      g.lice([[-1.35, POD + 2.5, Zs - 0.2], [1.35, POD + 2.5, Zs - 0.2], ...Array.from({ length: 9 }, (_, i): T3 => [Math.cos((i / 8) * Math.PI) * 1.35, POD + 2.5 + Math.sin((i / 8) * Math.PI) * 1.35, Zs - 0.2])], '#8a6a44');
      g.sjaj = 0;
      for (let i = 1; i < 6; i++) {
        const u = (i / 6) * Math.PI, c = Math.cos(u), q = Math.sin(u);
        g.lice([[c * 0.4 + q * 0.03, POD + 2.5 + q * 0.4 - c * 0.03, Zs - 0.17], [c * 1.35 + q * 0.03, POD + 2.5 + q * 1.35 - c * 0.03, Zs - 0.17], [c * 1.35 - q * 0.03, POD + 2.5 + q * 1.35 + c * 0.03, Zs - 0.17], [c * 0.4 - q * 0.03, POD + 2.5 + q * 0.4 + c * 0.03, Zs - 0.17]], '#5e4230');
      }
      g.kutija(0, POD + 2.42, Zs - 0.12, 2.7, 0.14, 0.2, '#5e4230', undefined, { bez: 'z' });
    }
    prsten(g, x, POD + 3.85 - w / 2, w / 2, 0.36, Zs + 0.03, [SVIJETLO, ZID], 11, 0, Math.PI, 0.5);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) g.lice(cetvorougao(s > 0 ? S + 1.2 : -SR, 1.5 + i * 0.56, s > 0 ? SR : -S - 1.2, 1.56 + i * 0.56, Zs + 0.012), TAMNO);
  for (const s of [-1, 1]) g.kutija(s * SR, 0, Zs - 0.5, 0.02, 14.2, 1, SJENA, undefined, { bez: 'zdgn' });
  g.kutija(0, 0, Zs + 0.02, SR * 2, POD, 0.1, '#a39878', undefined, { bez: 'zd' });
  hodnik(g, POD);
  tablaUprave(g, 2.1, 2.75, Zs + 0.02);
  vijenac(g, -SR, SR, 5.6, Zs, [[0.2, 0.12, SVIJETLO], [0.24, 0.28, '#fffaea'], [0.2, 0.1, ZID]]);
  yield;
  // Iznad ulaza: tri visoka polja i veliki polukružni zabat.
  for (const k of [-1, 0, 1]) polje(g, k * S, Zs, S, 6.9, k ? 0.3 : 0.6);
  for (const x of [-SR + 0.35, -S / 2, S / 2, SR - 0.35]) stup(g, x, 6.3, Zs + 0.14, 7.5, 0.27, SVIJETLO, 9);
  vijenac(g, -SR, SR, 13.9, Zs, [[0.36, 0.14, ZID], [0.2, 0.36, SVIJETLO], [0.24, 0.62, '#fffaea']]);
  const Zz = Zs + 0.05, yz = 14.7;
  prsten(g, 0, yz, 0, 5.3, Zz, [ZID], 16);
  prsten(g, 0, yz, 4.95, 0.55, Zz + 0.16, [SVIJETLO], 18, 0, Math.PI, 0.3);
  prsten(g, 0, yz, 3.0, 0.24, Zz + 0.05, [SVIJETLO], 14);
  for (const k of [-1, 0, 1]) otvorUZidu(g, k * 1.55, yz + 0.35, 0.95, k ? 1.6 : 2.2, Zz + 0.02, { okvir: SVIJETLO, rub: 0.12, sjaj: 0.3, luk: true, sprosci: '#f6f2e6' });
  for (const s of [-1, 1]) {
    g.kutija(s * (SR - 0.5), 14.7, Zs - 0.2, 1.3, 1.9, 1.1, SVIJETLO, undefined, { bez: 'zd' });
    g.obrtno(s * (SR - 0.5), 16.6, Zs - 0.2, [[0.5, 0, '#fffaea'], [0.36, 0.3, SVIJETLO], [0, 0.75, SVIJETLO]], 8, undefined, true);
  }
  // Stepenište preko sva tri ulaza.
  g.kutija(0, 0, 0.7, 11.4, POD, 1.4, '#b7ac90', undefined, { bez: 'dz', vrh: '#cfc5ab' });
  stepenice(g, POD, 1.4, 11.4, 5, '#b7ac90', '#cfc5ab', 0.36);
  for (const s of [-1, 1]) g.kutija(s * 6.1, 0, 1.9, 0.9, 1.3, 3.4, '#c2b692', undefined, { bez: 'd', vrh: '#e2d8bc' });
}

function* okolina(g: Gradja): Posao<void> {
  ulica(g, { plocnik: '#c4b79c', cesta: '#77746f', preko: '#c9bb9c', crta: true });
  ploce(g, -14, 14, 3.4, 8.4, 20, 4, ['#cdc0a4', '#beb196', '#d6cab0', '#c6b99d']);
  // Trg preko ceste: svijetla polja u tamnijem rasteru i tepih od lišća.
  ploce(g, -12.6, 12.6, 14.8, 30, 9, 6, ['#d2c5a8', '#c3b597', '#dbcfb4', '#cbbd9f'], 0.05);
  for (let i = 0; i < 90; i++) {
    const x = -12 + ((i * 7.31) % 24), z = i % 3 ? 15 + ((i * 3.7) % 13) : 4 + ((i * 1.9) % 4), a = i * 1.7, r = 0.09 + 0.05 * Math.sin(i * 3);
    const q = (k: number, R: number): T3 => [x + Math.cos(a + k) * R, 0.08 + 0.02 * Math.sin(i + k), z - Math.sin(a + k) * R];
    g.lice([q(0, r * 1.7), q(1.6, r), q(3.14, r * 1.7), q(4.7, r)], ['#c8781f', '#e0a83a', '#a8501c', '#d98f28', '#8f4a1c'][i % 5]!);
  }
  yield;
  for (const x of [-7.9, 7.9]) kandelabar(g, x, 7.4, { h: 4.6, kugle: true, boja: '#2f3a34' });
  for (const [x, z] of [[-9.4, 4.4], [9.4, 4.4]] as const) {
    g.kutija(x, 0, z, 4, 0.4, 1.4, '#b7ac90', undefined, { bez: 'd', vrh: '#5a4632' });
    for (let k = 0; k < 4; k++) zbun(g, x - 1.4 + k * 0.95, z, 0.45, k % 2 ? ['#8a3a2a', '#c85a34', '#e8904a'] : ['#7a6a1f', '#d8a82f', '#f3d25a'], 3, 0.3);
  }
  klupa(g, 6.2, 17.2, Math.PI - 0.2);
  tablaMjesta(g, -4.6, 29);
}

function* pozadina(g: Gradja): Posao<void> {
  padina(g, { x: [-130, 130], z: -124, vrh: (x) => 33 + 8 * Math.sin(x * 0.03 + 1.4) + 2 * Math.sin(x * 0.09), magla: 0.6, gust: 0.011, s: 0.4, boje: ['#ffffff', '#efe0b8'], dubina: 24 });
  yield;
  // Kestenovi uz krila zgrade i preko ceste.
  for (const [x, z, h, s, daleko] of [[-13.4, 4.8, 9.4, 1, false], [13.6, 4.6, 9, 2, false], [-13.2, 21, 10.5, 3, false], [11.2, 23, 9.6, 5, false], [-24, 3, 10, 6, true], [24, 3, 10, 7, true]] as const) {
    drvo(g, mat(x, 0, z, h, s), { sjeme: s, deblo: '#5e4634', debljina: 0.034, daleko, boje: ['#ffffff', '#a88a5a'] });
    yield;
  }
}

export const UPRAVA_BANJA_LUKA: OpisDolaska = {
  paleta: ZLATNO, sat: 9, smjer: [-0.62, 0.5, 0.6], prozori: 0.1, oblacno: 0.3,
  slika: TEREN_BANJA_LUKA,
  natpisi: { tabla: { redovi: ['BOSNA I HERCEGOVINA', 'БОСНА И ХЕРЦЕГОВИНА'], veliki: [['GRAD BANJA LUKA', 36], ['ГРАД БАЊА ЛУКА', 36]] }, pravac: 'BANJA LUKA', mjesto: ['Banja Luka', 'Бања Лука'] },
  pod: POD,
  vrata: { boja: '#5e4230', kvaka: '#d8b25a' },
  pozadina,
  *zgrada(g) {
    yield* zgrada(g);
    yield;
    yield* okolina(g);
  },
  vozilo: vozniAutobus(-7.6, 11.4, { gore: '#f6f1e4', dolje: '#2f4f8a', pruga: '#c23a2f', krilo: '#274274', sjena: '#575450' }),
  zastave: [[-SR / 3, 6.3, 0.5, -1, 0.5, 2.6], [SR / 3, 6.3, 0.5, 1, 0.5, 2.6], [0, 19.9, -0.4, 1, 0, 3.6]],
  ljudi: [{ opis: LJUDI_BANJA_LUKA[0]!, x: 7.2, z: 6.8, vx: -0.8, vz: 0 }, { opis: LJUDI_BANJA_LUKA[1]!, x: -7.4, z: 5.6, vx: 0.85, vz: 0 }],
  put: [[-5.4, 3.0, 40], [-3.8, 2.9, 36], [1.7, 2.6, 23.5], [1.0, 2.5, 12.5], [0.1, 2.65, 5.4], [0, 2.7, 1.2]],
  cilj: [[-3.0, 8.2, 0], [-2.2, 7.8, 0], [0.2, 5.6, 0], [0, 3.6, 0], [0, 2.55, -2], [0, 2.45, -5]],
};
