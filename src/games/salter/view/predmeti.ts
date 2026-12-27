import type { Gradnja } from './gradnja';
import { ekran, hrbat, kalendar, brojcanik } from './natpisi';
import { SERIF } from './sto/list';

/**
 * Predmeti kancelarije. Svaki stoji dnom na y = 0, okrenut prema +z, i sam sebi crta dodirnu sjenku.
 * Mjesto i ugao daje `Gradnja.na`.
 */

export const M = {
  mesing: '#d9a94b', celik: '#c3cacc', bakar: '#c9713f', crna: '#231d1a', bjelina: '#f1eadb', papir: '#f3ead2', karton: '#b98f5e',
  zelena: '#1f5a41', uredska: '#5f7a68', crvena: '#a3271e', plava: '#27425f', bordo: '#6e2a2f', krem: '#e6dcc0', siva: '#8d9290',
} as const;

const PI = Math.PI;

/** Registrator koji leži, hrbatom prema igraču. */
export function registrator(g: Gradnja, boja: string, t: string, w = 2.9, h = 0.62, d = 2.2) {
  g.kut('mat', w, h, d, 0, h / 2, 0, { boja, ivica: 0.07 });
  g.kut('mat', w - 0.2, h - 0.12, 0.08, 0, h / 2, -d / 2 - 0.02, { boja: '#efe5cb', tama: 0 });
  g.slika(`hrbat-${t}`, 210, 58, hrbat(t), Math.min(1.45, w * 0.55), 0.4, -w * 0.12, h / 2, d / 2 + 0.012);
  g.obruc('metal', 0.13, 0.035, w * 0.36, h / 2, d / 2 + 0.02, { boja: M.celik, tama: 0 }, 12, 4);
}

/** Red uspravnih registratora na polici (dno y = 0, lice prema +z). */
export function redRegistratora(g: Gradnja, sirina: number, visina: number, dubina = 1.3, sjeme = 0, boje: readonly string[] = ['#27425f', '#7b2e2a', '#3f5f4b', '#8a6a3a', '#4a4a52', '#5b3a5e']) {
  let x = -sirina / 2;
  let i = sjeme;
  while (x < sirina / 2 - 0.2) {
    const d = 0.32 + ((i * 7) % 5) * 0.045;
    const v = visina * (0.86 + ((i * 13) % 7) * 0.02);
    const nag = (i * 11) % 9 === 0 ? 0.12 : 0;
    if (x + d > sirina / 2) break;
    if ((i * 5) % 13 !== 0) {
      g.kut('mat', d, v, dubina * 0.86, x + d / 2, v / 2, 0, { boja: boje[(i * 3) % boje.length]!, ivica: 0.03, rz: nag, tama: 0.4 });
      g.ravan('mat', d * 0.62, v * 0.3, x + d / 2 - nag * v * 0.12, v * 0.62, dubina * 0.43 + 0.016, { boja: '#efe5cb', rz: nag, tama: 0, baca: false });
      g.krug('mat', d * 0.2, x + d / 2 + nag * v * 0.3, v * 0.2, dubina * 0.43 + 0.016, { boja: '#1a1512', tama: 0, baca: false }, 8);
    }
    x += d + 0.02;
    i++;
  }
}

/** Fascikla s papirima koji vire. */
export function fascikla(g: Gradnja, boja: string, debljina = 0.24, w = 2.3, d = 3) {
  g.kut('mat', w, 0.04, d, 0, 0.02, 0, { boja, tama: 0, ivica: 0.01 });
  for (let i = 0; i < 4; i++)
    g.kut('mat', w - 0.16, debljina / 4, d - 0.18, g.r.od(-0.05, 0.05), 0.04 + (debljina / 4) * (i + 0.5), g.r.od(-0.02, 0.08), { boja: i % 2 ? '#fbf5e4' : '#eadfc2', ry: g.r.od(-0.03, 0.03), tama: 0, ivica: 0.005 });
  g.kut('mat', w, 0.04, d, 0, debljina + 0.06, 0, { boja, tama: 0, ivica: 0.01, rz: 0.012 });
  g.sjena(0, 0, 0, w * 1.3, d * 1.25);
}

/** Jedan list: dva savijena trougla po dužini. */
function list(g: Gradnja, x: number, y: number, z: number, a: number, nagib: number, s: number, boja: string) {
  g.stavi('sat', {
    p: new Float32Array([0, 0, 0, -0.26, 0.05, 0.42, 0.26, 0.05, 0.42, -0.2, 0, 0.82, 0.2, 0, 0.82, 0, -0.14, 1.2]),
    n: new Float32Array([0, 1, -0.2, -0.45, 0.9, 0, 0.45, 0.9, 0, -0.4, 0.9, 0.2, 0.4, 0.9, 0.2, 0, 0.9, 0.4]),
    u: new Float32Array(12), i: new Uint32Array([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5]),
  }, x, y, z, { ry: a, rx: nagib - 0.5, s, boja, tama: 0.35 });
}

