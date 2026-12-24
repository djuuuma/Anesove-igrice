import * as THREE from 'three';
import { RAMP_H, RAMP_HW, RAMP_LEN } from '../logic/constants';
import { Lim, type Dio, type P3 } from './karoserija';
import { BIJELO, hash2, K, TAMNO_DRVO, UGALJ, type Put, type Shapes } from './util3d';

/**
 * Modeli predmeta na stazi, osim vozila (`vozila.ts`) i kovanica (`kovanice.ts`). Veličine su kao
 * OBSTACLE_SIZE i MOVER_SIZE u logic/level.ts, a rampa iz logic/constants.ts. Crtaju se preko `put`, u
 * lokalnim koordinatama: naprijed je −z, pa sanke dolaze sa strane +z. Snijeg je dio iste mreže ili
 * stoji jasno iznad podloge: nigdje nema dvije plohe u skoro istoj ravni (to iz daljine treperi).
 */

const gotovi = new Map<string, Dio[]>();

/** Nacrtaj predmet čija se mreža pravi samo jednom. */
function crtaj(put: Put, ime: string, gradi: (l: Lim) => void, y = 0, ry = 0): void {
  let d = gotovi.get(ime);
  if (!d) {
    const l = new Lim();
    gradi(l);
    gotovi.set(ime, (d = l.gotovo()));
  }
  for (const { geo, boja } of d) put(geo, boja, 0, y, 0, 1, 1, 1, ry);
}

/** Grumen uglja: niska piramida okrenuta prema +z (4 trougla). */
const grumen = new THREE.BufferGeometry();
grumen.setAttribute('position', new THREE.Float32BufferAttribute(
  [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].flatMap(([x, y], i, t) => [x, y, 0, ...t[(i + 1) % 4], 0, 0, 0, 1]), 3,
));

/** Snješko s bordo fesom, šalom i rukama od grana; gleda prema igraču. */
export function snjesko(put: Put, GEO: Shapes, sc = 1): void {
  const p = (g: THREE.BufferGeometry, boja: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0, rx = 0, rz = 0) =>
    put(g, boja, x * sc, y * sc, z * sc, sx * sc, sy * sc, sz * sc, ry, rx, rz);
  p(GEO.ball, BIJELO, 0, 0.42, 0, 1.02, 0.92, 1.0);
  p(GEO.ball, BIJELO, 0, 1.04, 0, 0.74, 0.7, 0.74, 0.6);
  p(GEO.ball, BIJELO, 0, 1.51, 0, 0.52, 0.5, 0.52, 1.1);
  p(GEO.fes, K.bordo, 0, 1.77, 0, 1, 0.9, 1);
  p(GEO.box, UGALJ, 0.13, 1.79, 0.14, 0.035, 0.2, 0.035, 0, 0.3);
  // ugljen (oči, osmijeh i dugmad), mrkva i šal s krajem koji visi
  for (const [x, y, z, v] of [
    [-0.09, 1.58, 0.225, 0.075], [0.09, 1.58, 0.225, 0.075], [-0.1, 1.43, 0.22, 0.045], [-0.035, 1.405, 0.225, 0.045], [0.035, 1.405, 0.225, 0.045],
    [0.1, 1.43, 0.22, 0.045], [0, 0.92, 0.345, 0.075], [0, 1.1, 0.345, 0.075],
  ]) p(grumen, UGALJ, x, y, z, v, v, 0.05);
  p(GEO.cone, '#d9742a', 0, 1.51, 0.36, 0.09, 0.28, 0.09, 0, Math.PI / 2);
  p(GEO.cyl, K.oker, 0, 1.31, 0, 0.58, 0.11, 0.58);
  p(GEO.box, K.oker, 0.17, 1.13, 0.35, 0.13, 0.34, 0.05, 0.3, -0.12);
  p(GEO.box, K.bordo, 0.17, 1.0, 0.405, 0.16, 0.05, 0.09, 0.3, -0.12);
  for (const s of [-1, 1]) {
    p(GEO.cyl5, '#4b3527', s * 0.42, 1.24, 0, 0.045, 0.4, 0.045, 0, 0, -s * 0.9);
    p(GEO.cyl5, '#4b3527', s * 0.5, 1.37, 0, 0.03, 0.16, 0.03, 0, 0, s * 0.1);
  }
}

