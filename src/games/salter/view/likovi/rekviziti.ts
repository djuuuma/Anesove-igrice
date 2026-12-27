import * as THREE from 'three';
import { bojaHex, glatko, mat, mix, zvono, type Modelar } from './modelar';

/**
 * Predmeti koje likovi drže ili imaju pred sobom. Koordinate su u prostoru kosti: za šaku su prsti
 * prema −y, dlan prema −z; za sto je y = 0 ploča pulta. `u` je dodatna matrica.
 */
const spoji = (a: THREE.Matrix4, b: THREE.Matrix4) => new THREE.Matrix4().multiplyMatrices(a, b);

/** List s redovima teksta (bez slike: tanke trake). */
export function list(m: Modelar, kost: number, u: THREE.Matrix4, w = 1.2, h = 1.65, o: { redova?: number; boja?: string; crveno?: number; debljina?: number } = {}) {
  const deb = o.debljina ?? 0.02;
  m.kvadar('papir', w, deb, h, 0.006, { boja: o.boja ?? '#f3ead2', kost, m: spoji(u, mat(0, deb / 2, 0)) });
  const n = o.redova ?? 6;
  for (let i = 0; i < n; i++) {
    const d = i === 0 ? 0.5 : i % 3 === 2 ? 0.55 : 0.78;
    const z = mix(-0.4, 0.34, i / Math.max(1, n - 1)) * h;
    m.ploha('papir', 1, 1, (a, b, q) => {
      q.x = (a - (i === 0 ? 0.5 : 0.4 / 0.78)) * d * w;
      q.y = deb + 0.007;
      q.z = z + (b - 0.5) * (i === 0 ? 0.07 : 0.03);
    }, { boja: o.crveno === i ? '#b3261e' : '#5a5148', kost, m: u, okreni: true });
  }
}

/** Hrpa papira s neravnim ivicama. */
export function hrpa(m: Modelar, kost: number, u: THREE.Matrix4, visina: number, w = 1.2, h = 1.65, boja = '#e9dfc6') {
  const n = Math.max(2, Math.round(visina / 0.09));
  for (let i = 0; i < n; i++)
    m.kvadar('papir', w, visina / n - 0.008, h, 0.01, {
      boja, kost, m: spoji(u, mat(Math.sin(i * 7.3) * 0.035, (i + 0.5) * (visina / n), Math.sin(i * 4.1) * 0.03, 0, Math.sin(i * 2.7) * 0.04, 0)),
      bojar: (_p, _n, c) => c.multiplyScalar(0.86 + 0.14 * Math.abs(Math.sin(i * 2.3))),
    });
  list(m, kost, spoji(u, mat(0, visina, 0, 0, 0.03, 0)), w, h);
}

/** Mali pečat s drškom; osa je z (dlan je iznad drške). */
export function maliPecat(m: Modelar, kost: number, u: THREE.Matrix4) {
  const k = { kost, m: u };
  m.tokareno('sjaj', [[0, 0.86], [0.13, 0.84], [0.19, 0.74], [0.17, 0.62], [0.085, 0.48], [0.075, 0.36], [0.12, 0.26]], 12, { boja: '#7a3a1c', ...k });
  m.tokareno('metal', [[0.12, 0.27], [0.15, 0.25], [0.15, 0.2], [0.12, 0.18]], 12, { boja: '#d8aa4e', ...k });
  m.tokareno('sjaj', [[0.12, 0.2], [0.27, 0.15], [0.29, 0.08], [0.28, 0.05]], 14, { boja: '#5d2a14', ...k });
  m.tokareno('sjaj', [[0.27, 0.05], [0.27, 0], [0, 0]], 14, { boja: '#3b2c74', ...k });
}

