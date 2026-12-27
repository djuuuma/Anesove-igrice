import * as THREE from 'three';
import type { MjestoId } from '../../ugovor';
import { smreka, type Gradja } from './gradja';
import { NA_VALU, VODA } from './napolju';
import { dajakas, dajakCamac, golub, liscar, mat, sebilj } from './predmeti';
import { crkva } from './vares';

/**
 * Šest maketa za mapu. Svaka stoji na okrugloj ploči poluprečnika oko 0,5 i ima jedan znak po kojem se
 * mjesto prepoznaje bez natpisa: crkva s dva zvonika u snijegu, trouglasto brdo, suncobran i jedrilica,
 * kameni most, dajak čamac i Sebilj.
 */
type T = [number, number, number];
export const MAKETA_R = 0.52;
/** Visina makete iznad ploče: iznad toga okvir vješa natpis. */
export const VISINA: Readonly<Record<MjestoId, number>> = { vares: 0.92, visoko: 0.74, neum: 0.84, trebinje: 0.66, 'banja-luka': 0.74, sarajevo: 0.86 };

/** Tokarena drvena ploča s mesinganim obručem koji svijetli kad je mjesto otvoreno. */
function postolje(g: Gradja, vrh: string, rub: string) {
  const R = MAKETA_R;
  g.obrtno(0, 0, 0, [[R * 1.1, -0.17, '#4a2f1d'], [R * 1.12, -0.12, '#6d482c'], [R * 1.04, -0.08, '#7d5433']], 28, undefined, true);
  g.sjaj = 3;
  g.obrtno(0, 0, 0, [[R * 1.05, -0.085, '#b98a3a'], [R * 1.05, -0.03, '#d9a94e']], 28, undefined, true);
  g.sjaj = 0;
  g.obrtno(0, 0, 0, [[R * 1.05, -0.03, rub], [R, 0, rub]], 28, undefined, true);
  g.obrtno(0, 0, 0, [[R, 0, rub], [0, 0.001, vrh]], 28);
}

/** Kućica s krovom na dvije vode: širina 1. */
function kucica(g: Gradja, m: THREE.Matrix4, zid: string, krov: string) {
  g.kutija(0, 0, 0, 1, 0.62, 0.8, zid, m, { bez: 'dg' });
  g.lice([[-0.5, 0.62, 0.4], [-0.5, 1.02, 0], [-0.5, 0.62, -0.4]].reverse() as T[], zid, m);
  g.lice([[0.5, 0.62, 0.4], [0.5, 0.62, -0.4], [0.5, 1.02, 0]], zid, m);
  g.lice([[-0.6, 0.56, 0.5], [0.6, 0.56, 0.5], [0.6, 1.06, 0], [-0.6, 1.06, 0]], krov, m);
  g.lice([[0.6, 0.56, -0.5], [-0.6, 0.56, -0.5], [-0.6, 1.06, 0], [0.6, 1.06, 0]], krov, m);
  g.sjaj = 1;
  for (const x of [-0.25, 0.22]) g.lice([[x - 0.1, 0.2, 0.41], [x + 0.1, 0.2, 0.41], [x + 0.1, 0.46, 0.41], [x - 0.1, 0.46, 0.41]], '#46586a', m);
  g.sjaj = 0;
}

function vares(g: Gradja) {
  postolje(g, '#f4f8fb', '#d5e1ec');
  // Snježno brdo iza crkve.
  g.obrtno(-0.12, 0, -0.17, [[0.36, 0, '#c9d8e6'], [0.24, 0.2, '#e6eef5'], [0.1, 0.42, '#f6fafc'], [0, 0.5, '#ffffff']], 11, undefined, true);
  crkva(g, mat(0.05, 0, 0.1, 0.205, -0.25), 0);
  const sm: readonly (readonly [number, number, number, number])[] = [[-0.36, 0, 0.06, 0.34], [-0.27, 0, 0.29, 0.24], [0.4, 0, -0.1, 0.36], [0.36, 0, 0.2, 0.22], [-0.33, 0.1, -0.16, 0.26], [0.13, 0.08, -0.34, 0.3], [-0.02, 0.24, -0.27, 0.2], [-0.2, 0.28, -0.2, 0.18]];
  sm.forEach(([x, y, z, h], i) => smreka(g, x, y - 0.02, z, h, 0.3, i * 1.3, 3, 6, 0.6));
}

