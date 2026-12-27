import * as THREE from 'three';
import { RASPORED, type MjestoId } from '../../ugovor';
import { izGeometrije, type Gradnja, type Oblik } from '../gradnja';
import type { Vrsta } from '../materijali';
import { M, okvirSlike } from '../predmeti';
import type { Izgled } from './izgledi';
import type { Rupa } from './zidovi';

/**
 * Po čemu se svako mjesto pozna i kad se ulica ne vidi: oblik prozora, stubovi uz pult, ono što visi s
 * grede i ono što je na zidu. Sve ide u zajedničke mreže sobe, pa ne dodaje nijedan poziv crtanja.
 */
type Zavicajno = Exclude<MjestoId, 'vares'>;

const { PROZOR: P, PULT_Z } = RASPORED;
const PI = Math.PI;

/** Ravni likovi iz tačaka (x, y) debljine `d`, licem prema +z. */
function ploca(t: readonly (readonly [number, number])[], d = 0.12): Oblik {
  const s = new THREE.Shape(t.map(([x, y]) => new THREE.Vector2(x, y)));
  return izGeometrije(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }));
}

/** Zid iznad luka: ono što od pravougaonog otvora ostane oko elipse poluosa `a` i `b` sa sredinom (0, 0). */
function iznadLuka(a: number, b: number, d: number, n = 16): Oblik {
  const t: [number, number][] = [[-a, 0]];
  for (let i = 0; i <= n; i++) {
    const u = PI - (i / n) * PI;
    t.push([Math.cos(u) * a * 0.999, Math.sin(u) * b]);
  }
  t.push([a, 0], [a, b + 0.35], [-a, b + 0.35]);
  return ploca(t.slice(1), d);
}

/** Kamenovi luka, naizmjenično u bojama `b`. */
function kamenLuka(g: Gradnja, v: Vrsta, x: number, y: number, z: number, a: number, b: number, n: number, sir: number, boje: readonly string[], d = 0.5) {
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n) * PI;
    const cx = Math.cos(u) * (a + sir / 2);
    const cy = Math.sin(u) * (b + sir / 2);
    const nag = Math.atan2(Math.cos(u) / a, Math.sin(u) / b);
    const duz = (PI * (a + b + sir)) / 2 / n;
    g.kut(v, duz * 1.04, sir, d, x + cx, y + cy, z, { boja: boje[i % boje.length], rz: -nag, tama: 0.1, baca: false, ivica: 0.03 });
  }
}