export function olovka(m: Modelar, kost: number, u: THREE.Matrix4, boja: string, o: { duz?: number; vrh?: string; kapa?: string } = {}) {
  const L = o.duz ?? 1.25;
  m.tokareno('sjaj', [[0, L], [0.035, L], [0.045, L - 0.03], [0.045, L * 0.62]], 7, { boja: o.kapa ?? boja, kost, m: u });
  m.tokareno('sjaj', [[0.045, L * 0.62], [0.043, 0.17], [0.016, 0.02], [0, 0]], 7, {
    boja, kost, m: u, bojar: (p, _n, c, _u, v) => { if (v > 0.55 && o.vrh) c.copy(bojaHex(o.vrh)); void p; },
  });
}

/** Šoljica na tacni i kašičica (kašičica je na `kostKasike`). Ako se šoljica podiže, tacna je na svojoj kosti. */
export function soljica(m: Modelar, kost: number, u: THREE.Matrix4, kostKasike: number | null, boja = '#f4ecdc', sara = '#24508a', tacna = kost) {
  const s = bojaHex(sara);
  const bojar = (_p: unknown, _n: unknown, c: THREE.Color, a: number, v: number) => {
    if (v < 0.42 && v > 0.2 && Math.sin(a * Math.PI * 2 * 8) > 0.1) c.copy(s);
  };
  m.tokareno('sjaj', [[0.36, 0.08], [0.6, 0.1], [0.62, 0.075], [0.34, 0.02], [0, 0.02]], 18, { boja, kost: tacna, m: u });
  m.tokareno('sjaj', [[0, 0.07], [0.6, 0.1]].reverse() as [number, number][], 18, { boja, kost: tacna, m: spoji(u, mat(0, 0.004, 0)), okreni: true });
  m.tokareno('sjaj', [[0.33, 0.6], [0.345, 0.6], [0.35, 0.5], [0.32, 0.28], [0.2, 0.11], [0.2, 0.07]], 18, { boja, kost, m: u, bojar });
  m.tokareno('sjaj', [[0.33, 0.6], [0.31, 0.5]], 18, { boja, kost, m: u, okreni: true });
  m.tokareno('sjaj', [[0, 0.5], [0.315, 0.5]], 14, { boja: '#3a1c0d', kost, m: u, bojar: (_p, _n, c, _a, v) => { if (v > 0.5) c.lerp(bojaHex('#a8713c'), 0.55); } });
  m.cijev('sjaj', [[0.32, 0.48, 0], [0.5, 0.48, 0], [0.48, 0.24, 0], [0.26, 0.2, 0]], 0.035, 7, 5, { boja, kost, m: u });
  if (kostKasike !== null) kasicica(m, kostKasike, mat());
}

/** Kašičica: vrh u ishodištu, drška uz +y. */
export function kasicica(m: Modelar, kost: number, u: THREE.Matrix4) {
  m.elipsoid('metal', 0, 0.06, 0, 0.055, 0.09, 0.025, 8, 5, { boja: '#d5d8d8', kost, m: u });
  m.cijev('metal', [[0, 0.12, 0], [0, 0.5, 0.01], [0, 1.05, -0.02]], (t) => 0.018 + 0.016 * glatko(0.75, 1, t), 5, 5, { boja: '#d5d8d8', kost, m: u }, [1, 0.6]);
}

export function tastatura(m: Modelar, kost: number, u: THREE.Matrix4) {
  m.kvadar('sjaj', 2.0, 0.12, 0.82, 0.04, { boja: '#8f866f', kost, m: spoji(u, mat(0, 0.09, 0, 0.09, 0, 0)) });
  for (let r = 0; r < 4; r++)
    for (let i = 0; i < 11; i++) {
      const sir = r === 3 && i > 2 && i < 8 ? 0 : 0.145;
      if (!sir && i !== 5) continue;
      const w = sir || 0.85;
      m.kvadar('sjaj', w, 0.07, 0.145, 0.02, {
        boja: i === 0 || i === 10 ? '#b9ae93' : '#ddd3b8', kost, m: spoji(u, mat(-0.86 + i * 0.172, 0.185 - r * 0.017, -0.27 + r * 0.175, 0.09, 0, 0)),
      });
    }
}

