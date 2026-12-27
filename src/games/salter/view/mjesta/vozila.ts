import * as THREE from 'three';
import type { Posao } from '../likovi/posao';
import { Gradja } from './gradja';
import { BOK, cetvorougao, mrlja, PRAVAC, SNIJEG, type T3 } from './uprava';

/** Vozila koja dovezu igrača pred zgradu uprave. Prednji kraj je na +x, vrata su okrenuta kameri (+z). */
export interface OpisVozila {
  /** Gdje stane (sredina vozila) i u kojoj traci. */
  x: number;
  z: number;
  tijelo(g: Gradja): Posao<void>;
  tockovi: readonly number[];
  /** Vrata: sredina, visina praga, ravan, i pola širine otvora. */
  vrata: readonly [number, number, number, number];
  krilo(s: 1 | -1): THREE.BufferGeometry;
  farovi: readonly (readonly [number, number, number, number])[];
  auspuh?: T3;
}

export interface OpisAutobusa {
  gore: string;
  dolje: string;
  pruga: string;
  krilo: string;
  snijeg?: boolean;
  bok?: boolean;
  sjena?: string;
}

/* ───────────── autobus ───────────── */

export const DUZ = 11;
/** Prednji kraj je na +x, vrata su okrenuta kameri (+z). Ishodište je tlo ispod sredine. */
export function* autobus(g: Gradja, o: OpisAutobusa): Posao<void> {
  const bijela = o.gore, crvena = o.dolje, hrom = '#c3c8cc', krov = o.snijeg ? '#dfe9f2' : bijela;
  const X0 = -DUZ / 2, X1 = DUZ / 2, Z = 1.25;
  g.kutija(0, 0.42, 0, DUZ - 0.1, 0.95, Z * 2, crvena, undefined, { bez: 'g' });
  g.kutija(0, 1.37, 0, DUZ - 0.06, 0.14, Z * 2 + 0.02, o.pruga, undefined, { bez: 'dg' });
  g.kutija(0, 1.51, 0, DUZ - 0.1, 1.55, Z * 2, bijela, undefined, { bez: 'd' });
  // Zaobljen krov i, zimi, debeo snijeg na njemu.
  g.polje(10, 8, (u, v, q) => {
    const a = Math.PI * v;
    q.set(X0 + 0.12 + (DUZ - 0.24) * u, 3.02 + Math.sin(a) * 0.3, -Math.cos(a) * (Z - 0.02));
  }, (_u, v, _p, c) => c.set(v < 0.12 || v > 0.88 ? bijela : krov));
  if (o.snijeg) g.polje(18, 8, (u, v, q) => {
    const a = Math.PI * (0.14 + 0.72 * v), t = u * 11;
    q.set(X0 + 0.45 + (DUZ - 1.1) * u, 3.02 + Math.sin(a) * (0.44 + 0.05 * Math.sin(t * 1.3) + 0.03 * Math.sin(t * 3.1)) * Math.min(1, Math.min(u, 1 - u) * 16 + 0.55), -Math.cos(a) * (Z + 0.06 + 0.05 * Math.sin(t * 2.2 + v * 4)));
  }, (_u, v, _p, c) => c.set(SNIJEG).lerp(new THREE.Color('#bccde0'), v < 0.1 || v > 0.9 ? 0.6 : 0));
  yield;
  // Prozori s toplim svjetlom i putnicima.
  const prozori = 6;
  for (let i = 0; i < prozori; i++) {
    const w = 1.22, x = X0 + 0.95 + i * 1.32;
    g.lice(cetvorougao(x - w / 2 - 0.05, 1.72, x + w / 2 + 0.05, 2.8, Z + 0.006), '#1c2024');
    g.sjaj = 0.92;
    g.lice(cetvorougao(x - w / 2, 1.77, x + w / 2, 2.75, Z + 0.012), ['#54606a', '#54606a', '#8ba0ae', '#8ba0ae']);
    g.sjaj = 0;
    if (i !== 2) {
      const h = 0.1 * Math.sin(i * 4.1), kapa = (o.snijeg ? ['#6d1f2b', '#33466a', '#000000', '#4d5b3a', '#7a5a2a', '#2f5a5a'] : ['#4a2f20', '#2c2522', '#000000', '#b58a4c', '#6b625c', '#3a2a22'])[i]!;
      const gx = x + 0.12 * Math.sin(i * 2.3);
      g.lice([[gx - 0.3, 1.77, Z + 0.016], [gx + 0.3, 1.77, Z + 0.016], [gx + 0.2, 2.06 + h, Z + 0.016], [gx - 0.2, 2.06 + h, Z + 0.016]], '#2c2620');
      const gl: T3[] = [];
      for (let k = 0; k < 12; k++) gl.push([gx + Math.cos((k / 12) * 6.2832) * 0.15, 2.24 + h + Math.sin((k / 12) * 6.2832) * 0.18, Z + 0.018]);
      g.lice(gl, '#8a604a');
      g.lice([[gx - 0.17, 2.26 + h, Z + 0.022], [gx + 0.17, 2.26 + h, Z + 0.022], [gx + 0.13, 2.45 + h, Z + 0.022], [gx - 0.13, 2.45 + h, Z + 0.022]], kapa);
    }
    // Zamagljeno staklo i snijeg u uglu.
    if (o.snijeg) g.lice([[x - w / 2, 1.77, Z + 0.026], [x - w / 2 + 0.36, 1.77, Z + 0.026], [x - w / 2, 2.0, Z + 0.026]], '#dfeaf2');
  }
  if (o.bok) g.slika([[X0 + 1.2, 0.72, Z + 0.012], [X0 + 5.6, 0.72, Z + 0.012], [X0 + 5.6, 1.3, Z + 0.012], [X0 + 1.2, 1.3, Z + 0.012]], BOK);
  yield;
  // Rupa vrata (krila su posebna) i svjetlo unutra.
  const vx = X1 - 1.55;
  g.kutija(vx, 0.45, Z - 0.02, 1.2, 2.38, 0.06, '#2a2320');
  g.sjaj = 3;
  g.lice(cetvorougao(vx - 0.52, 0.55, vx + 0.52, 2.78, Z + 0.014), ['#6d4a28', '#6d4a28', '#d8a55c', '#d8a55c']);
  for (let i = 0; i < 3; i++) g.lice(cetvorougao(vx - 0.52, 0.55 + i * 0.24, vx + 0.52, 0.72 + i * 0.24, Z + 0.016 + i * 0.002), ['#4a3018', '#8a6238', '#5b3d20'][i]!);
  g.sjaj = 0;
  // Čelo: šoferšajbna, pravac, farovi, branik i registarska.
  const F = X1 + 0.012;
  const cel = (z0: number, y0: number, z1: number, y1: number, x = F): [T3, T3, T3, T3] => [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]];
  g.kutija(X1 - 0.02, 0.45, 0, 0.12, 2.55, Z * 2 - 0.04, bijela, undefined, { bez: 'zdg' });
  g.kutija(X1 - 0.0, 0.45, 0, 0.13, 0.9, Z * 2 - 0.02, crvena, undefined, { bez: 'zg' });
  g.lice(cel(1.12, 1.45, -1.12, 2.5, F + 0.06), ['#2b333b', '#2b333b', '#7d92a2', '#7d92a2']);
  g.sjaj = 0.55;
  g.lice(cel(1.06, 1.5, -1.06, 2.46, F + 0.066), ['#3a464f', '#3a464f', '#8298a8', '#8298a8']);
  g.sjaj = 0;
  g.kutija(F + 0.075, 1.5, 0, 0.02, 0.96, 0.05, '#20252a');
  for (const s of [-1, 1]) {
    const m = new THREE.Matrix4().makeRotationX(s * 0.7).setPosition(F + 0.09, 1.52, s * 0.35);
    g.kutija(0, 0, 0, 0.03, 0.75, 0.03, '#111417', m);
  }
  g.sjaj = 3;
  g.slika(cel(0.95, 2.58, -0.95, 2.96, F + 0.07), PRAVAC, undefined, '#ffffff');
  for (const s of [-1, 1]) {
    const m = new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(F + 0.05, 0.92, s * 0.92);
    g.obrtno(0, 0, 0, [[0.2, 0, hrom], [0.17, 0.05, '#fff3cf'], [0, 0.07, '#fffbe8']], 14, m, true);
  }
  g.sjaj = 0;
  g.slika([[X1 - 3.1, 2.84, Z + 0.02], [X1 - 2.2, 2.84, Z + 0.02], [X1 - 2.2, 3.04, Z + 0.02], [X1 - 3.1, 3.04, Z + 0.02]], PRAVAC);
  g.kutija(F + 0.06, 0.38, 0, 0.18, 0.26, Z * 2 + 0.06, '#3a3f44');
  g.kutija(F + 0.16, 0.44, 0, 0.02, 0.13, 0.62, '#f2f2ee');
  for (const s of [-1, 1]) {
    g.kutija(F + 0.2, 2.2, s * 1.42, 0.09, 0.5, 0.2, '#22272b');
    g.kutija(F + 0.1, 2.62, s * 1.32, 0.3, 0.05, 0.2, '#22272b');
  }
  // Nadkrila, stražnji kraj i sjena na cesti.
  for (const x of [X0 + 2.1, X1 - 2.75]) {
    const t: T3[] = [];
    for (let k = 0; k <= 10; k++) t.push([x + Math.cos((k / 10) * Math.PI) * 0.62, 0.45 + Math.sin((k / 10) * Math.PI) * 0.6, Z + 0.006]);
    g.lice(t, '#101113');
  }
  g.kutija(X0 + 0.04, 0.36, 0, 0.12, 0.25, Z * 2, '#3a3f44');
  g.sjaj = 3;
  for (const s of [-1, 1]) g.kutija(X0 + 0.02, 1.0, s * 1.05, 0.06, 0.3, 0.16, '#a31812');
  g.sjaj = 0;
  mrlja(g, 0, 0.35, DUZ * 0.53, 1.85, o.sjena ?? '#7e8a99', 0.06);
}