/** Uredska biljka u saksiji. */
export function fikus(g: Gradnja, v = 5, lisca = 34) {
  g.tokOstro('mat', [[0.62, 0], [0.9, 1.15], [0.98, 1.2], [0.98, 1.4], [0.84, 1.4], [0.8, 1.24], [0, 1.24]], 0, 0, 0, { boja: '#b4633e' }, 20);
  g.krug('mat', 0.82, 0, 1.26, 0, { boja: '#33231a', rx: -PI / 2, tama: 0 }, 14);
  g.cijev('mat', [[0, 1.2, 0], [0.12, 1.2 + v * 0.3, 0.05], [-0.1, 1.2 + v * 0.62, 0], [0.05, 1.2 + v * 0.95, 0]], 0.09, { boja: '#6b5136' }, 12, 6);
  for (let i = 0; i < lisca; i++) {
    const f = i / lisca;
    const a = i * 2.399;
    const r = (0.55 + 0.75 * Math.sin(PI * (0.25 + f * 0.7))) * (0.75 + g.r.n() * 0.4);
    const y = 1.2 + v * (0.3 + f * 0.75);
    list(g, Math.sin(a) * r * 0.7, y, Math.cos(a) * r * 0.7, a, 0.5 + g.r.n() * 0.5, 0.62 + g.r.n() * 0.3, ['#2f6b3f', '#3b7d49', '#25583a', '#4b8a4e'][i % 4]!);
  }
}

export function kaktus(g: Gradnja, s = 1) {
  g.na(0, 0, 0, 0, () => {
    g.tokOstro('mat', [[0.24, 0], [0.34, 0.42], [0.38, 0.44], [0.38, 0.54], [0.3, 0.54], [0.3, 0.46], [0, 0.46]], 0, 0, 0, { boja: '#a8573a' }, 12);
    g.tok('mat', [[0.2, 0.46], [0.27, 0.7], [0.25, 1.05], [0.12, 1.24], [0, 1.27]], 0, 0, 0, { boja: '#4f8a55' }, 10, 2);
    g.kugla('mat', 0.13, 0.27, 0.92, 0, { boja: '#5c9a60', s: [1, 1.5, 1] }, 8);
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4;
      const y = 0.55 + (i % 8) * 0.085;
      g.ravan('mat', 0.02, 0.11, Math.sin(a) * 0.28, y, Math.cos(a) * 0.28, { boja: '#fff6d8', ry: a, rx: PI / 2, tama: 0, baca: false });
    }
    g.kugla('sat', 0.07, 0.04, 1.3, 0.05, { boja: '#d8486a' }, 8);
    g.sjena(0.04, 0, 0, 1, 1);
  }, s);
}

export function termos(g: Gradnja, boja = '#a3271e') {
  g.tokOstro('metal', [[0.46, 0], [0.47, 0.2]], 0, 0, 0, { boja: M.celik }, 13);
  g.tokOstro('sjaj', [[0.45, 0.2], [0.45, 1.75], [0.38, 1.95], [0.3, 2.05]], 0, 0, 0, { boja }, 13);
  g.kut('sjaj', 0.03, 1.3, 0.24, 0, 1, 0.45, { boja: '#f1eadb', tama: 0 });
  g.tokOstro('metal', [[0.3, 2], [0.34, 2.02], [0.34, 2.52], [0.28, 2.58], [0, 2.58]], 0, 0, 0, { boja: M.celik }, 12);
  g.cijev('sat', [[0.44, 1.6, 0], [0.8, 1.45, 0], [0.8, 0.85, 0], [0.44, 0.7, 0]], 0.06, { boja: M.crna }, 9, 5);
  g.sjena(0.1, 0, 0, 1.6, 1.4);
}

/** Fildžan na tacni. */
export function fildzan(g: Gradnja, rub = '#23508a') {
  g.tokOstro('sjaj', [[0, 0.02], [0.3, 0.02], [0.5, 0.09], [0.5, 0.11], [0.3, 0.05], [0, 0.05]], 0, 0, 0, { boja: '#fbf5e8', tama: 0 }, 13);
  g.tok('sjaj', [[0.12, 0.05], [0.2, 0.08], [0.3, 0.26], [0.35, 0.5]], 0, 0, 0, { boja: '#fbf5e8', tama: 0.15 }, 14, 2);
  g.obruc('sjaj', 0.345, 0.02, 0, 0.5, 0, { boja: M.mesing, rx: PI / 2, tama: 0 }, 14, 3);
  g.obruc('sjaj', 0.305, 0.018, 0, 0.34, 0, { boja: rub, rx: PI / 2, tama: 0 }, 14, 3);
  g.krug('sjaj', 0.33, 0, 0.43, 0, { boja: '#2c1409', rx: -PI / 2, tama: 0 }, 16);
  g.sjena(0, 0, 0, 1.3, 1.2);
}