/** Rolomjer: kutija u jednoj šaci; traka je zasebna kost `traka` (dužina 1 po x). */
export function metar(m: Modelar, kost: number, u: THREE.Matrix4, traka: number) {
  m.kvadar('sjaj', 0.62, 0.56, 0.3, 0.09, { boja: '#d59a1c', kost, m: u });
  m.tokareno('sjaj', [[0, 0.17], [0.17, 0.17], [0.19, 0.15]], 14, { boja: '#23201c', kost, m: spoji(u, mat(0, 0.02, 0, Math.PI / 2, 0, 0)) });
  m.ploha('sjaj', 24, 2, (a, v, q) => {
    q.x = a;
    q.y = (v - 0.5) * 0.2;
    q.z = 0.03 * Math.cos((v - 0.5) * Math.PI);
  }, {
    boja: '#f0c52c', kost: traka, okreni: true,
    bojar: (_p, _n, c, a, v) => {
      const i = Math.round(a * 24);
      if (i % 2 === 0 && v > 0.6) c.copy(bojaHex('#2b2018'));
      if (i % 8 === 0 && v > 0.3) c.copy(bojaHex('#b3261e'));
    },
  });
  m.ploha('sjaj', 24, 2, (a, v, q) => {
    q.x = a;
    q.y = (v - 0.5) * 0.2;
    q.z = 0.03 * Math.cos((v - 0.5) * Math.PI) - 0.004;
  }, { boja: '#c9a324', kost: traka });
}

export function lupa(m: Modelar, kost: number, u: THREE.Matrix4) {
  m.prsten('metal', 0.42, 0.05, 24, 6, { boja: '#d3a244', kost, m: u });
  for (const s of [-1, 1])
    m.tokareno('staklo', [[0, 0.06 * s], [0.25, 0.04 * s], [0.4, 0]], 18, { boja: '#ffffff', kost, m: spoji(u, mat(0, 0, 0, Math.PI / 2, 0, 0)), okreni: s < 0 });
  m.tokareno('sjaj', [[0.055, 0], [0.085, -0.1], [0.075, -0.5], [0.1, -0.8], [0, -0.86]], 9, { boja: '#3c1d10', kost, m: spoji(u, mat(0, -0.45, 0)) });
}

export function kruska(m: Modelar, kost: number, u: THREE.Matrix4) {
  m.tokareno('sjaj', [[0, 0.98], [0.1, 0.96], [0.17, 0.82], [0.2, 0.66], [0.31, 0.45], [0.36, 0.26], [0.27, 0.07], [0, 0.03]], 16, {
    boja: '#b9a53a', kost, m: u,
    bojar: (p, _n, c, a, v) => {
      c.lerp(bojaHex('#a5512a'), 0.55 * zvono(((a + 0.4) % 1) - 0.5, 0.2) * glatko(0.1, 0.5, v));
      if (Math.sin(a * 57 + v * 41) * Math.sin(a * 23 - v * 67) > 0.72) c.multiplyScalar(0.72);
      void p;
    },
  });
  m.cijev('sjaj', [[0, 0.94, 0], [0.03, 1.1, 0], [0.1, 1.22, 0.02]], 0.028, 4, 5, { boja: '#4a2f1a', kost, m: u });
  m.ploha('sjaj', 4, 6, (a, v, q) => {
    q.x = 0.08 + v * 0.42;
    q.z = (a - 0.5) * 0.24 * Math.sin(Math.PI * Math.min(1, v * 0.95 + 0.05));
    q.y = 1.14 + 0.12 * Math.sin(v * 2.6) - Math.abs(a - 0.5) * -0.08;
  }, { boja: '#47602a', kost, m: u });
}

