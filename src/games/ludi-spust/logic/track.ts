import { DS, S_MIN } from './constants';
import { clamp, lerp, smooth } from './math';

/**
 * Komad staze: [dužina u m, skretanje u stepenima (minus = lijevo), strmina (pad po metru)].
 * Skretanje se raspoređuje glatko preko cijelog komada, pa se krivine same zaobljavaju.
 */
export type Piece = readonly [length: number, turnDeg: number, grade: number];

/**
 * Staza izračunata unaprijed, tačka na svakih `DS` metara od `S_MIN`.
 * Svijet: x desno, y gore, z naprijed je −z (kao u three.js); smjer 0 = prema −z.
 */
export interface Track {
  /** Broj tačaka. */
  n: number;
  /** Položaj tačaka u svijetu. */
  x: Float64Array;
  y: Float64Array;
  z: Float64Array;
  /** Smjer staze u radijanima (plus = skrenuto desno). */
  heading: Float64Array;
  /** Strmina (pad po metru), izglađena da prelazi između komada ne budu nagli. */
  grade: Float64Array;
  /** Krivina: promjena smjera po metru (plus = desna krivina). */
  curvature: Float64Array;
  /** `s` posljednje tačke. */
  end: number;
}

/** Tačka staze na udaljenosti `s` (linearno između izračunatih tačaka). */
export interface TrackPoint {
  x: number;
  y: number;
  z: number;
  heading: number;
  grade: number;
  curvature: number;
  /** Jedinični vektor udesno (u ravni x-z): bočni pomak u svijetu = (rightX · u, 0, rightZ · u). */
  rightX: number;
  rightZ: number;
}

/** Koliko tačaka (lijevo i desno) ulazi u izglađivanje strmine. */
const GRADE_SMOOTH = 8;

export function buildTrack(pieces: readonly Piece[]): Track {
  const heading: number[] = [];
  const rawGrade: number[] = [];
  let h0 = 0;
  for (const [len, deg, gr] of pieces) {
    const d = (deg * Math.PI) / 180;
    for (let k = 0; k < len; k += DS) {
      heading.push(h0 + d * smooth(k / len));
      rawGrade.push(gr);
    }
    h0 += d;
  }
  heading.push(h0);
  rawGrade.push(pieces[pieces.length - 1][2]);

  const n = heading.length;
  const t: Track = {
    n,
    x: new Float64Array(n),
    y: new Float64Array(n),
    z: new Float64Array(n),
    heading: Float64Array.from(heading),
    grade: new Float64Array(n),
    curvature: new Float64Array(n),
    end: S_MIN + (n - 1) * DS,
  };
  for (let i = 0; i < n; i++) {
    let a = 0;
    for (let k = -GRADE_SMOOTH; k <= GRADE_SMOOTH; k++) a += rawGrade[clamp(i + k, 0, n - 1)];
    t.grade[i] = a / (2 * GRADE_SMOOTH + 1);
  }
  for (let i = 1; i < n; i++) {
    const m = (t.heading[i - 1] + t.heading[i]) / 2;
    t.x[i] = t.x[i - 1] + Math.sin(m) * DS;
    t.z[i] = t.z[i - 1] - Math.cos(m) * DS;
    t.y[i] = t.y[i - 1] - ((t.grade[i - 1] + t.grade[i]) / 2) * DS;
  }
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1);
    const b = Math.min(n - 1, i + 1);
    t.curvature[i] = (t.heading[b] - t.heading[a]) / ((b - a) * DS);
  }
  return t;
}

/** Ukupna dužina komada (m). */
export const piecesLength = (pieces: readonly Piece[]): number => pieces.reduce((a, p) => a + p[0], 0);

/** Tačka staze na `s`; `s` izvan staze se svede na njen početak ili kraj. */
export function trackAt(t: Track, s: number, out: Partial<TrackPoint> = {}): TrackPoint {
  const f = clamp((s - S_MIN) / DS, 0, t.n - 1.0001);
  const i = Math.floor(f);
  const k = f - i;
  const o = out as TrackPoint;
  o.x = lerp(t.x[i], t.x[i + 1], k);
  o.y = lerp(t.y[i], t.y[i + 1], k);
  o.z = lerp(t.z[i], t.z[i + 1], k);
  o.heading = lerp(t.heading[i], t.heading[i + 1], k);
  o.grade = lerp(t.grade[i], t.grade[i + 1], k);
  o.curvature = lerp(t.curvature[i], t.curvature[i + 1], k);
  o.rightX = Math.cos(o.heading);
  o.rightZ = Math.sin(o.heading);
  return o;
}

/** Fizika treba samo strminu i krivinu, a te ne koriste sinus ni kosinus, pa su iste na svakom uređaju. */
export function gradeCurvatureAt(t: Track, s: number): { grade: number; curvature: number } {
  const f = clamp((s - S_MIN) / DS, 0, t.n - 1.0001);
  const i = Math.floor(f);
  const k = f - i;
  return { grade: lerp(t.grade[i], t.grade[i + 1], k), curvature: lerp(t.curvature[i], t.curvature[i + 1], k) };
}

/**
 * Presjek staze od sredine prema ivici: [bočni pomak m, visina m]. Ledeno korito je ravno do
 * 3,9 m, pa se diže u snježni nasip (vrh na ~6,7 m) i spušta prema okolnom terenu.
 */
export const PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [3.9, 0], [4.4, 0.08], [4.9, 0.32], [5.3, 0.68], [5.65, 1.02], [6.1, 1.28], [6.7, 1.32],
  [7.3, 1.08], [8.2, 0.78], [9.5, 0.72],
];

/** Visina presjeka na bočnom pomaku `u` (simetrično lijevo i desno). */
export function profileHeight(u: number): number {
  const a = Math.abs(u);
  for (let i = 1; i < PROFILE.length; i++) {
    if (a <= PROFILE[i][0]) {
      const [x0, h0] = PROFILE[i - 1];
      const [x1, h1] = PROFILE[i];
      return lerp(h0, h1, (a - x0) / (x1 - x0));
    }
  }
  return PROFILE[PROFILE.length - 1][1];
}
