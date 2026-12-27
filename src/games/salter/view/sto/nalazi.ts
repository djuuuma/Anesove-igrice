import type { NalazId } from '../../ugovor';
import type { Gradnja } from '../gradnja';
import { M } from '../predmeti';
import type { CrtajDio } from './lutka';

/** Sanduk s pijeskom ispred papira: u njemu se kopa, a desno se redaju nalazi. */
export const ISKOP = { x: -0.62, z: 6.24, w: 4.7, d: 1.3, jama: -1.45 } as const;

const PI = Math.PI;
const PIJESAK = '#f3cd8a';

/** Mjesto nalaza u sanduku (u redu od pet, pa od tri). */
export const mjestoNalaza = (n: number): [number, number] => [ISKOP.x - 0.35 + (n % 4) * 0.72 + (n > 3 ? 0.2 : 0), ISKOP.z + (n > 3 ? 0.34 : -0.26)];

export function sanduk(g: Gradnja) {
  const { x, z, w, d } = ISKOP;
  g.na(x, 0, z, 0, () => {
    g.kut('mat', w - 0.1, 0.16, d - 0.1, 0, 0.1, 0, { boja: PIJESAK, ivica: 0.02, tama: 0 });
    for (const s of [-1, 1]) {
      g.kut('staro', w + 0.12, 0.3, 0.1, 0, 0.15, s * (d / 2), { boja: '#e8c79a', ivica: 0.03, tama: 0.15 });
      g.kut('staro', 0.1, 0.3, d, s * (w / 2), 0.15, 0, { boja: '#dcb98a', ivica: 0.03, tama: 0.15 });
    }
    // Iskopana jama s nabačenim rubom.
    const j = ISKOP.jama;
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * PI * 2 + 0.3;
      g.kugla('mat', 0.2, j + Math.cos(a) * 0.53, 0.15, Math.sin(a) * 0.35, { boja: i % 2 ? '#e8bd76' : PIJESAK, s: [1.25, 0.42, 0.95], ry: -a, tama: 0, baca: false }, 10);
    }
    // Hrpica iskopanog i tragovi grabljica.
    g.kugla('mat', 0.3, w / 2 - 0.42, 0.14, -0.3, { boja: '#ecc381', s: [1.3, 0.5, 0.9], tama: 0, baca: false }, 12);
    for (let i = 0; i < 5; i++) g.cijev('mat', [[-0.62, 0.183, -0.42 + i * 0.2], [0.6, 0.186, -0.46 + i * 0.22], [1.7, 0.183, -0.38 + i * 0.19]], 0.016, { boja: '#dcb06a', tama: 0, baca: false }, 8, 4);
    g.krug('mat', 0.44, j, 0.186, 0, { boja: '#7a5227', rx: -PI / 2, s: [1.05, 0.62, 1], tama: 0 }, 16);
    // Arheološki kanap na kočićima.
    const k = [[-0.72, -0.5], [-0.72, 0.5], [0.72, 0.5], [0.72, -0.5]] as const;
    for (const [a, b] of k) g.valj('staro', 0.022, 0.022, 0.34, j + a, 0.3, b, { boja: '#f4dcb4', tama: 0, baca: false }, 5);
    for (let i = 0; i < 4; i++) {
      const [a, b] = k[i]!;
      const [c, e] = k[(i + 1) % 4]!;
      g.cijev('mat', [[j + a, 0.43, b], [j + (a + c) / 2, 0.4, (b + e) / 2], [j + c, 0.43, e]], 0.011, { boja: '#fff6e0', tama: 0 }, 4, 4);
    }
    // Kistić preko ivice.
    g.na(2.18, 0.34, 0.32, 0.5, () => {
      g.valj('orah', 0.035, 0.045, 0.62, 0, 0, 0, { rz: PI / 2, boja: '#ffd8b0', tama: 0 }, 8);
      g.valj('metal', 0.05, 0.05, 0.12, -0.36, 0, 0, { rz: PI / 2, boja: M.bakar, tama: 0 }, 8);
      g.kut('tkanina', 0.24, 0.06, 0.14, -0.52, 0, 0, { boja: '#f0dfbd', ivica: 0.02, tama: 0 });
    });
  });
  g.sjena(x, 0, z + 0.05, w * 1.12, d * 1.5);
}

/** Vrh piramide koji s pečatima izlazi iz pijeska; niko ne zna šta je ispod. */
export const nepoznato: CrtajDio = (g) => {
  for (let i = 0; i < 4; i++) g.kut('mat', 0.74 - i * 0.18, 0.15, 0.6 - i * 0.145, 0, 0.07 + i * 0.14, 0, { boja: i % 2 ? '#e6dcc0' : '#d0c3a0', ivica: 0.035, tama: 0.25, ry: i * 0.05 });
  g.kugla('svijetli', 0.055, 0, 0.62, 0, { boja: '#ffd873' }, 8);
};