export const vozniAutobus = (x: number, z: number, o: OpisAutobusa): OpisVozila => ({
  x, z,
  tijelo: (g) => autobus(g, o),
  tockovi: [-DUZ / 2 + 2.1, DUZ / 2 - 2.75],
  vrata: [DUZ / 2 - 1.55, 0.5, 1.28, 0.54],
  krilo: (s) => krilaBusa(s, o.krilo),
  farovi: [[DUZ / 2 + 0.3, 0.95, 0.95, 3.4], [DUZ / 2 + 0.3, 0.95, -0.95, 3.4]],
  auspuh: [-DUZ / 2 - 0.1, 0.3, 0.7],
});

export function tocak() {
  const g = new Gradja();
  const m = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  g.obrtno(0, 0, 0, [[0.5, 0, '#17181a'], [0.5, 0.26, '#17181a'], [0.42, 0.3, '#22262a'], [0.31, 0.3, '#2c3136'], [0.29, 0.24, '#b9bfc4'], [0.12, 0.2, '#8a9197'], [0.1, 0.3, '#c9ced2'], [0, 0.31, '#c9ced2']], 16, m, true);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    g.kutija(Math.cos(a) * 0.21, Math.sin(a) * 0.21 - 0.03, 0.27, 0.06, 0.06, 0.03, '#40464c');
  }
  return g.zavrsi();
}