/** Dio okvira prozora iznad visine `y0`; vraća visinu glavne prečke. */
export function gornjiDioProzora(g: Gradnja, mjesto: Zavicajno, r: Rupa, i: Izgled): number {
  const z = P.z + 0.2;
  const sx = (r.x0 + r.x1) / 2;
  const w = r.x1 - r.x0;
  const op = { boja: i.okvir, ivica: 0.05, baca: false } as const;
  const precka = r.y0 + (r.y1 - r.y0) * 0.66;
  if (mjesto === 'visoko') {
    // Pendžer: drvena rešetka sitnih okana, kao na staroj bosanskoj kući.
    for (let k = 1; k < 4; k++) for (const s of [-1, 1]) g.kut('sjaj', 0.12, r.y1 - precka, 0.16, sx + s * (k * w) / 8, (r.y1 + precka) / 2, z, op);
    for (let k = 1; k < 3; k++) g.kut('sjaj', w, 0.12, 0.16, sx, precka + ((r.y1 - precka) * k) / 3, z, op);
    // Rezbaren nadvratnik.
    g.kut(i.drvo[0], w + 2, 0.7, 0.5, sx, r.y1 + 0.5, z + 0.25, { boja: i.drvo[1], baca: false });
    return precka;
  }
  if (mjesto === 'trebinje') {
    const b = 2.5;
    const y = r.y1 - b;
    g.stavi('mat', iznadLuka(w / 2, b, 0.5), sx, y, P.z - 0.05, { boja: '#cbb78f', tama: 0, baca: false });
    kamenLuka(g, 'mat', sx, y, z + 0.1, w / 2 - 0.1, b - 0.06, 13, 0.85, ['#e6d7b4', '#d5c29a', '#ddcba6']);
    // Zelene škure sa žaluzinama, širom otvorene.
    for (const s of [-1, 1])
      g.na(sx + s * (w / 2 + 1.25), (r.y0 + y) / 2 + 0.6, z + 0.5, s * -0.16, () => {
        const h = y - r.y0 + 1.6;
        g.kut('sat', 2.1, h, 0.12, 0, 0, 0, { boja: '#2c4a30', tama: 0.15, baca: false });
        for (const q of [-1, 1]) g.kut('sat', 0.24, h + 0.1, 0.24, q * 0.98, 0, 0.05, { boja: '#3c6440', tama: 0.15, baca: false });
        for (const q of [-0.5, 0, 0.5]) g.kut('sat', 2.1, 0.24, 0.24, 0, q * h, 0.05, { boja: '#3c6440', tama: 0, baca: false });
        for (let k = 0; k < 13; k++) g.ravan('sat', 1.75, 0.34, 0, -h / 2 + ((k + 0.6) * h) / 13, 0.14, { boja: k % 2 ? '#40704a' : '#386341', rx: -0.55, tama: 0.4 });
        g.valj('metal', 0.05, 0.05, 0.5, s * -0.8, -h * 0.2, 0.24, { boja: '#231d1a', tama: 0, baca: false }, 6);
      });
    return y;
  }
  if (mjesto === 'banja-luka') {
    // Banska uprava: širok luk, u njemu lepeza od pet polja.
    const b = 2.75;
    const y = r.y1 - b;
    g.stavi('mat', iznadLuka(w / 2, b, 0.4), sx, y, P.z, { boja: '#e6be70', tama: 0, baca: false });
    kamenLuka(g, 'sjaj', sx, y, z + 0.1, w / 2 - 0.12, b - 0.06, 15, 0.5, [i.okvir], 0.55);
    g.kut('sjaj', 0.9, 1.3, 0.8, sx, r.y1 + 0.15, z + 0.2, { boja: '#ffffff', baca: false });
    for (const u of [0.72, 1.28, PI - 1.28, PI - 0.72]) {
      const q = Math.hypot(Math.cos(u) * (w / 2), Math.sin(u) * b);
      g.kut('sjaj', q, 0.14, 0.2, sx + (Math.cos(u) * w) / 4, y + (Math.sin(u) * b) / 2, z, { ...op, rz: Math.atan2(Math.sin(u) * b, (Math.cos(u) * w) / 2) });
    }
    kamenLuka(g, 'sjaj', sx, y, z, 1.5, 0.95, 9, 0.16, [i.okvir], 0.24);
    return y;
  }
  if (mjesto === 'sarajevo') {
    // Dva luka na stubu, kamen u prugama kao na Vijećnici; stakla u boji su u `Vitraz`.
    const a = w / 4;
    const y = r.y1 - a;
    for (const s of [-1, 1]) {
      const x = sx + s * a;
      g.stavi('mat', iznadLuka(a, a, 0.5), x, y, P.z, { boja: '#d8b47c', tama: 0, baca: false });
      kamenLuka(g, 'mat', x, y, z + 0.12, a - 0.5, a - 0.5, 11, 0.56, ['#f0e4ca', '#a8472f'], 0.5);
      kamenLuka(g, 'metal', x, y, z, 0.7, 0.7, 9, 0.1, [M.mesing], 0.14);
      for (const u of [0.52, 1.05, PI / 2, PI - 1.05, PI - 0.52]) g.kut('metal', a - 1.2, 0.08, 0.12, x + Math.cos(u) * (a + 0.2) * 0.5, y + Math.sin(u) * (a + 0.2) * 0.5, z, { boja: M.mesing, rz: u, tama: 0, baca: false });
    }
    return y;
  }
  return precka;
}