function visoko(g: Gradja) {
  postolje(g, '#8aa653', '#7a9446');
  // Pravilno trouglasto brdo: dvije vidljive strane, jedna na suncu, jedna u sjeni.
  const h = 0.7, r = 0.5;
  const vrh: T = [0, h, -0.06];
  const u = (a: number): T => [Math.sin(a) * r, 0, -0.06 + Math.cos(a) * r];
  const mijesaj = (a: T, b: T, t: number): T => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const okret = 0.62;
  for (let k = 0; k < 4; k++) {
    const a = u(okret + (k * Math.PI) / 2), b = u(okret + ((k + 1) * Math.PI) / 2);
    const boje = ['#4f7d3c', '#5b8a43', '#6f9a4c', '#8fae5c', '#a9bd72'];
    for (let q = 0; q < 5; q++) {
      const t0 = q / 5, t1 = (q + 1) / 5;
      if (q === 4) g.lice([mijesaj(a, vrh, t0), mijesaj(b, vrh, t0), vrh], boje[q]!);
      else g.lice([mijesaj(a, vrh, t0), mijesaj(b, vrh, t0), mijesaj(b, vrh, t1), mijesaj(a, vrh, t1)], boje[q]!);
    }
    // Šuma po strani, prorijeđena prema vrhu.
    for (let q = 0; q < 13; q++) {
      const t = 0.06 + 0.74 * ((q * 0.618) % 1), s = 0.1 + 0.8 * ((q * 0.377 + k * 0.2) % 1);
      const p = mijesaj(mijesaj(a, vrh, t), mijesaj(b, vrh, t), s);
      smreka(g, p[0], p[1] - 0.01, p[2], 0.085, 0.36, q * 1.7 + k, 2, 5, 0);
    }
  }
  kucica(g, mat(-0.3, 0, 0.36, 0.13, 0.3), '#efe6d2', '#a8442f');
  kucica(g, mat(-0.1, 0, 0.43, 0.12, -0.1), '#e8d2a4', '#94392a');
  kucica(g, mat(0.37, 0, 0.29, 0.12, -0.5), '#f0ead9', '#a8442f');
}

function neum(g: Gradja) {
  postolje(g, '#ecd6a4', '#d9bd85');
  // More preko polovine ploče, s pjenom uz pijesak.
  const R = MAKETA_R * 1.005, od = 0.62, do_ = 4.05;
  const luk = (r: number, n = 16) => Array.from({ length: n + 1 }, (_, k): T => {
    const a = od + ((do_ - od) * k) / n;
    return [Math.sin(a) * r, 0, Math.cos(a) * r];
  });
  const rubovi = luk(R);
  const a = rubovi[0]!, b = rubovi[rubovi.length - 1]!;
  const obala = (t: number, uv: number, y: number): T => [b[0] + (a[0] - b[0]) * t + uv, y, b[2] + (a[2] - b[2]) * t + 0.06 * Math.sin(t * 9) - uv * 0.4];
  for (let k = 0; k < 16; k++) g.lice([obala(k / 16, -0.035, 0.012), obala((k + 1) / 16, -0.035, 0.012), obala((k + 1) / 16, 0.02, 0.013), obala(k / 16, 0.02, 0.013)], '#fbfaf2');
  g.sjaj = VODA;
  const m: T[] = [];
  for (let k = 0; k <= 12; k++) m.push(obala(k / 12, 0, 0.022));
  g.lice([...m, ...rubovi.slice(1, -1).map(([x, , z]): T => [x, 0.022, z])], [...m.map(() => '#5cc4c0'), ...rubovi.slice(1, -1).map(() => '#1f7fa6')]);
  g.sjaj = 0;
  // Suncobran.
  const S = mat(-0.17, 0, 0.12, 1, 0.2).multiply(new THREE.Matrix4().makeRotationZ(0.16));
  g.obrtno(0, 0, 0, [[0.014, 0, '#e9e4d8'], [0.014, 0.6, '#e9e4d8']], 5, S, true);
  const n = 10, r = 0.31;
  for (let k = 0; k < n; k++) {
    const q = (i: number, f: number, y: number): T => [Math.sin((i / n) * Math.PI * 2) * r * f, y, Math.cos((i / n) * Math.PI * 2) * r * f];
    const c = k % 2 ? '#f7f3e8' : '#d8402f';
    g.lice([q(k, 1, 0.5), q(k + 1, 1, 0.5), q(k + 1, 0.62, 0.62), q(k, 0.62, 0.62)], c, S);
    g.lice([q(k, 0.62, 0.62), q(k + 1, 0.62, 0.62), [0, 0.68, 0]], c, S);
    g.lice([q(k + 1, 1, 0.5), q(k, 1, 0.5), [0, 0.6, 0]], '#8f3024', S);
  }
  // Ležaljka i peškir.
  g.kutija(-0.2, 0.05, 0.24, 0.3, 0.025, 0.12, '#3f78a8', mat(0, 0, 0, 1, 0.15));
  g.lice([[-0.34, 0.075, 0.18], [-0.34, 0.075, 0.3], [-0.42, 0.17, 0.3], [-0.42, 0.17, 0.18]].reverse() as T[], '#4f8cbc', mat(0, 0, 0, 1, 0.15));
  // Jedrilica.
  g.mice(NA_VALU, 0.24, 0.02, -0.14, 0.3, () => {
    const J = mat(0.24, 0.02, -0.14, 1, 0.5);
    g.lice([[-0.14, 0.07, 0.05], [-0.1, 0, 0.02], [0.1, 0, 0.02], [0.17, 0.07, 0.05]], '#ffffff', J);
    g.lice([[0.17, 0.07, -0.05], [0.1, 0, -0.02], [-0.1, 0, -0.02], [-0.14, 0.07, -0.05]], '#e3e0d6', J);
    g.lice([[-0.14, 0.07, 0.05], [0.17, 0.07, 0.05], [0.17, 0.07, -0.05], [-0.14, 0.07, -0.05]], '#9a6a3c', J);
    g.kutija(0, 0.06, 0, 0.012, 0.46, 0.012, '#7a5a3a', J);
    for (const z of [0.004, -0.004]) {
      const d: T[] = [[-0.015, 0.1, z], [-0.015, 0.5, z], [-0.16, 0.12, z]], p: T[] = [[0.015, 0.1, z], [0.17, 0.12, z], [0.015, 0.46, z]];
      g.lice(z > 0 ? d : [...d].reverse(), '#ffffff', J);
      g.lice(z > 0 ? p : [...p].reverse(), '#f0ede2', J);
    }
  });
}

