import * as THREE from 'three';
import { RASPORED } from '../../ugovor';
import { hex, smreka, type Gradja } from './gradja';

/**
 * Pogled kroz prozor je maketa s dubinom: predmeti su zadati u ravni prozora (kako se vide s radnog
 * mjesta, x −2,4…7,6 i y 1,4…8,6) i potisnuti u dubinu `z`, pa se slojevi pomjere jedan prema drugom
 * kad se kamera pomjeri. Red pred šalterom zaklanja donju polovinu, pa ono po čemu se mjesto prepoznaje
 * stoji iznad y = 5.
 */
export const OKO = { x: 2.6, y: 8.9, z: 13.1 } as const;
const DO_PROZORA = OKO.z - RASPORED.PROZOR.z;
/** Koliko je predmet na dubini `z` veći da bi u prozoru izgledao isto. */
export const mjera = (z: number) => (OKO.z - z) / DO_PROZORA;
export const X = (x: number, z: number) => OKO.x + (x - OKO.x) * mjera(z);
export const Y = (y: number, z: number) => OKO.y + (y - OKO.y) * mjera(z);

const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
/** Mjesto (x, y u ravni prozora) na dubini z, veličina `v` u mjeri prozora. */
export const mj = (x: number, y: number, z: number, v = 1, ry = 0, rz = 0) => {
  const k = mjera(z) * v;
  return new THREE.Matrix4().compose(new THREE.Vector3(X(x, z), Y(y, z), z), _q.setFromEuler(_e.set(0, ry, rz)), new THREE.Vector3(k, k, k));
};
/** Isto, ali u mjeri same scene (za krive i čestice). */
export const uSceni = (l: readonly (readonly [number, number, number, number])[]) => l.map(([x, y, z, v]) => [X(x, z), Y(y, z), z, v * mjera(z)] as const);

/** Neravnina od −1 do 1. */
export const val = (x: number, s: number) => Math.sin(x * 1.7 + s) * 0.5 + Math.sin(x * 3.9 + s * 2.3) * 0.28 + Math.sin(x * 8.3 + s * 4.1) * 0.13;

export interface Brdo {
  z: number;
  /** Greben: [x, y] u ravni prozora. */
  greben: readonly (readonly [number, number])[];
  dno: number;
  magla: number;
  /** Koliko se puta slika terena ponovi po širini 10. */
  gusto: number;
  sjeme: number;
  neravno?: number;
  /** Koliko smreka (ili krošnji) stoji po grebenu i koliko su visoke. */
  smreka?: number;
  visinaSmreke?: number;
  /** Boja kojom se množi slika: na grebenu i u dolini. */
  boje?: readonly [string, string];
  /** Krošnje po grebenu umjesto smreka: tamna, srednja, svijetla. */
  krosnje?: readonly [string, string, string];
}

export const naGrebenu = (l: Brdo['greben'], x: number) => {
  if (x <= l[0]![0]) return l[0]![1];
  for (let i = 1; i < l.length; i++) {
    const [x1, y1] = l[i]!;
    const [x0, y0] = l[i - 1]!;
    if (x <= x1) {
      const t = (x - x0) / (x1 - x0);
      return y0 + (y1 - y0) * (t * t * (3 - 2 * t) * 0.55 + t * 0.45);
    }
  }
  return l[l.length - 1]![1];
};

const vrhBrda = (b: Brdo, x: number) => naGrebenu(b.greben, x) + val(x, b.sjeme) * (b.neravno ?? 0.16);
/** Padina: strmo gore, blaže prema dolini, s uvalama; `v` je 0 na grebenu i 1 u dnu. */
const dubina = (b: Brdo, x: number, v: number) =>
  b.z + (v * 2.6 + (0.5 + 0.5 * Math.sin(x * 2.3 + b.sjeme + v * 0.9)) * 1.1 * Math.sin(Math.PI * Math.min(1, v * 1.2))) * Math.min(1.4, Math.max(0.2, vrhBrda(b, x) - b.dno) / 2.6);
/** Dubina na kojoj padina u ravni prozora prolazi kroz (x, y): za kuće koje na njoj stoje. */
export const naPadini = (b: Brdo, x: number, y: number) => dubina(b, x, Math.min(1, Math.max(0, 1 - (y - b.dno) / (vrhBrda(b, x) - b.dno))));