/** Srednji stub prozora: letva, a u Sarajevu mermerni stub s kapitelom. */
export function srednjiStub(g: Gradnja, mjesto: Zavicajno, r: Rupa, precka: number, i: Izgled): boolean {
  if (mjesto !== 'sarajevo') return false;
  const x = (r.x0 + r.x1) / 2;
  const h = precka - r.y0;
  g.tokOstro('sjaj', [[0.42, 0], [0.42, 0.3], [0.27, 0.42], [0.24, h - 0.75], [0.3, h - 0.66], [0.5, h - 0.1], [0.52, h + 0.05]], x, r.y0, P.z + 0.35, { boja: '#efe6d4', tama: 0.1, baca: false }, 14);
  g.obruc('metal', 0.29, 0.06, x, precka - 0.72, P.z + 0.35, { boja: i.metal, rx: PI / 2, tama: 0 }, 14, 5);
  return true;
}

/** Stub uz otvor pregrade, od ploče stola do grede. `s` je strana (−1 lijevo, 1 desno). */
export function stub(g: Gradnja, vrsta: Izgled['stub'], s: number, nivo: number) {
  const x = s * 5.75;
  const z = PULT_Z;
  if (vrsta === 'stuk') {
    // Bijeli pilastar s ulošcima i zlatnim vijencem.
    g.kut('mat', 2.2, 14, 0.9, x, 6.4, z, { boja: '#d9a94f', ivica: 0.1 });
    g.kut('sat', 1.5, 13, 0.2, x - s * 0.2, 6.4, z + 0.45, { boja: '#f3ecda', ivica: 0.08 });
    for (const y of [2.6, 6.2]) {
      g.kut('sat', 0.92, 2.9, 0.08, x - s * 0.2, y, z + 0.56, { boja: '#dccfae', ivica: 0.04, tama: 0.1 });
      g.kut('sat', 0.66, 2.62, 0.08, x - s * 0.2, y, z + 0.6, { boja: '#f8f2e4', ivica: 0.03, tama: 0 });
    }
    g.kut('sat', 1.9, 0.6, 0.5, x - s * 0.2, 8.2, z + 0.5, { boja: '#f8f2e4', ivica: 0.12, tama: 0.1 });
    g.kut('metal', 1.94, 0.09, 0.54, x - s * 0.2, 7.86, z + 0.5, { boja: M.mesing, tama: 0, ivica: 0.02 });
    return;
  }
  // Klesani blokovi; u Sarajevu se smjenjuju svijetli i crveni.
  const boje = vrsta === 'pruge' ? (nivo ? ['#e8c78e', '#b2573a'] : ['#c4a87a', '#955440']) : nivo ? ['#dccba6', '#cbb78f', '#e4d5b2', '#d2bf98'] : ['#b5a688', '#a4957a', '#bfb092'];
  const h = vrsta === 'pruge' ? 0.92 : 1.12;
  for (let k = 0; k * h < 9.4; k++) {
    const uvuci = vrsta === 'kamen' ? (k % 2) * 0.12 : 0;
    g.kut('mat', 2.3 - uvuci, h - 0.05, 1.1, x + (s * uvuci) / 2, (k + 0.5) * h, z, { boja: boje[k % boje.length], ivica: vrsta === 'kamen' ? 0.1 : 0.06, tama: 0.12 });
  }
  g.kut('mat', 2, 9.4, 0.9, x, 4.7, z - 0.05, { boja: '#5a4630', tama: 0, baca: false });
}

/** Ono što visi s grede lijevo gore, ispred zida hodnika. */
/** Tačka oko koje se njiše ono što visi s grede. */
export const GREDA = { x: -3.45, y: 8.7, z: PULT_Z - 0.2 } as const;