/** Drveni sanduk: okvir od dasaka, uvučene strane s kosom daskom i jastuk snijega. */
export function sanduk(put: Put, _GEO: Shapes, y0 = 0, ry = 0): void {
  crtaj(put, 'sanduk', sandukMreza, y0, ry);
}

function sandukMreza(l: Lim): void {
  const a = 0.53, b = 0.41, H = 1.0, d0 = 0.11, d1 = 0.89, u = 0.05;
  l.srz = { x: 0, y: 0.5, z: 0, pola: 0 };
  for (let s = 0; s < 4; s++) {
    const c = [1, 0, -1, 0][s], q = [0, 1, 0, -1][s];
    // strana u ravni: x je uz stranicu, y je visina, `dub` je dubina ispod okvira
    const t = (x: number, y: number, dub = 0): P3 => [x * c + (a - dub) * q, y, -x * q + (a - dub) * c];
    const okvir = '#6f4528', okvir2 = '#7b4e2f';
    if (s === 2) {
      // prednja strana (−z) se u vožnji nikad ne vidi
      l.cetvorka(okvir, t(-a, 0), t(a, 0), t(a, H), t(-a, H));
      continue;
    }
    l.cetvorka(okvir2, t(-a, 0), t(-b, 0), t(-b, H), t(-a, H));
    l.cetvorka(okvir2, t(b, 0), t(a, 0), t(a, H), t(b, H));
    l.cetvorka(okvir, t(-b, 0), t(b, 0), t(b, d0), t(-b, d0));
    l.cetvorka(okvir, t(-b, d1), t(b, d1), t(b, H), t(-b, H));
    // udubljenje: dva ruba koja se vide odozgo i sa strane
    l.srz = { x: t(0, 0)[0], y: 2, z: t(0, 0)[2], pola: 0 };
    l.cetvorka('#4f311d', t(-b, d1), t(b, d1), t(b, d1, u), t(-b, d1, u));
    l.srz = { x: t(0, 0)[0], y: -2, z: t(0, 0)[2], pola: 0 };
    l.cetvorka('#8a5b38', t(-b, d0), t(b, d0), t(b, d0, u), t(-b, d0, u));
    for (const k of [-1, 1]) {
      const [x, , z] = t(k * 3, 0);
      l.srz = { x, y: 0.5, z, pola: 0 };
      l.cetvorka('#5a3823', t(k * b, d0), t(k * b, d1), t(k * b, d1, u), t(k * b, d0, u));
    }
    l.srz = { x: 0, y: 0.5, z: 0, pola: 0 };
    // daske u udubljenju; kosa daska je dio iste ravni
    const w = 0.09, k = (d1 - d0) / (2 * b);
    const kosa = (x: number, dy: number) => Math.min(d1, Math.max(d0, d0 + (x + b) * k + dy));
    const X = [-b, -b + w / k, b - w / k, b];
    for (let i = 1; i < X.length; i++) {
      const [x0, x1] = [X[i - 1], X[i]], g0 = kosa(x0, w), g1 = kosa(x1, w), n0 = kosa(x0, -w), n1 = kosa(x1, -w);
      l.cetvorka(i % 2 ? '#a87748' : '#9b6b43', t(x0, d0, u), t(x1, d0, u), t(x1, n1, u), t(x0, n0, u));
      l.cetvorka('#c08d58', t(x0, n0, u), t(x1, n1, u), t(x1, g1, u), t(x0, g0, u));
      l.cetvorka(i % 2 ? '#9b6b43' : '#a87748', t(x0, g0, u), t(x1, g1, u), t(x1, d1, u), t(x0, d1, u));
    }
  }
  jastuk(l, H, a, a, 0.08, 0.09);
  l.zatvori(20, false);
}