export function brdo(g: Gradja, b: Brdo) {
  const x0 = b.greben[0]![0], x1 = b.greben[b.greben.length - 1]![0];
  const vrh = (x: number) => vrhBrda(b, x);
  g.magla = b.magla;
  const nu = Math.round((x1 - x0) * 3.2), nv = 7;
  const gore = hex(b.boje?.[0] ?? '#ffffff'), dolje = hex(b.boje?.[1] ?? '#d9e5ef');
  g.polje(nu, nv, (u, v, q) => {
    const x = x0 + (x1 - x0) * u;
    const h = vrh(x) - b.dno;
    const z = dubina(b, x, v);
    const y = b.dno + h * (1 - v);
    q.set(X(x, z), Y(y, z), z);
  }, (_u, v, _p, c) => c.copy(dolje).lerp(gore, 1 - v * 0.6), (u, v) => {
    const x = x0 + (x1 - x0) * u;
    return [x * 0.1 * b.gusto + b.sjeme * 0.37, 1 - 0.96 * Math.min(1, ((vrh(x) - (b.dno + (vrh(x) - b.dno) * (1 - v))) / 5) * b.gusto)];
  });
  // Pravo drveće po grebenu, da obris bude nazubljen.
  const kom = b.smreka ?? 0;
  for (let i = 0; i < kom; i++) {
    const t = (i + 0.5 + 0.42 * Math.sin(i * 12.9 + b.sjeme)) / kom;
    const x = x0 + (x1 - x0) * t;
    if (Math.sin(x * 2.1 + b.sjeme * 1.7) > 0.82) continue;
    const v = (b.visinaSmreke ?? 0.3) * (0.7 + 0.6 * Math.abs(Math.sin(i * 7.7)));
    const z = b.z + 0.12;
    if (b.krosnje) grudva(g, X(x, z), Y(vrh(x) + v * 0.12, z), z, v * mjera(z) * 0.62, b.krosnje, 6, i);
    else smreka(g, X(x, z), Y(vrh(x) - 0.05, z), z, v * mjera(z), 0.26, i * 1.7, 2, 5, 0.5);
  }
  g.magla = 0;
}

/** Jedna grudva krošnje: tamna dolje, svijetla gore. */
export function grudva(g: Gradja, x: number, y: number, z: number, r: number, b: readonly [string, string, string], strana = 7, okret = 0, m?: THREE.Matrix4, spljosti = 0.86) {
  const h = r * spljosti;
  g.obrtno(x, y, z, [[0, -h * 0.85, b[0]], [r * 0.86, -h * 0.42, b[0]], [r, h * 0.12, b[1]], [r * 0.64, h * 0.7, b[2]], [0, h * 0.95, b[2]]], strana, m, true, okret);
}

export interface Teren {
  /** Lijevi i desni rub. */
  x: readonly [number, number];
  /** [y, z] bliže ivice i dalje ivice. */
  blizu: readonly [number, number];
  daleko: readonly [number, number];
  sjeme: number;
  boja: string;
  /** U ovu boju prelazi u mrljama. */
  mrlje?: string;
  /** Izmaglica daleko i blizu, i njena boja. */
  magla?: readonly [number, number];
  bojaMagle?: string;
  kvrge?: number;
  mreza?: readonly [number, number];
}

/** Glatka ploha (dolina, trg, cesta, pijesak, voda) između dvije dubine. */
export function teren(g: Gradja, o: Teren) {
  const c = hex(o.boja), s = hex(o.mrlje ?? o.boja), m = hex(o.bojaMagle ?? '#cfdbe8');
  const [x0, x1] = o.x, k = o.kvrge ?? 0.05, magla = o.magla ?? [0, 0];
  g.polje(o.mreza?.[0] ?? 16, o.mreza?.[1] ?? 5, (u, v, q) => {
    const x = x0 + (x1 - x0) * u;
    const z = o.daleko[1] + (o.blizu[1] - o.daleko[1]) * v;
    const y = o.daleko[0] + (o.blizu[0] - o.daleko[0]) * v + val(x * 0.8 + v * 2, o.sjeme) * k * (0.4 + v);
    q.set(X(x, z), Y(y, z), z);
  }, (u, v, _p, b) => {
    b.copy(c).lerp(s, 0.22 + 0.2 * Math.sin(u * 17 + v * 8 + o.sjeme));
    b.lerp(m, (magla[0] + (magla[1] - magla[0]) * v) * 0.6);
  });
}