/** Crta se u koordinatama sobe; njiše ga `Visi`. */
export function visiSGrede(g: Gradnja, mjesto: Zavicajno, nivo: number) {
  const { z } = GREDA;
  const kanap = (x: number, h: number) => g.valj('mat', 0.03, 0.03, h, x, 8.7 - h / 2, z, { boja: '#a8966c', tama: 0, baca: false }, 4);
  if (mjesto === 'visoko') {
    // Vijenac paprika i luka.
    kanap(-3.5, 1);
    for (let k = 0; k < 13; k++) {
      const y = 7.75 - (k >> 1) * 0.28;
      const s = k % 2 ? 1 : -1;
      g.tok('sjaj', [[0, -0.62], [0.09, -0.42], [0.15, -0.1], [0.1, 0.06], [0, 0.08]], -3.5 + s * 0.12, y, z + (k % 3) * 0.08, { boja: ['#a8231a', '#c23a1c', '#8c1c18'][k % 3], rz: s * (0.5 + (k % 4) * 0.12), tama: 0.2, baca: false }, 6, 1);
    }
    return;
  }
  if (mjesto === 'neum') {
    // Pojas za spasavanje na kanapu.
    kanap(-3.45, 0.7);
    g.na(-3.45, 7.15, z, 0.14, () => {
      g.obruc('sat', 0.66, 0.24, 0, 0, 0, { boja: '#f6f4ec', tama: 0.15 }, 26, 9);
      for (let k = 0; k < 4; k++) g.obruc('sat', 0.66, 0.255, 0, 0, 0, { boja: '#c4402c', rz: k * (PI / 2) + 0.5, tama: 0.1 }, 7, 9, 0.6);
      g.obruc('mat', 0.95, 0.03, 0, 0, 0.02, { boja: '#d9c9a0', tama: 0 }, 22, 4);
    }, 1, 0, 0.12);
    return;
  }
  if (mjesto === 'trebinje') {
    // Smokve i lovor na špagi.
    for (const [x, h, n] of [[-3.75, 1, 6], [-3.1, 0.55, 5]] as const) {
      kanap(x, h + 1.4);
      for (let k = 0; k < n; k++) {
        const y = 8.5 - h - k * 0.33;
        g.tok('mat', [[0, -0.2], [0.17, -0.14], [0.2, 0.02], [0.09, 0.15], [0, 0.2]], x + (k % 2 ? 0.05 : -0.05), y, z, { boja: k % 3 ? '#6d4226' : '#8a5a34', rz: (k % 2 ? 1 : -1) * 0.35, tama: 0.2, baca: false }, 8, 1);
        if (k < n - 1) g.stavi('mat', LIST, x, y - 0.1, z + 0.06, { boja: k % 2 ? '#5f7a3a' : '#4c6a34', rz: k * 2.2, s: 0.5, tama: 0, baca: false });
      }
    }
    return;
  }
  if (mjesto === 'banja-luka') {
    // Korpa s cvijećem: grad zelenila.
    for (const s of [-1, 0, 1]) g.valj('metal', 0.02, 0.02, 1.5, -3.45 + s * 0.28, 7.95, z + (s ? 0 : 0.3), { boja: M.mesing, rz: s * 0.36, tama: 0, baca: false }, 4);
    g.tok('mat', [[0, 6.45], [0.4, 6.55], [0.72, 7.05], [0.74, 7.2]], -3.45, 0, z, { boja: '#8a5a2c', tama: 0.3 }, 14, 2);
    for (let k = 0; k < 17; k++) {
      const a = k * 2.4;
      const q = 0.25 + (k % 5) * 0.12;
      g.stavi('mat', LIST, -3.45 + Math.sin(a) * q, 7.2 + (k % 3) * 0.12, z + Math.cos(a) * q, { boja: ['#5d7d38', '#7c9440', '#c98a22', '#a85a1e'][k % 4], ry: a, rx: 1 + (k % 3) * 0.5, s: 0.85, tama: 0, baca: false });
      if (k % 2) g.kugla('mat', 0.13, -3.45 + Math.sin(a) * q * 1.3, 7.34 + (k % 4) * 0.06, z + 0.1 + Math.cos(a) * q * 1.2, { boja: k % 4 === 1 ? '#c8401f' : '#f0ead6', tama: 0.2, baca: false }, 6);
    }
    return;
  }
  // Sarajevo: kovani fenjer sa staklima u boji.
  g.valj('metal', 0.025, 0.025, 1.1, -3.4, 8.3, z, { boja: M.mesing, tama: 0, baca: false }, 5);
  const m = { boja: nivo ? M.mesing : '#9a7a48', tama: 0 } as const;
  g.tokOstro('metal', [[0.06, 7.85], [0.16, 7.7], [0.5, 7.42], [0.56, 7.34]], -3.4, 0, z, m, 6);
  g.tokOstro('metal', [[0.5, 6.42], [0.42, 6.3], [0.14, 6.14], [0.05, 5.95], [0, 5.9]], -3.4, 0, z, m, 6);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * PI * 2 + PI / 6;
    g.valj('metal', 0.035, 0.035, 0.98, -3.4 + Math.sin(a) * 0.5, 6.88, z + Math.cos(a) * 0.5, { ...m, baca: false }, 5);
    const b = a + PI / 6;
    for (const [y, h, boja] of [[7.12, 0.42, k % 2 ? '#1f7d86' : '#c23a24'], [6.66, 0.44, k % 2 ? '#d98a1e' : '#2f7a4a']] as const)
      g.ravan('svijetli', 0.46, h, -3.4 + Math.sin(b) * 0.43, y, z + Math.cos(b) * 0.43, { boja: new THREE.Color(boja).multiplyScalar(1.15), ry: b });
  }
}