/** Snijeg na ravnom krovu ili poklopcu: strane i gornja ploha, bez dna. */
function jastuk(l: Lim, y: number, a: number, b: number, deb: number, kos: number): void {
  l.srz = { x: 0, y: y - 1, z: 0, pola: 0 };
  const d: P3[] = [[-a, y, -b], [a, y, -b], [a, y, b], [-a, y, b]];
  const g: P3[] = d.map(([x, , z]) => [x - Math.sign(x) * kos, y + deb, z - Math.sign(z) * kos]);
  for (let i = 0; i < 4; i++) l.cetvorka(BIJELO, d[i], d[(i + 1) % 4], g[(i + 1) % 4], g[i]);
  l.cetvorka(BIJELO, g[0], g[1], g[2], g[3]);
}

/** Drveni dućan (čaršija): ćepenak s robom, prugasta tenda i krov pod debelim snijegom. */
export function kiosk(put: Put, GEO: Shapes): void {
  put(GEO.box, '#77726b', 0, 0.12, -0.08, 1.84, 0.24, 1.72);
  put(GEO.box, '#2f5d4a', 0, 1.24, -0.1, 1.74, 2.0, 1.62);
  // stubovi i tople police u izlogu
  for (const x of [-0.84, 0.84]) for (const z of [-0.88, 0.7]) put(GEO.box, '#244838', x, 1.24, z, 0.12, 1.97, 0.12);
  put(GEO.box, '#f0cd86', 0, 1.42, 0.71, 1.44, 0.92, 0.06);
  put(GEO.box, '#5b3a26', 0, 1.42, 0.755, 1.4, 0.05, 0.05);
  for (const [x, y, b] of [[-0.5, 1.1, K.bakar], [-0.2, 1.1, K.bordo], [0.12, 1.1, K.oker], [0.46, 1.1, K.bakar], [-0.38, 1.54, K.teget], [0.02, 1.54, K.bakar], [0.4, 1.54, K.bordo]] as const) {
    put(GEO.cyl5, b, x, y + 0.03, 0.8, 0.16, 0.2, 0.16);
  }
  // ćepenak (pult) i tenda od pruga
  put(GEO.box, '#7a4e2d', 0, 0.88, 0.84, 1.66, 0.09, 0.34);
  put(GEO.box, '#5b3a26', 0, 0.6, 0.75, 1.5, 0.46, 0.08);
  for (let i = 0; i < 6; i++) put(GEO.box, i % 2 ? K.krem : K.bordo, -0.76 + i * 0.304, 1.99, 0.86, 0.304, 0.05, 0.5, 0, 0.42);
  // streha i snijeg preko cijelog krova (jedan oblik, ispod nema drugog krova)
  put(GEO.box, '#5b3a26', 0, 2.27, -0.02, 2.06, 0.1, 1.98);
  put(GEO.box, BIJELO, 0, 2.38, -0.02, 2.1, 0.12, 2.02);
  put(GEO.roof, BIJELO, 0, 2.43, -0.02, 2.0, 0.3, 1.92);
}

/** Kamen (stari most): izlomljena stijena; ono što gleda gore je pod snijegom. */
export function kamen(put: Put, _GEO: Shapes): void {
  crtaj(put, 'kamen', (l) => {
    const g = new THREE.IcosahedronGeometry(1, 1).toNonIndexed(), a = g.attributes.position;
    const v = new THREE.Vector3(), t: P3[] = [];
    l.srz = { x: 0, y: 0.35, z: 0, pola: 0 };
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i);
      const r = 0.86 + 0.2 * hash2(Math.round(v.x * 40), Math.round(v.y * 40 + v.z * 97));
      t.push([v.x * r * 0.8, Math.max(0, 0.52 + v.y * r * 0.66), v.z * r * 0.76]);
    }
    for (let i = 0; i < t.length; i += 3) {
      const [p, q, r] = [t[i], t[i + 1], t[i + 2]], y = (p[1] + q[1] + r[1]) / 3;
      const n = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).cross(new THREE.Vector3(r[0] - p[0], r[1] - p[1], r[2] - p[2])).normalize();
      l.tri(n.y > 0.55 && y > 0.6 ? BIJELO : ['#8f8a84', '#a29c94', '#7f7a76'][Math.floor(hash2(i, 7) * 3)], p, q, r);
    }
    l.zatvori(5, false);
  });
}