/** Heftalica; gornja čeljust je na posebnoj kosti (os je straga, ishodište u šarki). */
export function heftalica(m: Modelar, kost: number, gornja: number | null, u: THREE.Matrix4, boja = '#a32018') {
  m.kvadar('sjaj', 0.26, 0.08, 1.15, 0.03, { boja: '#2a2523', kost, m: spoji(u, mat(0, 0.05, 0)) });
  m.kvadar('metal', 0.18, 0.09, 1.0, 0.02, { boja: '#c9cccb', kost: gornja ?? kost, m: spoji(gornja === null ? u : mat(0, 0, 0.5), mat(0, 0.17, 0, gornja === null ? -0.08 : 0, 0, 0)) });
  m.ploha('sjaj', 8, 7, (a, v, q) => {
    const k = (a - 0.5) * Math.PI;
    q.x = Math.sin(k) * 0.14;
    q.z = mix(-0.56, 0.58, v);
    q.y = 0.22 + Math.cos(k) * (0.08 + 0.1 * Math.sin(Math.PI * Math.min(1, v * 0.8 + 0.1)));
  }, { boja, kost: gornja ?? kost, okreni: true, m: gornja === null ? spoji(u, mat(0, 0, 0, -0.08, 0, 0)) : mat(0, 0, 0.5) });
}

/** Telefonska slušalica, luk u ravni yz. */
export function slusalica(m: Modelar, kost: number, u: THREE.Matrix4, boja = '#e6dbc2') {
  m.cijev('sjaj', [[0, 0.72, 0.1], [0, 0.55, -0.1], [0, 0, -0.2], [0, -0.55, -0.1], [0, -0.72, 0.1]], (t) => 0.1 + 0.03 * Math.abs(t - 0.5), 9, 8, { boja, kost, m: u }, [1.15, 0.85], [1, 0, 0]);
  for (const s of [-1, 1])
    m.tokareno('sjaj', [[0, 0.12], [0.17, 0.12], [0.21, 0.05], [0.2, -0.08], [0.1, -0.16], [0, -0.17]], 12, { boja, kost, m: spoji(u, mat(0, s * 0.72, 0.16, Math.PI / 2 - s * 0.12, 0, 0)) });
}

export function rokovnik(m: Modelar, kost: number, u: THREE.Matrix4, boja = '#5e1a22') {
  m.kvadar('leder', 1.9, 0.05, 1.3, 0.02, { boja, kost, m: spoji(u, mat(0, 0.03, 0)) });
  for (const s of [-1, 1]) {
    m.ploha('papir', 6, 1, (a, v, q) => {
      q.x = s * (0.03 + a * 0.86);
      q.y = 0.07 + 0.09 * Math.sin(Math.PI * (0.12 + 0.88 * a)) * (1 - a * 0.45);
      q.z = (v - 0.5) * 1.18;
    }, { boja: '#f5edd8', kost, m: u, okreni: s > 0, bojar: (_p, _n, c, a) => c.multiplyScalar(0.7 + 0.3 * glatko(0, 0.25, a)) });
    for (let i = 0; i < 6; i++)
      m.ploha('papir', 5, 1, (a, v, q) => {
        const k = 0.14 + a * (i % 3 === 1 ? 0.5 : 0.7);
        q.x = s * (0.03 + k * 0.86);
        q.y = 0.076 + 0.09 * Math.sin(Math.PI * (0.12 + 0.88 * k)) * (1 - k * 0.45);
        q.z = -0.42 + i * 0.16 + (v - 0.5) * 0.026;
      }, { boja: s > 0 ? '#3c4a86' : '#6a625a', kost, m: u, okreni: s > 0 });
  }
  m.ploha('tkanina', 1, 4, (a, v, q) => {
    q.x = (a - 0.5) * 0.07 + 0.02;
    q.y = 0.1 - 0.05 * v * v;
    q.z = -0.6 + v * 1.45;
  }, { boja: '#b3261e', kost, m: u, okreni: true });
}

