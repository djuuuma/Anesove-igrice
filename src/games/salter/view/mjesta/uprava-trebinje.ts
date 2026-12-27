import type { Posao } from '../likovi/posao';
import { hex, kuca, type Gradja } from './gradja';
import { otvorUZidu, padina, ploce, ulica, vijenac, zbun } from './fasada';
import { POD_LISCEM } from './napolju';
import { drvo, mat } from './predmeti';
import { cetvorougao, hodnik, klupa, stepenice, tablaMjesta, tablaUprave, zidSUlazom, type OpisDolaska } from './uprava';
import { vozniAutobus } from './vozila';
import { JUZNO, LJUDI_TREBINJE, TEREN_TREBINJE } from './trebinje';

/**
 * Gradska uprava Trebinje (Vuka Karadžića 2), prema fotografijama zgrade na lokalnim portalima
 * (trebinjelive.info, herceg.tv, direkt-portal.com): dugačka zgrada od svijetlog kamena uz ulicu, visoki
 * tamni prozori u prizemlju, pilastri kroz dva sprata, balkoni na krajevima, podignut srednji dio s
 * jarbolom i klima-uređaji između prozora. Sunce na nju pada kroz drvored.
 */
const POD = 0.5;
const KAMEN = '#dcc9ac', SVIJETLO = '#eadcc4', TAMNO = '#b8a07e', BRAON = '#9a7a58';
const W = 27;