/** Sjaj oko fenjera u Sarajevu. */
export const odsjajFenjera = (g: Gradnja) => g.ravan('sjaji', 2.4, 2.4, -3.4, 6.9, GREDA.z + 0.6, { boja: '#8a3c14' });

/** List s vrhom, 4 trougla. */
const LIST: Oblik = {
  p: new Float32Array([0, 0, 0, -0.2, 0.3, 0.04, 0.2, 0.3, 0.04, 0, 0.3, -0.03, 0, 0.8, 0]),
  n: new Float32Array([0, 0, 1, -0.4, 0, 0.9, 0.4, 0, 0.9, 0, 0, 1, 0, 0.3, 0.9]),
  u: new Float32Array(10), i: new Uint32Array([0, 3, 1, 0, 2, 3, 1, 3, 4, 3, 2, 4]),
};

/** Na zidu lijevo od prozora, dok tu još nema registratora i projekata. */
export function naZidu(g: Gradnja, mjesto: Zavicajno) {
  const z = P.z + 0.1;
  if (mjesto === 'visoko') {
    // Ćilim s brdom u sredini i resama na dnu.
    g.na(-6, 5.2, z, 0, () => {
      g.slika('cilim', 250, 330, (c, w, h) => {
        c.fillStyle = '#7e2219';
        c.fillRect(0, 0, w, h);
        const red = (y: number, v: number, boje: readonly string[]) => {
          for (let i = -1; i < 11; i++) {
            c.fillStyle = boje[(i + 11) % boje.length]!;
            c.beginPath();
            c.moveTo(i * 25 + 2, y + v);
            c.lineTo(i * 25 + 23, y + v);
            c.lineTo(i * 25 + 12.5, y);
            c.fill();
          }
        };
        c.fillStyle = '#e6d3a6';
        for (const y of [10, 52, h - 58, h - 16]) c.fillRect(0, y, w, 5);
        red(18, 30, ['#2b2622', '#c98a34']);
        red(h - 50, 30, ['#c98a34', '#2b2622']);
        for (let i = 0; i < 4; i++) {
          const q = 1 - i * 0.24;
          c.fillStyle = ['#2b2622', '#c04a2c', '#e6d3a6', '#2f5a4c'][i]!;
          c.beginPath();
          c.moveTo(w / 2, h / 2 - 92 * q);
          c.lineTo(w / 2 + 104 * q, h / 2 + 84 * q);
          c.lineTo(w / 2 - 104 * q, h / 2 + 84 * q);
          c.fill();
        }
        c.fillStyle = '#c98a34';
        for (const [x, y] of [[34, 98], [216, 98], [34, 150], [216, 150]] as const) {
          c.save();
          c.translate(x, y);
          c.rotate(PI / 4);
          c.fillRect(-11, -11, 22, 22);
          c.fillStyle = '#2b2622';
          c.fillRect(-5, -5, 10, 10);
          c.restore();
          c.fillStyle = '#c98a34';
        }
        c.fillStyle = '#00000026';
        for (let y = 0; y < h; y += 3) c.fillRect(0, y, w, 1);
      }, 4.4, 5.8, 0, 0, 0.06, { tama: 0 });
      g.valj('orah', 0.11, 0.11, 5.2, 0, 2.98, 0.08, { rz: PI / 2, tama: 0, baca: false }, 8);
      for (const s of [-1, 1]) g.kugla('orah', 0.2, s * 2.65, 2.98, 0.08, { tama: 0, baca: false }, 8);
      for (let i = 0; i < 15; i++) g.ravan('mat', 0.1, 0.5, -2.1 + i * 0.3, -3.1, 0.06, { boja: '#e0d0aa', tama: 0 });
    });
    return;
  }
  if (mjesto === 'neum') {
    // Karta zaljeva u bijelom okviru i morska zvijezda na mreži.
    g.na(-6.1, 5.6, z, 0, () => {
      g.slika('zaljev', 280, 200, (c, w, h) => {
        c.fillStyle = '#6aa9c0';
        c.fillRect(0, 0, w, h);
        c.strokeStyle = '#ffffff50';
        c.lineWidth = 1.4;
        for (let i = 0; i < 9; i++) {
          c.beginPath();
          c.arc(96, 150, 24 + i * 25, 0, 7);
          c.stroke();
        }
        c.fillStyle = '#ead9a8';
        c.beginPath();
        c.moveTo(w, 0);
        c.lineTo(w, h);
        c.lineTo(196, h);
        c.bezierCurveTo(160, 176, 186, 150, 150, 130);
        c.bezierCurveTo(110, 108, 132, 74, 92, 52);
        c.bezierCurveTo(66, 38, 50, 20, 40, 0);
        c.fill();
        c.fillStyle = '#ead9a8';
        c.beginPath();
        c.moveTo(0, 34);
        c.bezierCurveTo(46, 66, 62, 110, 118, h);
        c.lineTo(70, h);
        c.bezierCurveTo(48, 140, 20, 110, 0, 96);
        c.fill();
        c.fillStyle = '#c4402c';
        c.beginPath();
        c.arc(158, 124, 7, 0, 7);
        c.fill();
        c.fillStyle = '#173a54';
        c.font = '700 25px Georgia,serif';
        c.fillText('NEUM', 172, 118);
        c.font = 'italic 14px Georgia,serif';
        c.fillText('20 km i kvit', 172, 138);
      }, 4.5, 3.2, 0, 0, 0.05, { tama: 0 });
      for (const s of [-1, 1]) {
        g.kut('sat', 4.9, 0.24, 0.18, 0, s * 1.7, 0.08, { boja: '#f6f4ec', tama: 0, baca: false });
        g.kut('sat', 0.24, 3.4, 0.18, s * 2.33, 0, 0.08, { boja: '#f6f4ec', tama: 0, baca: false });
      }
    });
    return;
  }
  if (mjesto === 'trebinje') {
    // Niša s demižanom i grožđem.
    g.na(-6, 4.4, z, 0, () => {
      g.stavi('mat', iznadLuka(1.75, 1.75, 0.3), 0, 1.6, 0, { boja: '#dccba6', tama: 0, baca: false });
      g.kut('mat', 3.5, 5, 0.04, 0, 0.85, 0.02, { boja: '#5a4a34', tama: 0.5, baca: false });
      for (const s of [-1, 1]) g.kut('mat', 0.5, 3.6, 0.5, s * 1.95, 0, 0.2, { boja: '#dccba6', baca: false });
      kamenLuka(g, 'mat', 0, 1.6, 0.3, 1.7, 1.7, 9, 0.5, ['#e6d7b4', '#d2bf98'], 0.4);
      g.kut('mat', 4.7, 0.36, 1.1, 0, -1.75, 0.4, { boja: '#e6d9b8', baca: false });
      g.tok('sjaj', [[0, -1.55], [0.85, -1.5], [1.05, -0.8], [0.9, 0], [0.4, 0.6], [0.2, 0.95], [0.26, 1.25]], -0.3, 0, 0.6, { boja: '#3f5a2c', tama: 0.4, baca: false }, 16, 2);
      g.tok('mat', [[0.88, -1.56], [1.1, -0.9], [1.04, -0.35]], -0.3, 0, 0.6, { boja: '#b08a4e', tama: 0.3, baca: false }, 16, 1);
      g.valj('mat', 0.17, 0.15, 0.36, -0.3, 1.32, 0.6, { boja: '#a8804c', tama: 0, baca: false }, 8);
      for (let k = 0; k < 15; k++) g.kugla('sjaj', 0.19, 1 + ((k * 7) % 5) * 0.14 - 0.24, -1.4 + ((k * 3) % 5) * 0.16, 0.6 + (k % 3) * 0.13, { boja: k % 3 ? '#4a1a3c' : '#5f2448', tama: 0.2, baca: false }, 6);
    });
    return;
  }
  if (mjesto === 'banja-luka') {
    // Dajak i veslo ukršteni preko pobjedničkog vijenca.
    g.na(-6, 5.4, z + 0.12, 0, () => {
      g.obruc('mat', 1.35, 0.26, 0, 0.1, 0, { boja: '#4f6d33', tama: 0.2 }, 22, 6);
      for (let k = 0; k < 18; k++) g.stavi('mat', LIST, Math.sin(k * 0.35) * 1.35, 0.1 + Math.cos(k * 0.35) * 1.35, 0.2, { boja: k % 3 ? '#688a3c' : '#c08a26', rz: -k * 0.35 + (k % 2 ? 0.7 : 2.3), s: 0.95, tama: 0, baca: false });
      for (const s of [-1, 1])
        g.na(0, 0, 0.3 + s * 0.07, 0, () => {
          g.valj('orah', 0.1, 0.1, 6.4, 0, 0, 0, { boja: '#ffd8a8', tama: 0, baca: false }, 8);
          if (s < 0) g.kut('orah', 0.86, 2, 0.12, 0, 3.2, 0, { boja: '#ffd8a8', ivica: 0.05, tama: 0, baca: false });
          else for (const q of [-1, 1]) g.kut('metal', 0.09, 0.62, 0.12, q * 0.11, 3.4, 0, { boja: '#6a6660', rz: q * -0.22, tama: 0, baca: false });
          g.kut('sat', 0.88, 0.5, 0.13, 0, s < 0 ? 3.5 : -3.05, 0, { boja: s < 0 ? '#1c5a68' : '#a8391f', tama: 0, baca: false, s: s < 0 ? 1 : [0.28, 1, 1.7] });
        }, 1, 0, s * 0.72);
    });
    return;
  }
  // Sarajevo: slika konjskog tramvaja u zlatnom okviru.
  g.na(-6, 5.5, z, 0, () => {
    g.slika('tramvaj', 290, 200, (c, w, h) => {
      const n = c.createLinearGradient(0, 0, 0, h);
      n.addColorStop(0, '#e9d9b0');
      n.addColorStop(1, '#c9a873');
      c.fillStyle = n;
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#a98a5c';
      for (const [x, y, a, b] of [[0, 62, 52, 90], [58, 48, 40, 104], [204, 54, 46, 98], [256, 66, 40, 86]] as const) c.fillRect(x, y, a, b);
      c.beginPath();
      c.arc(142, 88, 34, PI, 0);
      c.fill();
      c.fillRect(108, 88, 68, 66);
      c.fillRect(186, 18, 9, 136);
      c.beginPath();
      c.moveTo(183, 20);
      c.lineTo(190.5, -2);
      c.lineTo(198, 20);
      c.fill();
      c.fillStyle = '#8a7048';
      c.fillRect(0, 152, w, 48);
      c.fillStyle = '#5a4326';
      c.fillRect(0, 172, w, 3);
      c.fillRect(0, 182, w, 3);
      // Kola.
      c.fillStyle = '#7a2a1e';
      c.fillRect(56, 98, 128, 62);
      c.fillStyle = '#f3e3bb';
      for (let i = 0; i < 6; i++) c.fillRect(63 + i * 20, 105, 15, 25);
      c.fillStyle = '#4a1a12';
      c.fillRect(50, 90, 140, 9);
      c.fillStyle = '#2b1a10';
      for (const x of [84, 156]) {
        c.beginPath();
        c.arc(x, 166, 11, 0, 7);
        c.fill();
      }
      // Konj.
      c.beginPath();
      c.ellipse(228, 138, 25, 13, 0, 0, 7);
      c.fill();
      c.beginPath();
      c.moveTo(244, 134);
      c.lineTo(258, 108);
      c.lineTo(272, 116);
      c.lineTo(267, 122);
      c.lineTo(254, 142);
      c.fill();
      for (const [x, k] of [[210, -4], [220, 3], [238, -3], [248, 6]] as const) {
        c.beginPath();
        c.moveTo(x - 3, 144);
        c.lineTo(x + 3, 144);
        c.lineTo(x + k + 2, 176);
        c.lineTo(x + k - 2, 176);
        c.fill();
      }
      c.lineWidth = 2;
      c.strokeStyle = '#2b1a10';
      c.beginPath();
      c.moveTo(184, 138);
      c.lineTo(212, 134);
      c.stroke();
      c.font = 'italic 700 17px Georgia,serif';
      c.fillText('SARAJEVO 1885.', 12, 24);
    }, 4.7, 3.24, 0, 0, 0.05, { tama: 0 });
    okvirSlike(g, 4.7, 3.24, 'zlatni');
  });
}