/** Tepsija s pitom u krug i krpom preko ruba. */
export function tepsija(m: Modelar, kost: number) {
  m.tokareno('metal', [[0.86, 0.26], [0.9, 0.27], [0.92, 0.25], [0.84, 0.03], [0, 0.0]], 28, { boja: '#6d6a66', kost });
  m.tokareno('metal', [[0.87, 0.26], [0.8, 0.06], [0, 0.06]], 28, { boja: '#3a3431', kost, okreni: true });
  // Spirala: jedna savijena cijev od sredine prema rubu, zapečena odozgo.
  const t: [number, number, number][] = [];
  for (let i = 0; i <= 44; i++) {
    const a = i * 0.52;
    const r = 0.06 + i * 0.0158;
    t.push([Math.cos(a) * r, 0.17, Math.sin(a) * r]);
  }
  m.cijev('sjaj', t, (k) => 0.093 * glatko(0, 0.05, k) * (1 + 0.06 * Math.sin(k * 190)), 88, 6, {
    boja: '#c98a35', kost, lako: 2,
    bojar: (p, n, c, u, v) => {
      c.lerp(bojaHex('#7d3f12'), 0.62 * glatko(0.35, 1, n.y) * (0.6 + 0.4 * Math.sin(v * 57 + p.x * 9)));
      c.lerp(bojaHex('#e9bf73'), 0.45 * glatko(0.4, -0.1, n.y));
      void u;
    },
  });
}

/** Rolna nacrta, osa y. */
export function rolna(m: Modelar, kost: number, u: THREE.Matrix4, L = 2.3) {
  m.tokareno('papir', [[0.17, L / 2], [0.19, L / 2 - 0.01], [0.19, -L / 2 + 0.01], [0.17, -L / 2]], 14, {
    boja: '#e6dcc2', kost, m: u, bojar: (p, _n, c, a) => { c.multiplyScalar(0.88 + 0.12 * Math.sin(a * 9)); void p; },
  });
  for (const s of [-1, 1])
    m.ploha('papir', 30, 1, (a, v, q) => {
      const r = 0.03 + a * 0.15 + v * 0.018;
      const k = a * Math.PI * 7;
      q.x = Math.cos(k) * r;
      q.z = Math.sin(k) * r;
      q.y = s * (L / 2 - 0.03);
    }, { boja: '#a99c7c', kost, m: u, okreni: s > 0 });
  m.prsten('sjaj', 0.195, 0.018, 14, 4, { boja: '#b3261e', kost, m: spoji(u, mat(0, L * 0.2, 0, Math.PI / 2, 0, 0)) });
  // Odvijen rub s plavim linijama nacrta; vidi se s obje strane.
  for (const okreni of [true, false])
    m.ploha('papir', 5, 8, (a, v, q) => {
      q.x = 0.19 * Math.cos(-0.4) + a * 0.32;
      q.z = 0.12 + 0.13 * Math.sin(a * 2.4);
      q.y = (0.5 - v) * (L - 0.08);
    }, { boja: '#efe6cd', kost, m: u, okreni, bojar: (_p, _n, c, a, v) => { if (Math.round(v * 8) % 2 === 0 && a > 0.1) c.lerp(bojaHex('#3f5f9a'), 0.55); } });
}

export function kljucevi(m: Modelar, kost: number, u: THREE.Matrix4) {
  m.prsten('metal', 0.2, 0.02, 16, 5, { boja: '#d9d9d6', kost, m: u });
  m.kvadar('sjaj', 0.26, 0.44, 0.1, 0.05, { boja: '#1d1b1a', kost, m: spoji(u, mat(0.1, -0.44, 0.03, 0, 0, 0.22)) });
  m.kvadar('metal', 0.1, 0.1, 0.12, 0.03, { boja: '#c9cccb', kost, m: spoji(u, mat(0.09, -0.4, 0.03, 0, 0, 0.22)) });
  for (const [x, r] of [[-0.1, -0.25], [-0.02, 0.02]] as const) {
    m.tokareno('metal', [[0, 0.02], [0.1, 0.02], [0.1, -0.02]], 10, { boja: '#d3a244', kost, m: spoji(u, mat(x, -0.28, 0, Math.PI / 2, 0, r)) });
    m.kvadar('metal', 0.06, 0.4, 0.03, 0.01, { boja: '#d3a244', kost, m: spoji(u, mat(x + Math.sin(r) * 0.28, -0.54, 0, 0, 0, r)) });
  }
}