export function dzezva(g: Gradnja) {
  g.tok('metal', [[0, 0.04], [0.56, 0.05], [0.62, 0.22], [0.5, 0.62], [0.36, 0.95], [0.4, 1.12], [0.48, 1.22]], 0, 0, 0, { boja: M.bakar }, 18, 2);
  g.obruc('metal', 0.47, 0.03, 0, 1.21, 0, { boja: '#e09a66', rx: PI / 2, tama: 0 }, 18, 3);
  g.obruc('metal', 0.56, 0.018, 0, 0.42, 0, { boja: '#8a431f', rx: PI / 2, tama: 0 }, 18, 3);
  g.krug('sat', 0.38, 0, 1.08, 0, { boja: '#2a1208', rx: -PI / 2, tama: 0 }, 20);
  g.cijev('metal', [[0.36, 1.06, 0.1], [0.76, 1.34, 0.18], [1.5, 1.8, 0.32]], 0.06, { boja: M.mesing }, 8, 6);
}

/** Tegla domaćeg ajvara s krpicom na poklopcu. */
export function ajvar(g: Gradnja) {
  g.tok('sjaj', [[0, 0.02], [0.4, 0.03], [0.46, 0.14], [0.46, 0.86], [0.38, 1]], 0, 0, 0, { boja: '#a8321a', tama: 0.35 }, 13, 2);
  g.tokOstro('mat', [[0.56, 0.84], [0.44, 1], [0.42, 1.12], [0.3, 1.16], [0, 1.17]], 0, 0, 0, { boja: '#d9d2bd', tama: 0 }, 11);
  g.obruc('mat', 0.42, 0.03, 0, 1, 0, { boja: M.crvena, rx: PI / 2, tama: 0 }, 12, 3);
  g.slika('ajvar', 130, 80, (c, w, h) => {
    c.fillStyle = '#fdf6e2';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#a3271e';
    c.lineWidth = 3;
    c.strokeRect(4, 4, w - 8, h - 8);
    c.fillStyle = '#a3271e';
    c.textAlign = 'center';
    c.font = '700 30px "Segoe Print","Bradley Hand",cursive';
    c.fillText('AJVAR', w / 2, 38);
    c.font = '700 17px "Segoe Print","Bradley Hand",cursive';
    c.fillText('ljuti, za Ružu', w / 2, 62);
  }, 0.72, 0.42, 0, 0.5, 0.475, { tama: 0 });
  g.sjena(0, 0, 0, 1.5, 1.4);
}

export function telefon(g: Gradnja, boja = '#b7ab8c') {
  g.kut('sat', 1.9, 0.5, 1.6, 0, 0.28, 0, { boja, ivica: 0.14 });
  g.kut('sat', 1.6, 0.3, 1, 0, 0.6, -0.16, { boja, ivica: 0.1, rx: 0.3 });
  g.valj('sjaj', 0.52, 0.56, 0.08, 0, 0.62, 0.34, { boja: '#efe6cc', rx: 0.42, tama: 0 }, 22);
  g.valj('sat', 0.2, 0.2, 0.1, 0, 0.64, 0.36, { boja: M.crna, rx: 0.42, tama: 0 }, 12);
  for (let i = 0; i < 10; i++) {
    const a = 0.7 + i * 0.52;
    const q = Math.sin(a) * 0.38;
    g.krug('sat', 0.072, Math.cos(a) * 0.38, 0.668 + q * Math.sin(0.42) + 0.012, 0.36 - q * Math.cos(0.42), { boja: '#241d18', rx: -PI / 2 + 0.42, tama: 0, baca: false }, 8);
  }
  g.cijev('sat', [[-0.95, 0.86, -0.16], [-0.6, 0.98, -0.16], [0.6, 0.98, -0.16], [0.95, 0.86, -0.16]], 0.13, { boja }, 14, 8);
  for (const s of [-1, 1]) g.tok('sat', [[0.3, 0], [0.31, 0.1], [0.2, 0.24], [0, 0.26]], s * 0.92, 0.72, -0.16, { boja }, 14, 2);
  // Spiralni gajtan.
  const t: [number, number, number][] = [];
  for (let i = 0; i <= 36; i++) t.push([-1 - i * 0.02 + Math.sin(i * 1.5) * 0.06, 0.62 - i * 0.0163 + Math.cos(i * 1.5) * 0.06, 0.1 + i * 0.02]);
  g.cijev('sat', t, 0.03, { boja: '#57503f', tama: 0, baca: false }, 80, 4);
  g.sjena(0, 0, 0.05, 2.7, 2.3);
}