/** Osam nalaza iz Visokog, svaki stoji dnom na y = 0 i širok je oko 0,55. */
export const NALAZ_CRTEZ: Readonly<Record<NalazId, CrtajDio>> = {
  kugla: (g) => {
    g.kugla('mat', 0.27, 0, 0.27, 0, { boja: '#aaa08c', tama: 0.35 }, 14);
    g.obruc('mat', 0.2, 0.03, 0, 0.03, 0, { boja: '#8a5a30', rx: PI / 2, tama: 0 }, 14, 5);
  },
  energija: (g) => {
    for (let i = 0; i < 4; i++) g.obruc('metal', 0.26 - i * 0.055, 0.028, 0, 0.05 + i * 0.12, 0, { boja: M.bakar, rx: PI / 2, tama: 0 }, 14, 5);
    g.valj('svijetli', 0.02, 0.05, 0.6, 0, 0.32, 0, { boja: '#ffe58a', tama: 0 }, 8);
    g.kugla('svijetli', 0.075, 0, 0.64, 0, { boja: '#fff3bf' }, 8);
  },
  turisti: (g) => {
    g.kut('sat', 0.52, 0.34, 0.2, 0, 0.2, 0, { boja: '#2c2a2b', ivica: 0.05 });
    g.kut('metal', 0.5, 0.07, 0.19, 0, 0.385, 0, { boja: M.celik, ivica: 0.03, tama: 0 });
    g.valj('sat', 0.12, 0.13, 0.12, 0, 0.19, 0.14, { boja: '#1b191a', rx: PI / 2, tama: 0 }, 14);
    g.valj('sjaj', 0.085, 0.085, 0.02, 0, 0.19, 0.206, { boja: '#33557d', rx: PI / 2, tama: 0 }, 12);
    g.kut('mat', 0.05, 0.03, 0.05, 0.17, 0.43, 0, { boja: '#d23b2a', tama: 0 });
    g.cijev('tkanina', [[-0.26, 0.34, 0], [-0.4, 0.2, 0.16], [-0.24, 0.03, 0.3], [0.1, 0.02, 0.34]], 0.025, { boja: '#e2a72c', tama: 0 }, 8, 4);
  },
  ploca: (g) => {
    g.na(0, 0.03, 0, 0, () => {
      g.kut('mat', 0.52, 0.58, 0.11, 0, 0.27, 0, { boja: '#c9bca0', ivica: 0.03 });
      for (let i = 0; i < 3; i++) g.kut('mat', 0.34 - i * 0.05, 0.03, 0.02, -0.02 + i * 0.02, 0.42 - i * 0.11, 0.058, { boja: '#75664c', tama: 0, baca: false });
      g.kut('mat', 0.16, 0.16, 0.02, 0, 0.1, 0.058, { boja: '#75664c', rz: PI / 4, s: [1, 0.6, 1], tama: 0, baca: false });
    }, 1, -0.2);
  },
  tunel: (g) => {
    g.obruc('mat', 0.23, 0.075, 0, 0.1, 0, { boja: '#a8997a', tama: 0.2 }, 12, 6, PI);
    for (const s of [-1, 1]) g.kut('mat', 0.15, 0.14, 0.17, s * 0.23, 0.06, 0, { boja: '#9b8c6e', ivica: 0.03 });
    g.krug('mat', 0.21, 0, 0.1, -0.02, { boja: '#17110c', tama: 0 }, 16);
    g.kut('mat', 0.44, 0.1, 0.02, 0, 0.05, -0.02, { boja: '#17110c', tama: 0 });
    g.kugla('svijetli', 0.03, 0.02, 0.17, 0.01, { boja: '#ffcf6a' }, 6);
  },
  kristal: (g) => {
    for (const [x, z, h, r, n, a] of [[0, 0, 0.62, 0.11, 0, 0], [-0.15, 0.04, 0.42, 0.085, 0.32, 1], [0.16, 0.03, 0.46, 0.09, -0.3, 2], [0.04, 0.14, 0.28, 0.07, -0.1, 3]] as const) {
      g.na(x, 0, z, a, () => {
        g.valj('sjaj', r, r * 0.72, h * 0.72, 0, h * 0.36, 0, { boja: '#8fd4e2', tama: 0.35 }, 6);
        g.valj('sjaj', 0.004, r, h * 0.28, 0, h * 0.86, 0, { boja: '#c9f2f6', tama: 0 }, 6);
      }, 1, 0, n);
    }
  },
  majice: (g) => {
    for (const [i, b] of ['#f2ead6', '#b3352a', '#2f6d62'].entries()) g.kut('tkanina', 0.54 - i * 0.015, 0.12, 0.42, i * 0.012, 0.07 + i * 0.125, 0, { boja: b, ivica: 0.045, ry: i * 0.06, tama: 0.2 });
    g.kut('mat', 0.15, 0.01, 0.15, 0.03, 0.385, 0, { boja: '#ffe9b0', ry: PI / 4, tama: 0, baca: false });
  },
  lopata: (g) => {
    g.na(0, 0.02, 0, 0, () => {
      g.kut('metal', 0.26, 0.34, 0.03, 0, 0.16, 0, { boja: M.celik, ivica: 0.02 });
      g.valj('orah', 0.028, 0.028, 0.5, 0, 0.56, 0, { boja: '#ffcf9e', tama: 0 }, 7);
      g.kut('orah', 0.2, 0.05, 0.05, 0, 0.82, 0, { boja: '#ffcf9e', ivica: 0.02, tama: 0 });
    }, 0.86, 0, 0.16);
  },
};