export function dvogled(m: Modelar, kost: number, u: THREE.Matrix4) {
  for (const s of [-1, 1]) {
    m.tokareno('leder', [[0, 0.42], [0.13, 0.42], [0.15, 0.2], [0.2, 0.06], [0.24, -0.1], [0.25, -0.4]], 12, { boja: '#2a2624', kost, m: spoji(u, mat(s * 0.27, 0, 0)) });
    m.tokareno('metal', [[0.25, -0.38], [0.265, -0.4], [0.265, -0.46], [0.22, -0.46]], 12, { boja: '#d3a244', kost, m: spoji(u, mat(s * 0.27, 0, 0)) });
    m.tokareno('sjaj', [[0.22, -0.43], [0, -0.39]], 12, { boja: '#27435c', kost, m: spoji(u, mat(s * 0.27, 0, 0)) });
  }
  m.kvadar('leder', 0.34, 0.16, 0.12, 0.04, { boja: '#1f1c1a', kost, m: spoji(u, mat(0, 0.12, 0)) });
  m.tokareno('metal', [[0, 0.32], [0.06, 0.32], [0.065, 0.1], [0, 0.1]], 9, { boja: '#d3a244', kost, m: u });
}

/** Svečane makaze; osa y, vrh prema −y. */
export function makaze(m: Modelar, kost: number, u: THREE.Matrix4) {
  for (const s of [-1, 1]) {
    const k = s * 0.16;
    m.ploha('metal', 6, 8, (a, v, q) => {
      const w = 0.11 * (1 - Math.pow(v, 1.6)) + 0.006;
      const c = Math.cos(a * Math.PI * 2), z = Math.sin(a * Math.PI * 2);
      const y = 0.1 - v * 1.35;
      q.x = c * w + s * 0.02 + k * (y - 0.1) * -1;
      q.y = y;
      q.z = z * 0.028 + s * 0.022;
    }, { boja: '#e2c06a', kost, m: u, zatvoren: true, okreni: true });
    m.cijev('metal', [[s * 0.02, 0.08, s * 0.02], [-s * 0.08, 0.3, s * 0.02], [-s * 0.16, 0.46, 0]], 0.05, 4, 6, { boja: '#d3a244', kost, m: u });
    m.prsten('metal', 0.19, 0.045, 18, 6, { boja: '#d3a244', kost, m: spoji(u, mat(-s * 0.23, 0.66, 0)) }, 0.85, 1.15);
  }
  m.tokareno('metal', [[0, 0.07], [0.05, 0.065], [0.055, -0.065], [0, -0.07]], 9, { boja: '#8d6a2a', kost, m: spoji(u, mat(0, 0.08, 0, Math.PI / 2, 0, 0)) });
}

/** Uvo telefona, mobitel i slične pločice: tanka kutija s ekranom. */
export function mobitel(m: Modelar, kost: number, u: THREE.Matrix4) {
  m.kvadar('sjaj', 0.52, 1.02, 0.07, 0.03, { boja: '#17181b', kost, m: u });
  m.ploha('sjaj', 1, 1, (a, v, q) => {
    q.x = (a - 0.5) * 0.45;
    q.y = (0.5 - v) * 0.92;
    q.z = 0.042;
  }, { boja: '#2f5d86', kost, m: u, okreni: true, bojar: (_p, _n, c, _a, v) => { if (v > 0.5) c.multiplyScalar(0.5); } });
}