/** Jelka na stazi (planina): niža i šira od onih u šumi, sa snijegom na vrhu svakog sprata grana. */
export function jelka(put: Put, GEO: Shapes): void {
  put(GEO.cyl5, '#4a3324', 0, 0.3, 0, 0.26, 0.6, 0.26);
  crtaj(put, 'jelka', (l) => {
    const N = 10;
    for (let k = 0; k < 4; k++) {
      const y = 0.36 + k * 0.62, r = 0.8 - k * 0.17, vis = 1.0 - k * 0.02, tama = ['#264c3c', '#2f5d4a'][k % 2];
      const prsten = (q: number, h: number, nazub: number) => Array.from({ length: N }, (_, i): P3 => {
        const u = ((i + k * 0.5) / N) * Math.PI * 2, z = i % 2 ? 1 - nazub : 1;
        return [Math.cos(u) * r * q * z, y + vis * h + (i % 2 ? vis * nazub * 0.4 : 0), Math.sin(u) * r * q * z];
      });
      const a = prsten(1, 0, 0.24), b = prsten(0.6, 0.34, 0.28), vrh: P3 = [0, y + vis, 0], dno: P3 = [0, y + vis * 0.18, 0];
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N;
        l.srz = { x: 0, y: y + vis * 0.3, z: 0, pola: 0 };
        l.cetvorka(tama, a[i], a[j], b[j], b[i]);
        l.tri(BIJELO, b[i], b[j], vrh);
        l.srz = { x: 0, y: y + 5, z: 0, pola: 0 };
        l.tri('#1c392d', a[i], a[j], dno);
      }
    }
    l.zatvori(5, false);
  });
}

/** Bala sijena (bob-staza): valjak poprijeko staze, s vezicama, namotajima na krajevima i snijegom. */
export function bala(put: Put, _GEO: Shapes): void {
  crtaj(put, 'bala', (l) => {
    const N = 12, X = [-1, -0.62, -0.53, 0.53, 0.62, 1];
    const t = (x: number, i: number, q = 1): P3 => {
      const u = ((i + 0.5) / N) * Math.PI * 2;
      return [x, 0.47 + Math.sin(u) * 0.47 * q, Math.cos(u) * 0.6 * q];
    };
    l.srz = { x: 0, y: 0.47, z: 0, pola: 0 };
    for (let i = 0; i < N; i++) {
      const u = ((i + 1) / N) * 360;
      if (u > 45 && u < 135) continue; // ovdje je snijeg
      for (let k = 1; k < X.length; k++) {
        l.cetvorka(k % 2 ? (i % 2 ? '#c9a24f' : '#bd9544') : '#7d5c24', t(X[k - 1], i), t(X[k], i), t(X[k], i + 1), t(X[k - 1], i + 1));
      }
    }
    for (const s of [-1, 1]) for (let i = 0; i < N; i++) {
      l.cetvorka('#c9a24f', t(s, i), t(s, i + 1), t(s, i + 1, 0.68), t(s, i, 0.68));
      l.cetvorka('#a98138', t(s, i, 0.68), t(s, i + 1, 0.68), t(s, i + 1, 0.36), t(s, i, 0.36));
      l.tri('#d8b566', t(s, i, 0.36), t(s, i + 1, 0.36), [s, 0.47, 0]);
    }
    // snijeg: nastavak valjka, malo deblji
    const s: ZaSnijeg[] = [1, 2, 3, 4].map((i) => [t(0, i), t(0, i, 1.13)]);
    for (let i = 1; i < s.length; i++) {
      const [[a, A], [b, B]] = [s[i - 1], s[i]];
      l.cetvorka(BIJELO, [-0.95, A[1], A[2]], [0.95, A[1], A[2]], [0.95, B[1], B[2]], [-0.95, B[1], B[2]]);
      for (const k of [-1, 1]) l.cetvorka(BIJELO, [k, a[1], a[2]], [k, b[1], b[2]], [k * 0.95, B[1], B[2]], [k * 0.95, A[1], A[2]]);
    }
    for (const [a, A] of [s[0], s[3]]) l.cetvorka(BIJELO, [-1, a[1], a[2]], [1, a[1], a[2]], [0.95, A[1], A[2]], [-0.95, A[1], A[2]]);
    l.zatvori(5, false);
  });
}
/** Tačka na bali i ista tačka na vrhu snijega. */
type ZaSnijeg = [P3, P3];