/** Debeli stari monitor; `sta` je šta je na njemu. */
export function monitor(g: Gradnja, sta: Parameters<typeof ekran>[0], boja = '#d3c9ad') {
  g.kut('sat', 1.5, 0.16, 1.4, 0, 0.08, -0.1, { boja, ivica: 0.06 });
  g.valj('sat', 0.36, 0.5, 0.24, 0, 0.26, -0.1, { boja }, 14);
  g.kut('sat', 2.7, 2.2, 0.7, 0, 1.45, 0.25, { boja, ivica: 0.12 });
  g.kut('sat', 2.2, 1.8, 1.3, 0, 1.5, -0.6, { boja, ivica: 0.3 });
  g.kut('sat', 2.24, 1.66, 0.06, 0, 1.55, 0.6, { boja: '#5c5646', ivica: 0.04, tama: 0 });
  g.slika(`ekran-${sta}`, 240, 180, ekran(sta), 2.02, 1.5, 0, 1.56, 0.645, { tama: 0 });
  for (let i = 0; i < 3; i++) g.kut('sat', 0.12, 0.07, 0.05, 0.6 + i * 0.2, 0.5, 0.61, { boja: '#8f876f', ivica: 0.01, tama: 0 });
  g.krug('svijetli', 0.035, 1.18, 0.5, 0.615, { boja: '#7dff8a' }, 8);
  // Žuta cedulja s lozinkom.
  g.kut('mat', 0.42, 0.42, 0.015, -1.08, 0.72, 0.625, { boja: '#f4e07a', rz: 0.1, ivica: 0.003, tama: 0 });
  g.sjena(0, 0, 0, 3, 2.6);
}

export function tastatura(g: Gradnja, boja = '#d3c9ad') {
  g.kut('sat', 2.5, 0.16, 0.95, 0, 0.1, 0, { boja, rx: 0.06, ivica: 0.05 });
  for (let r = 0; r < 4; r++) g.kut('sat', 2.26 - r * 0.02, 0.07, 0.17, 0, 0.21 - r * 0.012, -0.3 + r * 0.2, { boja: r % 2 ? '#efe8d2' : '#e2dabf', ivica: 0.02, rx: 0.06, tama: 0 });
  g.sjena(0, 0, 0, 3, 1.4);
}

/** Printer koji stalno traži papir. */
export function printer(g: Gradnja, radi = true) {
  g.kut('sat', 2.5, 1.15, 2, 0, 0.6, 0, { boja: '#cfcab8', ivica: 0.12 });
  g.kut('sat', 2.54, 0.2, 2.04, 0, 0.42, 0, { boja: '#8f8c80', ivica: 0.03, tama: 0 });
  g.kut('sat', 2, 0.08, 1.1, 0, 1.2, 0.1, { boja: '#59574e', ivica: 0.03, tama: 0 });
  g.kut('sat', 2, 1.3, 0.1, 0, 1.75, -0.85, { boja: '#bdb8a6', rx: -0.3, ivica: 0.03 });
  for (let i = 0; i < 4; i++) g.kut('mat', 1.6, 1.2, 0.02, 0, 1.85 + i * 0.03, -0.72 + i * 0.022, { boja: '#fbf6e6', rx: -0.3, ivica: 0.004, tama: 0 });
  // Papir izlazi naprijed.
  g.kut('mat', 1.6, 0.02, 1, 0, 0.62, 1.35, { boja: '#fdf9ec', rx: 0.16, ivica: 0.004, tama: 0 });
  g.kut('sat', 1.9, 0.06, 0.9, 0, 0.42, 1.3, { boja: '#a9a594', rx: 0.12, ivica: 0.02 });
  g.slika(radi ? 'printer-ok' : 'printer', 170, 40, (c, w, h) => {
    c.fillStyle = '#9fc24a';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#1d2a0c';
    c.font = `700 ${h * 0.5}px "Courier New",monospace`;
    c.textAlign = 'center';
    c.fillText(radi ? 'PC LOAD PAPIR' : 'GREŠKA 0', w / 2, h * 0.68);
  }, 1.05, 0.25, -0.5, 0.95, 1.016, { tama: 0 });
  g.krug('svijetli', 0.05, 0.62, 0.95, 1.018, { boja: '#ffb03a' }, 10);
  g.krug('svijetli', 0.05, 0.8, 0.95, 1.018, { boja: '#6cff7a' }, 10);
  g.sjena(0, 0, 0.1, 3.6, 3.1);
}

/** Kancelarijska stolica s točkićima (`nova`) ili drvena. */
export function stolica(g: Gradnja, nova: boolean, boja = '#2f4a3d') {
  if (nova) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * PI * 2;
      g.kut('sat', 0.2, 0.14, 1.4, Math.sin(a) * 0.7, 0.42, Math.cos(a) * 0.7, { boja: M.crna, ry: a, ivica: 0.04 });
      g.kugla('sat', 0.2, Math.sin(a) * 1.35, 0.2, Math.cos(a) * 1.35, { boja: M.crna }, 8);
    }
    g.valj('metal', 0.16, 0.16, 2, 0, 1.4, 0, { boja: M.celik }, 12);
    g.kut('tkanina', 3, 0.55, 2.8, 0, 2.6, 0, { boja, ivica: 0.24 });
    g.kut('sat', 0.3, 2, 0.14, 0, 3.7, -1.42, { boja: M.crna, rx: -0.1, ivica: 0.04 });
    g.kut('tkanina', 2.8, 3.4, 0.5, 0, 5.4, -1.5, { boja, ivica: 0.22, rx: -0.08 });
    for (const s of [-1, 1]) {
      g.kut('sat', 0.22, 1.1, 0.3, s * 1.62, 3.3, -0.1, { boja: M.crna, ivica: 0.06 });
      g.kut('sat', 0.36, 0.2, 1.6, s * 1.62, 3.9, 0, { boja: M.crna, ivica: 0.09 });
    }
    return;
  }
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) g.valj('staro', 0.14, 0.1, 2.6, x * 1.05, 1.3, z * 1.05, { boja: '#c89468', sara: 3 }, 8);
  g.kut('staro', 2.6, 0.22, 2.6, 0, 2.6, 0, { boja: '#d8a072', ivica: 0.08 });
  for (const s of [-1, 1]) g.valj('staro', 0.12, 0.14, 3.2, s * 1.1, 4.2, -1.15, { boja: '#c89468', rx: -0.07, sara: 3 }, 8);
  for (const y of [4, 4.8, 5.5]) g.kut('staro', 2.3, 0.4, 0.14, 0, y, -1.2, { boja: '#d8a072', ivica: 0.05, rx: -0.07 });
}