function* zgrada(g: Gradja): Posao<void> {
  const X = W / 2;
  g.kutija(0, 0, -7, W, 13.2, 14, KAMEN, undefined, { bez: 'dzgn' });
  // Donji dio je pod lišćem: na njemu igraju pjege sunca.
  g.sjaj = POD_LISCEM;
  zidSUlazom(g, -X, X, 0, 5.3, 0, KAMEN, POD);
  g.lice(cetvorougao(-X, 5.3, X, 13.2, 0), KAMEN);
  for (const s of [-1, 1]) {
    g.kutija(s * (X + 1.75) / 2, 0, 0.02, X - 1.75, 0.62, 0.14, '#a89a84', undefined, { bez: 'zd', vrh: '#bfb19a' });
    for (let i = 0; i < 6; i++) g.lice(cetvorougao(s > 0 ? 1.75 : -X, 1.1 + i * 0.66, s > 0 ? X : -1.75, 1.15 + i * 0.66, 0.012), TAMNO);
  }
  // Pilastri kroz dva gornja sprata.
  for (let i = 0; i < 10; i++) {
    const x = (i - 4.5) * 2.96;
    g.kutija(x, 5.75, 0.03, 0.62, 6.5, 0.14, SVIJETLO, undefined, { bez: 'zdg' });
    g.kutija(x, 12.05, 0.05, 0.8, 0.24, 0.2, '#f2e7d2', undefined, { bez: 'zd' });
    g.kutija(x, 5.6, 0.05, 0.76, 0.28, 0.2, '#f2e7d2', undefined, { bez: 'zd' });
  }
  g.sjaj = 0;
  yield;
  vijenac(g, -X, X, 5.2, 0, [[0.14, 0.1, SVIJETLO], [0.2, 0.24, '#f2e7d2']]);
  vijenac(g, -X, X, 12.3, 0, [[0.34, 0.12, SVIJETLO], [0.16, 0.3, BRAON], [0.2, 0.55, '#c9a57c'], [0.16, 0.66, BRAON]]);
  // Podignut srednji dio.
  g.kutija(0, 13.1, -1.6, 9.6, 1.5, 3.4, SVIJETLO, undefined, { bez: 'zd' });
  vijenac(g, -4.8, 4.8, 14.5, 0.1, [[0.18, 0.2, BRAON], [0.12, 0.1, '#c9a57c']]);
  for (const x of [-3, 0, 3]) g.kutija(x, 13.4, 0.12, 2, 0.8, 0.04, '#d3bf9e', undefined, { bez: 'zdg' });
  yield;
  const drvo1 = ['#3b2c22', '#6b5444'] as const;
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 2.96, sv = (i * 5) % 7 < 2 ? 0.55 : 0.12;
    if (i !== 4) otvorUZidu(g, x, 0.95, 1.85, 3.65, 0, { okvir: SVIJETLO, rub: 0.16, sjaj: sv, staklo: drvo1, sprosci: '#7a5a40' });
    otvorUZidu(g, x, 6.3, 1.22, 2.1, 0, { okvir: SVIJETLO, rub: 0.13, sjaj: sv, sprosci: '#8a6a4c', klupica: '#f2e7d2' });
    otvorUZidu(g, x, 9.6, 1.22, 1.9, 0, { okvir: SVIJETLO, rub: 0.13, sjaj: 0.15, sprosci: '#8a6a4c', klupica: '#f2e7d2' });
  }
  // Klima-uređaji, kao na fotografijama.
  for (const [x, y] of [[-7.4, 8.75], [-4.45, 5.95], [4.5, 8.75], [7.4, 9.0]] as const) {
    g.kutija(x, y, 0.32, 0.86, 0.58, 0.36, '#eceeed', undefined, { bez: 'z' });
    g.obrtno(0, 0, 0, [[0.22, 0, '#b9bfc2'], [0.19, 0.01, '#7f878c'], [0, 0.012, '#9aa2a6']], 9, mat(x - 0.1, y + 0.29, 0.505).multiply(QX));
  }
  yield;

  // Portal s gredom i konzolama.
  hodnik(g, POD);
  for (const s of [-1, 1]) {
    g.kutija(s * 1.6, 0, 0.1, 0.5, 3.4, 0.32, '#f2e7d2', undefined, { bez: 'zd' });
    g.kutija(s * 1.6, 3.0, 0.2, 0.38, 0.6, 0.5, SVIJETLO, undefined, { bez: 'z' });
  }
  g.kutija(0, POD + 2.5, 0.1, 3.3, 0.55, 0.3, SVIJETLO, undefined, { bez: 'z' });
  g.kutija(0, 3.55, 0.36, 4.1, 0.2, 0.8, '#f2e7d2', undefined, { bez: 'z' });
  g.kutija(0, 3.75, 0.3, 3.7, 0.16, 0.6, BRAON, undefined, { bez: 'zd' });
  otvorUZidu(g, 0, 4.05, 1.9, 0.9, 0, { okvir: SVIJETLO, rub: 0.12, sjaj: 0.6, sprosci: '#8a6a4c' });
  tablaUprave(g, 2.32, 2.05, 0.16);
  stepenice(g, POD, 0.1, 3.9, 3, '#b8ab94', '#d0c4ae', 0.36);
  // Balkoni na krajevima, s kamenom ogradom na stupićima.
  for (const s of [-1, 1]) {
    const x = s * 4 * 2.96;
    g.kutija(x, 5.3, 0.7, 2.9, 0.26, 1.4, SVIJETLO, undefined, { bez: 'z' });
    for (const k of [-1, 1]) g.kutija(x + k * 1.1, 4.72, 0.5, 0.3, 0.6, 0.9, TAMNO, undefined, { bez: 'z' });
    g.kutija(x, 6.3, 1.3, 2.96, 0.14, 0.24, '#f2e7d2', undefined, { bez: 'z' });
    for (let i = 0; i < 9; i++) g.obrtno(x - 1.3 + i * 0.325, 5.56, 1.3, [[0.06, 0, SVIJETLO], [0.1, 0.24, '#f2e7d2'], [0.05, 0.5, SVIJETLO], [0.08, 0.74, SVIJETLO]], 6, undefined, true);
  }
  yield;
  // Susjedi u nizu: bijela kuća s kamenim pločama desno, stare kamene kuće lijevo.
  g.kutija(W / 2 + 6.2, 0, -6, 12, 14.5, 12, '#ece9e2', undefined, { bez: 'dz' });
  for (let j = 0; j < 4; j++) for (const x of [W / 2 + 2, W / 2 + 5]) otvorUZidu(g, x, 1.6 + j * 3.3, 1.3, 1.5, 0, { okvir: '#cfc8ba', sjaj: 0.2, sprosci: '#8d9499' });
  kuca(g, { w: 11, h: 8.4, d: 11, zid: '#e4d8c0', krov: '#b5633f', k: 2.4, snijeg: 0, prozori: [4, 2], dimnjak: 0.2 }, mat(-W / 2 - 6, 0, -5.4));
  kuca(g, { w: 10, h: 7, d: 10, zid: '#d2c2a2', krov: '#a8562f', k: 2.4, snijeg: 0, prozori: [3, 2], dimnjak: -0.2 }, mat(-W / 2 - 17, 0, -5));
}
/** Okreni obrtno tijelo prema gledaocu. */
const QX = mat(0, 0, 0).makeRotationX(Math.PI / 2);