/** Krilo vrata autobusa. */
export function krilaBusa(s: number, boja: string) {
  const g = new Gradja();
  g.kutija(s * 0.27, 0, 0, 0.54, 2.3, 0.05, boja, undefined, { bez: '' });
  g.kutija(s * 0.27, 0.5, 0.02, 0.4, 1.62, 0.04, '#8fa3b2', undefined, { bez: 'z' });
  g.kutija(s * 0.27, 0.5, 0.045, 0.36, 0.2, 0.01, '#e3edf4', undefined, { bez: 'z' });
  return g.zavrsi();
}

/* ───────────── tramvaj ───────────── */

/** Niskopodni tramvaj žute i crne boje u tri dijela, kao novi sarajevski (prema fotografijama iz 2024). */
export function* tramvaj(g: Gradja): Posao<void> {
  const Z = 1.2, zuta = '#f2b90f', crna = '#1b1e22', siva = '#4a5056', D = 6.2, R = 0.55;
  for (let m = 0; m < 3; m++) {
    const sr = (m - 1) * (D + R), X0 = sr - D / 2, X1 = sr + D / 2;
    g.kutija(sr, 0.18, 0, D, 0.34, Z * 2 - 0.1, siva, undefined, { bez: 'zdg' });
    g.kutija(sr, 0.5, 0, D, 0.8, Z * 2, zuta, undefined, { bez: 'zdg' });
    g.kutija(sr, 1.3, 0, D, 1.42, Z * 2, crna, undefined, { bez: 'zdg' });
    g.kutija(sr, 2.72, 0, D, 0.34, Z * 2, zuta, undefined, { bez: 'zd', vrh: '#c9cdd0' });
    g.kutija(sr, 3.06, 0, D * 0.72, 0.3, 1.5, '#8b9298', undefined, { bez: 'zd', vrh: '#a5acb1' });
    // Prozori s putnicima; vrata zauzmu dio srednjeg i prednjeg dijela.
    const od = m === 2 ? X0 + 0.25 : X0 + 0.25, kom = m === 2 ? 2 : 4;
    for (let i = 0; i < kom; i++) {
      const w = 1.28, x = od + w / 2 + i * 1.45;
      g.sjaj = 0.85;
      g.lice(cetvorougao(x - w / 2, 1.4, x + w / 2, 2.62, Z + 0.01), ['#3f4d58', '#3f4d58', '#86a0b0', '#86a0b0']);
      g.sjaj = 0;
      const h = 0.08 * Math.sin(i * 4 + m), gx = x + 0.1 * Math.sin(i * 3 + m);
      if ((i + m) % 3) {
        const gl: T3[] = [];
        for (let k = 0; k < 10; k++) gl.push([gx + Math.cos((k / 10) * 6.2832) * 0.14, 2.12 + h + Math.sin((k / 10) * 6.2832) * 0.17, Z + 0.016]);
        g.lice([[gx - 0.28, 1.4, Z + 0.014], [gx + 0.28, 1.4, Z + 0.014], [gx + 0.18, 1.95 + h, Z + 0.014], [gx - 0.18, 1.95 + h, Z + 0.014]], ['#6a3a3a', '#3f5a6d', '#5a5a3a'][(i + m) % 3]!);
        g.lice(gl, '#a87a5c');
      }
    }
    // Harmonika do sljedećeg dijela.
    if (m < 2) for (let i = 0; i < 4; i++) g.kutija(X1 + R * (i + 0.5) / 4, 0.4, 0, R / 5, 2.62, Z * 2 - 0.16, i % 2 ? '#2a2e33' : '#3a4046', undefined, { bez: 'zd' });
    yield;
  }
  const F = 1.5 * D + R;
  // Ugao vrata na prednjem dijelu i svjetlo unutra.
  const vx = F - 1.9;
  g.sjaj = 3;
  g.lice(cetvorougao(vx - 0.62, 0.42, vx + 0.62, 2.6, Z + 0.014), ['#7a5a34', '#7a5a34', '#e0b36a', '#e0b36a']);
  g.sjaj = 0;
  // Zaobljeno čelo: crno staklo, žuta maska i farovi.
  const celo = (y0: number, y1: number, e0: number, e1: number, boja: string) => {
    const n = 6;
    for (let i = 0; i < n; i++) {
      const q = (k: number, e: number, y: number): T3 => {
        const a = (k / n - 0.5) * Math.PI;
        return [F - 0.02 + Math.cos(a) * e, y, -Math.sin(a) * Z];
      };
      g.lice([q(i, e0, y0), q(i + 1, e0, y0), q(i + 1, e1, y1), q(i, e1, y1)], boja);
    }
  };
  celo(0.2, 1.25, 0.95, 0.9, zuta);
  celo(1.25, 2.6, 0.9, 0.55, '#232a31');
  celo(2.6, 3.06, 0.55, 0.35, zuta);
  g.sjaj = 3;
  g.slika([[F + 0.5, 2.5, 0.62], [F + 0.5, 2.5, -0.62], [F + 0.45, 2.78, -0.62], [F + 0.45, 2.78, 0.62]], PRAVAC);
  g.slika([[vx - 3.1, 2.76, Z + 0.01], [vx - 1.5, 2.76, Z + 0.01], [vx - 1.5, 3.04, Z + 0.01], [vx - 3.1, 3.04, Z + 0.01]], PRAVAC);
  for (const s of [-1, 1]) g.kutija(F + 0.62, 0.74, s * 0.72, 0.16, 0.14, 0.34, '#fffbe8');
  g.sjaj = 0;
  // Pantograf do žice.
  for (const s of [-1, 1]) {
    const q = new THREE.Matrix4().makeRotationZ(s * 0.75).setPosition(-6.6 + (s > 0 ? 0.5 : -0.5), 3.3, 0);
    g.kutija(0, 0, 0, 0.05, 1.15, 0.05, '#3a4046', q);
  }
  g.kutija(-6.62, 4.12, 0, 0.12, 0.06, 1.5, '#3a4046');
  mrlja(g, 0, 0.2, F + 0.4, 1.7, '#5c6064', 0.02);
}

const TRAM = 1.5 * 6.2 + 0.55;
export const vozniTramvaj = (x: number, z: number): OpisVozila => ({
  x, z,
  tijelo: tramvaj,
  tockovi: [-8, -5.6, 5.0],
  vrata: [TRAM - 1.9, 0.42, 1.23, 0.62],
  krilo(s) {
    const g = new Gradja();
    g.kutija(s * 0.31, 0, 0, 0.62, 2.2, 0.05, '#1b1e22', undefined, { bez: '' });
    g.kutija(s * 0.31, 0.3, 0.02, 0.46, 1.75, 0.04, '#7f98a8', undefined, { bez: 'z' });
    return g.zavrsi();
  },
  farovi: [[TRAM + 0.9, 0.85, 0.72, 2.6], [TRAM + 0.9, 0.85, -0.72, 2.6]],
});