/** Kupa okrenuta prema unutra (unutrašnjost abažura). */
export function kupaUnutra(r0: number, y0: number, r1: number, y1: number, n = 28) {
  const p: number[] = [];
  const nn: number[] = [];
  const i: number[] = [];
  for (let k = 0; k <= n; k++) {
    const a = (k / n) * PI * 2;
    p.push(Math.sin(a) * r0, y0, Math.cos(a) * r0, Math.sin(a) * r1, y1, Math.cos(a) * r1);
    nn.push(0, -1, 0, 0, -1, 0);
    if (k < n) i.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  }
  return { p: new Float32Array(p), n: new Float32Array(nn), u: new Float32Array((p.length / 3) * 2), i: new Uint32Array(i) };
}

/** Lampa sa zelenim emajliranim abažurom. */
export function lampa(g: Gradnja, boja: string = M.zelena) {
  g.tokOstro('metal', [[0, 0], [1, 0], [1.05, 0.07], [1, 0.2], [0.55, 0.3], [0.2, 0.42], [0.12, 0.6], [0, 0.6]], 0, 0, 0, { boja: M.mesing }, 18);
  g.cijev('metal', [[0, 0.4, 0], [-0.1, 1.8, -0.05], [-0.05, 3.2, 0], [0.3, 3.9, 0.35], [0.62, 3.88, 0.7]], 0.085, { boja: M.mesing, tama: 0.1 }, 11, 6);
  g.na(0.62, 3.8, 0.72, 0, () => {
    g.tok('sjaj', [[1.25, -0.75], [1.18, -0.42], [0.86, 0.02], [0.4, 0.26], [0.17, 0.36]], 0, 0, 0, { boja, tama: 0.1, baca: false }, 28, 2);
    // Unutrašnjost svijetli.
    g.stavi('svijetli', kupaUnutra(1.2, -0.72, 0.12, 0.26), 0, 0, 0, { boja: '#ffdf9e' });
    g.obruc('metal', 1.24, 0.04, 0, -0.75, 0, { boja: M.mesing, rx: PI / 2, tama: 0, baca: false }, 28, 4);
    g.kugla('metal', 0.22, 0, 0.42, 0, { boja: M.mesing, tama: 0, baca: false }, 9);
    g.kugla('svijetli', 0.34, 0, -0.42, 0, { boja: '#fff6d8' }, 9);
    g.cijev('metal', [[0.35, -0.5, 0.4], [0.36, -1, 0.42], [0.35, -1.5, 0.42]], 0.02, { boja: M.mesing, tama: 0, baca: false }, 3, 4);
    g.kugla('metal', 0.07, 0.35, -1.55, 0.42, { boja: M.mesing, tama: 0, baca: false }, 6);
  }, 1, 0.35, 0.3);
  g.sjena(0.05, 0, 0.1, 3, 2.7);
}

export function zidniSat(g: Gradnja, h = 9, m = 52, r = 1.25) {
  g.valj('orah', r, r * 1.02, 0.35, 0, 0, 0, { rx: PI / 2, sara: 3, tama: 0 }, 32);
  g.obruc('metal', r * 0.88, 0.05, 0, 0, 0.18, { boja: M.mesing, tama: 0 }, 32, 6);
  g.slika('sat', 220, 220, brojcanik, r * 1.24, r * 1.24, 0, 0, 0.19, { tama: 0 });
  g.krug('mat', r * 0.88, 0, 0, 0.182, { boja: '#fbf4e0', tama: 0, baca: false }, 32);
  const kaz = (a: number, d: number, w: number) => g.kut('sat', w, d, 0.03, Math.sin(a) * d * 0.42, Math.cos(a) * d * 0.42, 0.25, { boja: '#241d18', rz: -a, ivica: 0.01, tama: 0 });
  kaz(((h % 12) / 12) * PI * 2 + (m / 60) * 0.52, r * 0.5, 0.11);
  kaz((m / 60) * PI * 2, r * 0.74, 0.07);
  g.kugla('metal', 0.08, 0, 0, 0.26, { boja: M.mesing, tama: 0 }, 8);
}