function trebinje(g: Gradja) {
  postolje(g, '#b9ad78', '#a39a66');
  const R = MAKETA_R;
  // Trebišnjica teče prema gledaocu, ispod mosta.
  g.sjaj = VODA * 0.8;
  g.lice([[-0.3, 0.012, 0.425], [0.3, 0.012, 0.425], [0.33, 0.012, 0], [0.24, 0.012, -0.46], [-0.24, 0.012, -0.46], [-0.33, 0.012, 0]], ['#3f9fa0', '#3f9fa0', '#2f8791', '#2f8791', '#2f8791', '#2f8791']);
  g.sjaj = 0;
  // Arslanagića most: dva velika luka, mali otvor između i blago podignuta sredina.
  const kamen = ['#d8ccb0', '#c9bc9d', '#e0d6bd'];
  const M = mat(0, 0, 0.05, 1, 0.1);
  const L = R * 0.97, n = 26;
  const gornji = (x: number) => 0.34 - 0.36 * x * x;
  const donji = (x: number) => {
    for (const [c, r] of [[-0.185, 0.155], [0.185, 0.155]] as const) if (Math.abs(x - c) < r) return Math.sqrt(1 - ((x - c) / r) ** 2) * 0.235;
    return 0;
  };
  for (let k = 0; k < n; k++) {
    const a = -L + (2 * L * k) / n, b = -L + (2 * L * (k + 1)) / n;
    for (const s of [1, -1]) {
      const z = 0.09 * s;
      const q: T[] = [[a, donji(a), z], [b, donji(b), z], [b, gornji(b), z], [a, gornji(a), z]];
      g.lice(s > 0 ? q : q.reverse(), kamen[k % 3]!, M);
      const o: T[] = [[a, gornji(a), z * 1.12], [b, gornji(b), z * 1.12], [b, gornji(b) + 0.045, z * 1.12], [a, gornji(a) + 0.045, z * 1.12]];
      g.lice(s > 0 ? o : o.reverse(), '#ede4cc', M);
    }
    g.lice([[a, gornji(a) + 0.045, 0.1], [b, gornji(b) + 0.045, 0.1], [b, gornji(b) + 0.045, -0.1], [a, gornji(a) + 0.045, -0.1]], '#f2ead4', M);
    if (donji(a) > 0 || donji(b) > 0) g.lice([[a, donji(a), -0.09], [b, donji(b), -0.09], [b, donji(b), 0.09], [a, donji(a), 0.09]], '#8f866f', M);
  }
  // Otvor u sredini, iznad stuba.
  g.obrtno(0, 0, 0, [[0.045, 0, '#5d5748'], [0, 0.001, '#5d5748']], 10, M.clone().multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0.2, 0.094)));
  liscar(g, -0.36, 0, -0.22, 0.52, ['#4a6f2e', '#6d933c', '#9db654'], 1);
  liscar(g, 0.37, 0, -0.2, 0.46, ['#4a6f2e', '#6d933c', '#9db654'], 4);
  // Čempres.
  g.obrtno(0.41, 0, 0.2, [[0.03, 0, '#2f4f2c'], [0.05, 0.1, '#35592f'], [0.035, 0.26, '#41683a'], [0, 0.38, '#527a45']], 7, undefined, true);
}