/** Skijaš koji prelazi stazu (planina): skije uz pravac kretanja (−z), štapovi, jakna, kaciga i naočale. */
export function skijas(put: Put, GEO: Shapes, jakna: string): void {
  for (const x of [-0.15, 0.15]) {
    put(GEO.box, '#c0392b', x, 0.035, 0.03, 0.1, 0.04, 1.56);
    put(GEO.box, '#c0392b', x, 0.09, -0.8, 0.1, 0.04, 0.2, 0, 0.5);
    put(GEO.box, '#e8e4da', x, 0.14, 0.08, 0.13, 0.17, 0.3);
    put(GEO.box, '#2b2f36', x, 0.4, 0.0, 0.15, 0.44, 0.18, 0, -0.32);
    put(GEO.box, '#2b2f36', x, 0.72, 0.03, 0.17, 0.4, 0.2, 0, 0.42);
  }
  put(GEO.box, jakna, 0, 1.12, 0.02, 0.44, 0.6, 0.28, 0, -0.35);
  put(GEO.box, '#e8e4da', 0, 1.14, 0.02, 0.45, 0.1, 0.29, 0, -0.35);
  put(GEO.ball0, '#e8c9a8', 0, 1.52, -0.16, 0.25, 0.27, 0.25);
  put(GEO.ball, K.bordo, 0, 1.62, -0.14, 0.33, 0.3, 0.35);
  put(GEO.box, '#1b2330', 0, 1.56, -0.28, 0.24, 0.09, 0.06);
  for (const s of [-1, 1]) {
    put(GEO.box, jakna, s * 0.28, 1.12, -0.16, 0.12, 0.42, 0.13, 0, 0.75);
    put(GEO.ball0, '#2b2f36', s * 0.31, 0.98, -0.34, 0.12, 0.12, 0.12);
    put(GEO.cyl5, '#9aa0a8', s * 0.36, 0.56, 0.02, 0.03, 1.14, 0.03, 0, -0.72);
  }
}

/** Drvena rampa: klin koji se diže naprijed, s daskama u prugama, rubovima i stubovima. */
export function rampa(put: Put, GEO: Shapes): void {
  put(GEO.wedge, '#8a5d3b', 0, 0, 0, RAMP_HW * 2, RAMP_H, RAMP_LEN);
  const a = Math.atan2(RAMP_H, RAMP_LEN), L = Math.hypot(RAMP_H, RAMP_LEN), N = 7;
  for (let k = 0; k < N; k++) {
    const t = (k + 0.5) / N;
    put(GEO.box, k % 2 ? K.krem : K.bordo, 0, t * RAMP_H + 0.025, -t * RAMP_LEN, RAMP_HW * 2 - 0.16, 0.05, L / N - 0.05, 0, a);
  }
  for (const s of [-1, 1]) {
    put(GEO.box, TAMNO_DRVO, s * RAMP_HW, RAMP_H / 2 + 0.03, -RAMP_LEN / 2, 0.14, 0.18, L, 0, a);
    put(GEO.box, TAMNO_DRVO, s * RAMP_HW, RAMP_H * 0.55, -RAMP_LEN + 0.06, 0.16, RAMP_H * 1.1, 0.16);
    put(GEO.box, K.oker, s * RAMP_HW, RAMP_H * 1.1 + 0.05, -RAMP_LEN + 0.08, 0.2, 0.1, 0.2);
  }
}