export function zidniKalendar(g: Gradnja, w = 1.9, dan = '24') {
  g.slika(`kalendar-${dan}`, 200, 280, kalendar('DECEMBAR', dan, '2025.'), w, w * 1.4, 0, 0, 0.06, { tama: 0 });
  g.kut('mat', w * 0.98, w * 1.36, 0.04, 0, -0.02, 0.02, { boja: '#e9dfc6', tama: 0, ivica: 0.01 });
  for (let i = -3; i <= 3; i++) g.obruc('metal', 0.07, 0.016, i * w * 0.13, w * 0.7, 0.07, { boja: M.celik, ry: PI / 2, tama: 0, baca: false }, 10, 4);
}

export function radijator(g: Gradnja, rebara = 13, h = 2.6, boja: string = M.bjelina) {
  for (let i = 0; i < rebara; i++) g.kut('sjaj', 0.42, h, 0.62, (i - (rebara - 1) / 2) * 0.54, h / 2, 0, { boja, ivica: 0.16 });
  for (const y of [0.3, h - 0.3]) g.valj('sjaj', 0.13, 0.13, rebara * 0.54, 0, y, 0, { boja, rz: PI / 2 }, 10);
  g.valj('metal', 0.18, 0.18, 0.3, rebara * 0.27 + 0.2, h - 0.3, 0, { boja: M.mesing, rz: PI / 2 }, 10);
}

/** Drvena polica: okvir i `redova` pregrada. Vraća visine dasaka. */
export function polica(g: Gradnja, w: number, h: number, d: number, redova: number, drvo: 'lamperija' | 'orah' | 'staro' = 'lamperija'): number[] {
  const t = 0.16;
  for (const s of [-1, 1]) g.kut(drvo, t, h, d, s * (w / 2 - t / 2), h / 2, 0, { ivica: 0.03 });
  g.kut(drvo, w, t, d + 0.1, 0, h, 0.03, { ivica: 0.04 });
  g.kut('mat', w - 0.1, h, 0.06, 0, h / 2, -d / 2, { boja: '#2e1c11', tama: 0 });
  const y: number[] = [];
  for (let i = 0; i < redova; i++) {
    const v = (i * (h - t)) / redova;
    g.kut(drvo, w - 2 * t, t, d - 0.05, 0, v + t / 2, 0, { ivica: 0.02 });
    y.push(v + t);
  }
  return y;
}

export function okvirSlike(g: Gradnja, w: number, h: number, drvo: 'orah' | 'zlatni' = 'orah') {
  const d = 0.16;
  const deb = Math.min(w, h) * 0.075;
  const o = drvo === 'orah' ? { tama: 0, ivica: 0.05 } : { tama: 0, ivica: 0.06, boja: M.mesing };
  const v = drvo === 'orah' ? 'orah' as const : 'metal' as const;
  for (const s of [-1, 1]) {
    g.kut(v, w + deb * 2, deb, d, 0, s * (h / 2 + deb / 2), d / 2, o);
    g.kut(v, deb, h, d, s * (w / 2 + deb / 2), 0, d / 2, o);
  }
}

export function kanta(g: Gradnja, boja = '#dfe3dc') {
  g.tokOstro('sjaj', [[0, 0.03], [0.62, 0.03], [0.86, 1.5], [0.92, 1.53], [0.92, 1.6], [0.84, 1.6], [0.8, 1.45], [0.62, 0.3], [0, 0.3]], 0, 0, 0, { boja, tama: 0.4 }, 24);
  g.obruc('sjaj', 0.9, 0.045, 0, 1.58, 0, { boja: '#27425f', rx: PI / 2, tama: 0 }, 24, 6);
  g.krug('sjaj', 0.78, 0, 1.18, 0, { boja: '#50707c', rx: -PI / 2, tama: 0 }, 20);
  g.cijev('metal', [[-0.88, 1.5, 0], [-0.7, 0.95, 0.72], [0, 0.72, 0.98], [0.7, 0.95, 0.72], [0.88, 1.5, 0]], 0.035, { boja: M.celik, tama: 0 }, 18, 5);
  g.sjena(0.05, 0, 0.05, 2.5, 2.3);
}

/** Čaša s olovkama. */
export function olovke(g: Gradnja, casa = '#3f5f4b') {
  g.tokOstro('sjaj', [[0, 0.02], [0.34, 0.02], [0.36, 0.9], [0.32, 0.9], [0.3, 0.1], [0, 0.1]], 0, 0, 0, { boja: casa }, 13);
  const b = ['#c5231b', '#d9a520', '#1c4f9c', '#231d1a', '#e8e2cf'];
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3;
    g.na(Math.sin(a) * 0.12, 0.12, Math.cos(a) * 0.12, a, () => {
      g.valj('sat', 0.045, 0.045, 1.3, 0, 0.65, 0, { boja: b[i], tama: 0 }, 5);
      g.valj('mat', 0.006, 0.045, 0.14, 0, 1.37, 0, { boja: '#e9c896', tama: 0 }, 5);
    }, 1, 0.16);
  }
  g.sjena(0, 0, 0, 1.2, 1.1);
}