function banjaLuka(g: Gradja) {
  postolje(g, '#7d9a4c', '#6b8a40');
  g.sjaj = VODA;
  g.lice([[-0.42, 0.012, 0.3], [-0.25, 0.012, 0.455], [0.25, 0.012, 0.455], [0.42, 0.012, 0.3], [0.518, 0.012, 0], [0.48, 0.012, -0.14], [0, 0.012, -0.06], [-0.48, 0.012, -0.14], [-0.518, 0.012, 0]], '#2f9a80');
  g.sjaj = 0;
  // Zid Kastela uz vodu.
  const k = ['#cdbf9f', '#bdae8d', '#d8ccb0'];
  for (let i = 0; i < 9; i++) {
    g.kutija(-0.4 + i * 0.1, 0, -0.2 - 0.02 * Math.abs(i - 4), 0.1, 0.16, 0.06, k[i % 3]!);
    if (i % 2 === 0) g.kutija(-0.4 + i * 0.1, 0.16, -0.18 - 0.02 * Math.abs(i - 4), 0.05, 0.035, 0.04, k[(i + 1) % 3]!);
  }
  g.obrtno(0.26, 0, -0.29, [[0.115, 0, '#c4b594'], [0.105, 0.3, '#d8ccb0'], [0.125, 0.31, '#bdae8d'], [0.125, 0.35, '#cdbf9f'], [0.14, 0.35, '#8a4432'], [0, 0.52, '#b5583f']], 10);
  liscar(g, -0.27, 0, -0.33, 0.44, ['#5d6a2a', '#a07a2c', '#d0a040'], 2);
  liscar(g, 0.0, 0, -0.4, 0.38, ['#4f6a2a', '#7f8a34', '#b59c42'], 5);
  g.mice(NA_VALU, 0, 0.02, 0.15, 0.6, () => {
    const C = mat(0.02, 0.012, 0.16, 0.92, 0.2);
    dajakCamac(g, C);
    dajakas(g, C.clone().multiply(mat(-0.27, 0.035, 0, 0.47)));
  });
}

function sarajevo(g: Gradja) {
  postolje(g, '#c9bfae', '#b3a996');
  // Kaldrma.
  for (let i = 0; i < 40; i++) {
    const a = i * 2.4, r = 0.1 + 0.38 * Math.sqrt((i + 0.5) / 40);
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    g.lice([[x - 0.035, 0.004, z + 0.025], [x + 0.035, 0.004, z + 0.025], [x + 0.035, 0.004, z - 0.025], [x - 0.035, 0.004, z - 0.025]], i % 3 ? '#b9ae9b' : '#d6cdbd');
  }
  sebilj(g, mat(0, 0, 0, 1, Math.PI / 8));
  for (const [x, z, r] of [[-0.35, 0.28, 0.4], [-0.24, 0.38, 2.2], [0.36, 0.3, -0.6], [0.2, 0.42, 1], [0.44, 0.05, 2.6]] as const) golub(g, mat(x, 0.012, z, 1, r));
}

const GRADI: Readonly<Record<MjestoId, (g: Gradja) => void>> = { vares, visoko, neum, trebinje, 'banja-luka': banjaLuka, sarajevo };
export const napraviMaketu = (g: Gradja, m: MjestoId) => GRADI[m](g);

/** Crvena igla iznad mjesta u kojem je igrač. */
export function igla(g: Gradja) {
  const c = '#c8281f', s = '#ff8a72';
  g.obrtno(0, 0, 0, [[0, 0, '#7a120d'], [0.035, 0.1, c], [0.085, 0.2, c], [0.105, 0.275, c], [0.092, 0.345, '#df4334'], [0.05, 0.395, s], [0, 0.41, s]], 16, undefined, true);
  g.obrtno(0, 0, 0, [[0.045, 0, '#fff6e6'], [0, 0.012, '#ffffff']], 12, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0.275, 0.1), true);
}