/** Zastor iznad prozora: samo tamo gdje nije kamen ni staklo u boji. */
export function zastor(g: Gradnja, mjesto: Zavicajno, r: Rupa) {
  if (mjesto !== 'visoko') return;
  // Tkana traka s trouglovima koji vise.
  const z = P.z + 0.95;
  const n = 14;
  const k = (r.x1 - r.x0 + 1.2) / n;
  g.kut('tkanina', r.x1 - r.x0 + 1.4, 0.5, 0.1, (r.x0 + r.x1) / 2, r.y1 + 0.35, z, { boja: '#7e2219', tama: 0, baca: false });
  for (let i = 0; i < n; i++) {
    const x = r.x0 - 0.6 + (i + 0.5) * k;
    g.stavi('tkanina', TROUGAO, x, r.y1 + 0.12, z, { boja: i % 2 ? '#8f2a1f' : '#2b2622', s: [k * 0.5, 1.15, 1], tama: 0, baca: false });
    g.stavi('tkanina', TROUGAO, x, r.y1 + 0.12, z + 0.03, { boja: i % 2 ? '#e6d3a6' : '#c98a34', s: [k * 0.27, 0.62, 1], tama: 0, baca: false });
  }
}

/** Trougao s vrhom prema dolje. */
const TROUGAO: Oblik = {
  p: new Float32Array([-1, 0, 0, 1, 0, 0, 0, -1, 0]), n: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), u: new Float32Array([0, 0, 1, 0, 0.5, 1]), i: new Uint32Array([0, 2, 1]),
};