/** Heftalica; `lanac` = svezana za sto. */
export function heftalica(g: Gradnja, boja = '#a3271e', lanac = false) {
  g.kut('sat', 1.3, 0.1, 0.36, 0, 0.06, 0, { boja: M.crna, ivica: 0.03 });
  g.kut('sat', 1.2, 0.2, 0.32, 0.02, 0.34, 0, { boja, ivica: 0.08, rz: 0.12 });
  g.kut('metal', 1.05, 0.08, 0.2, 0.02, 0.2, 0, { boja: M.celik, rz: 0.08, tama: 0 });
  g.sjena(0, 0, 0, 1.8, 0.8);
  if (lanac) for (let i = 0; i < 11; i++) g.obruc('metal', 0.07, 0.018, 0.75 + i * 0.11, 0.05, Math.sin(i * 0.8) * 0.12, { boja: M.celik, rx: i % 2 ? PI / 2 : 0.4, tama: 0 }, 5, 3);
}

/** Kartonska kutija za arhivu. */
export function kutijaArhive(g: Gradnja, t: string, w = 1.9, h = 1.5, d = 1.6, boja: string = M.karton) {
  g.kut('mat', w, h, d, 0, h / 2, 0, { boja, ivica: 0.03 });
  g.kut('mat', w + 0.06, h * 0.22, d + 0.06, 0, h * 0.9, 0, { boja, ivica: 0.03, tama: 0 });
  g.slika(`kutija-${t}`, 170, 80, hrbat(t, '#2b2622'), w * 0.66, h * 0.36, 0, h * 0.44, d / 2 + 0.016);
}

/** Smotan plan. */
export function svitak(g: Gradnja, duz = 2.4, r = 0.13, boja = '#f3ead2', gumica = '#b4472f') {
  g.valj('mat', r, r, duz, 0, 0, 0, { boja, tama: 0 }, 10);
  g.valj('mat', r * 0.6, r * 0.6, duz + 0.02, 0, 0, 0, { boja: '#a89878', tama: 0 }, 8);
  g.valj('sat', r * 1.08, r * 1.08, 0.08, 0, duz * 0.2, 0, { boja: gumica, tama: 0 }, 10);
}

/** Zastava koja visi s koplja (vrh koplja na y ≈ 5,6 iznad ishodišta). */
export function zastava(g: Gradnja, ime: string, crtez: Parameters<Gradnja['slika']>[3], w = 2.2, h = 4.2, strana: 1 | -1 = 1) {
  g.valj('metal', 0.07, 0.07, 13.6, 0, -1.2, 0, { boja: M.mesing, tama: 0 }, 10);
  g.tok('metal', [[0.05, 5.6], [0.16, 5.75], [0.08, 6], [0, 6.35]], 0, 0, 0, { boja: M.mesing, tama: 0 }, 12, 2);
  // Tkanina u naborima: niz uskih zakrenutih traka iste slike.
  const isj = g.atlas?.slika(`zastava-${ime}`, 150, 260, crtez);
  if (!isj) return;
  const n = 14;
  const p: number[] = [];
  const nn: number[] = [];
  const u: number[] = [];
  const i: number[] = [];
  for (let k = 0; k <= n; k++)
    for (let v = 0; v <= 3; v++) {
      const f = k / n;
      const s = 1 - v / 3;
      const nab = Math.sin(f * 14) * 0.16 * (0.4 + (1 - s) * 0.9);
      p.push(strana * (0.08 + f * w * (0.62 + 0.18 * s)), 5.3 - (1 - s) * h - f * 0.5 * s, nab);
      const na = Math.cos(f * 14) * -0.9;
      const l = Math.hypot(na, 1);
      nn.push((strana * na) / l, 0, 1 / l);
      u.push(strana > 0 ? f : 1 - f, s);
      if (k < n && v < 3) {
        const a = k * 4 + v;
        if (strana > 0) i.push(a, a + 1, a + 5, a, a + 5, a + 4);
        else i.push(a, a + 5, a + 1, a, a + 4, a + 5);
      }
    }
  g.stavi('slika', { p: new Float32Array(p), n: new Float32Array(nn), u: new Float32Array(u), i: new Uint32Array(i) }, 0, 0, 0, { tama: 0.25 }, isj);
}

export function pehar(g: Gradnja, s = 1, boja: string = M.mesing) {
  g.na(0, 0, 0, 0, () => {
    g.kut('orah', 0.7, 0.26, 0.7, 0, 0.13, 0, { ivica: 0.04, tama: 0 });
    g.tok('metal', [[0.24, 0.26], [0.1, 0.42], [0.08, 0.66], [0.16, 0.8], [0.42, 1.05], [0.5, 1.5], [0.52, 1.62]], 0, 0, 0, { boja, tama: 0.2 }, 16, 2);
    for (const x of [-1, 1]) g.obruc('metal', 0.24, 0.04, x * 0.56, 1.3, 0, { boja, tama: 0 }, 12, 5);
  }, s);
}