function* okolina(g: Gradja): Posao<void> {
  g.sjaj = POD_LISCEM;
  ulica(g, { plocnik: '#d2c7b2', cesta: '#7f7d7a', preko: '#d6ccb8' });
  ploce(g, -13, 13, 0.6, 8.4, 22, 7, ['#d9cfbb', '#cbbfa8', '#e0d7c5', '#d0c5af']);
  ploce(g, -12, 12, 14.7, 27, 16, 8, ['#d4cab6', '#c8bda6', '#ddd4c2', '#cec3ad'], 0.05);
  g.sjaj = 0;
  yield;
  for (const x of [-8.4, -4.9, 4.9, 8.4]) {
    // Kvadrat zemlje i kolac uz mlado stablo.
    g.lice([[x - 0.55, 0.04, 7.75], [x + 0.55, 0.04, 7.75], [x + 0.55, 0.04, 6.65], [x - 0.55, 0.04, 6.65]], '#7a6248');
    g.kutija(x + 0.28, 0, 7.3, 0.07, 2.2, 0.07, '#8a6a48', undefined, { bez: 'd' });
  }
  klupa(g, 6.6, 5.2, -0.1);
  klupa(g, -6.7, 5.0, 0.1);
  tablaMjesta(g, -4.3, 25);
  for (const x of [-9.5, 6.4]) {
    g.kutija(x, 0, 20.5, 2.6, 0.55, 1.1, '#cfc2a8', undefined, { bez: 'd', vrh: '#6d5640' });
    zbun(g, x, 20.5, 0.8, ['#47663a', '#6b8c48', '#93ab5a'], 5, 0.4);
  }
}

function* pozadina(g: Gradja): Posao<void> {
  // Leotar: go, kamenit greben iznad krovova.
  padina(g, { x: [-120, 120], z: -112, vrh: (x) => 62 + 9 * Math.sin(x * 0.035 + 2.2) + 3 * Math.sin(x * 0.1), magla: 0.42, gust: 0.011, s: 0.4, boje: ['#ffffff', '#efe6d2'], dubina: 26 });
  yield;
  // Drvored uz pločnik i dvije velike krošnje preko ceste, zbog kojih svjetlo pada u pjegama.
  for (const [x, z, h, s] of [[-8.4, 7.2, 5.4, 1], [-4.9, 7.2, 4.9, 2], [4.9, 7.2, 5.2, 3], [8.4, 7.2, 5.5, 4]] as const) {
    drvo(g, mat(x, 0, z, h, s), { sjeme: s, deblo: '#8a7a62', debljina: 0.024, krosnje: [[0, 0.74, 0, 0.27], [-0.13, 0.62, 0.05, 0.19], [0.14, 0.63, 0.02, 0.19]], boje: ['#ffffff', '#93a06c'] });
    yield;
  }
  for (const [x, z, h, s] of [[-12.6, 19, 11.5, 5], [11.4, 18, 11, 6]] as const) {
    drvo(g, mat(x, 0, z, h, s), { sjeme: s, deblo: '#c9c2a4', debljina: 0.05, boje: ['#ffffff', '#8a9862'] });
    yield;
  }
}

export const UPRAVA_TREBINJE: OpisDolaska = {
  paleta: JUZNO, sat: 10, smjer: [-0.5, 0.66, 0.58], prozori: 0, oblacno: 0.18,
  boji(u) {
    // Pod lišćem je hladovina, pa je ambijent malo topliji nego na trgu.
    u.uTlo.value.lerp(hex('#c9b488'), 0.3);
  },
  slika: TEREN_TREBINJE,
  natpisi: { tabla: { redovi: ['BOSNA I HERCEGOVINA', 'БОСНА И ХЕРЦЕГОВИНА'], veliki: [['GRAD TREBINJE', 38], ['ГРАД ТРЕБИЊЕ', 38]] }, pravac: 'TREBINJE', mjesto: ['Trebinje', 'Требиње'] },
  pod: POD,
  vrata: { boja: '#5e4230', kvaka: '#d8b25a' },
  pozadina,
  *zgrada(g) {
    yield* zgrada(g);
    yield;
    yield* okolina(g);
  },
  vozilo: vozniAutobus(-7.4, 11.4, { gore: '#f4efe2', dolje: '#a8402f', pruga: '#e6c88c', krilo: '#8a3426', sjena: '#5a5854' }),
  zastave: [[-2.3, 4.0, 0.5, -1, 0.5, 2.6], [2.3, 4.0, 0.5, 1, 0.5, 2.6], [0, 14.6, -1.6, 1, 0, 3.4]],
  ljudi: [{ opis: LJUDI_TREBINJE[0]!, x: 6.6, z: 5.8, vx: -0.8, vz: 0 }, { opis: LJUDI_TREBINJE[1]!, x: -6.8, z: 4.4, vx: 0.7, vz: 0 }],
  put: [[-4.6, 2.7, 34], [-3.2, 2.6, 30.5], [1.5, 2.4, 21], [1.0, 2.1, 11.5], [0.1, 2.05, 5], [0, 2.1, 1.2]],
  cilj: [[-3.4, 6.2, 0], [-2.4, 6.0, 0], [0.2, 4.6, 0], [0, 2.9, 0], [0, 1.95, -2], [0, 1.85, -5]],
};