/** Radio s jednom stanicom. */
export function radio(g: Gradnja) {
  g.kut('orah', 2.4, 1.4, 0.9, 0, 0.72, 0, { ivica: 0.1 });
  g.kut('tkanina', 1.15, 1, 0.05, -0.48, 0.74, 0.45, { boja: '#b09468', ivica: 0.02, tama: 0 });
  g.kut('sat', 0.85, 0.34, 0.05, 0.62, 1, 0.45, { boja: '#efe2bb', ivica: 0.02, tama: 0 });
  g.kut('sat', 0.02, 0.3, 0.02, 0.75, 1, 0.48, { boja: M.crvena, ivica: 0.002, tama: 0 });
  for (const x of [0.36, 0.88]) g.valj('metal', 0.15, 0.15, 0.12, x, 0.48, 0.48, { boja: M.mesing, rx: PI / 2, tama: 0 }, 14);
  g.valj('metal', 0.02, 0.02, 2.2, 1, 2.3, -0.3, { boja: M.celik, rz: -0.4, tama: 0 }, 6);
  g.sjena(0, 0, 0, 3.2, 1.7);
}

/** Maketa kuće s krovom. */
export function kucica(g: Gradnja, w: number, h: number, d: number, zid = '#f1e7cf', krov = '#a14f38', spratova = 2) {
  g.kut('mat', w, h, d, 0, h / 2, 0, { boja: zid, ivica: 0.02 });
  g.stavi('mat', {
    p: new Float32Array([-1, 0, 1, 1, 0, 1, 0, 1, 1, -1, 0, -1, 1, 0, -1, 0, 1, -1, -1, 0, 1, -1, 0, -1, 0, 1, 1, 0, 1, -1, 1, 0, 1, 1, 0, -1, 0, 1, 1, 0, 1, -1]),
    n: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1, -0.7, 0.7, 0, -0.7, 0.7, 0, -0.7, 0.7, 0, -0.7, 0.7, 0, 0.7, 0.7, 0, 0.7, 0.7, 0, 0.7, 0.7, 0, 0.7, 0.7, 0]),
    u: new Float32Array(28), i: new Uint32Array([0, 1, 2, 3, 5, 4, 6, 8, 7, 7, 8, 9, 10, 11, 12, 11, 13, 12]),
  }, 0, h, 0, { boja: krov, s: [w * 0.58, h * 0.42, d * 0.56] });
  for (let s = 0; s < spratova; s++)
    for (let i = 0; i < 3; i++) g.kut('mat', w * 0.16, (h / spratova) * 0.4, 0.02, (i - 1) * w * 0.3, (h / spratova) * (s + 0.55), d / 2 + 0.01, { boja: '#4a6470', ivica: 0.004, tama: 0 });
}

/** Vaza s cvijećem od plastike. */
export function vaza(g: Gradnja) {
  g.tok('sjaj', [[0.2, 0], [0.34, 0.14], [0.4, 0.5], [0.2, 0.95], [0.26, 1.12]], 0, 0, 0, { boja: '#e9e2cf' }, 16, 3);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    const x = Math.sin(a) * (0.2 + (i % 3) * 0.14);
    const z = Math.cos(a) * (0.2 + (i % 3) * 0.1);
    const y = 1.9 + (i % 3) * 0.3;
    g.cijev('mat', [[0, 0.9, 0], [x * 0.5, 1.4, z * 0.5], [x, y, z]], 0.025, { boja: '#3f6b45', tama: 0 }, 5, 4);
    g.kugla('mat', 0.18, x, y, z, { boja: ['#b3261e', '#d9a520', '#e6dcc0', '#8c2f5a'][i % 4], s: [1, 0.7, 1] }, 8);
  }
  g.sjena(0, 0, 0, 1.2, 1.1);
}

/** Ime na mesinganoj pločici. */
export function plocica(g: Gradnja, t: string, w = 2, h = 0.5) {
  g.kut('orah', w + 0.16, h + 0.14, 0.1, 0, 0, 0, { ivica: 0.03, tama: 0 });
  g.slika(`ploc-${t}`, 260, 62, (c, a, b) => {
    const l = c.createLinearGradient(0, 0, a, b);
    l.addColorStop(0, '#f0d794');
    l.addColorStop(0.5, '#c7993f');
    l.addColorStop(1, '#e8c878');
    c.fillStyle = l;
    c.fillRect(0, 0, a, b);
    c.fillStyle = '#3a2408';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    let v = b * 0.56;
    c.font = `700 ${v}px ${SERIF}`;
    while (c.measureText(t).width > a - 24 && v > 10) c.font = `700 ${(v -= 1)}px ${SERIF}`;
    c.fillText(t, a / 2, b / 2 + 1);
  }, w, h, 0, 0, 0.066, { tama: 0 });
}
