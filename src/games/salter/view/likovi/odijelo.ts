import { K } from './kosti';
import type { OpisLika } from './lik';
import { mat, mix, type ImeMat, type Modelar } from './modelar';
import { dugme, kragna, kravata, rever, sloj, type Trup } from './odjeca';
import type { Zivot } from './zivot';

/** Zajedničko za sve čelnike: odijelo, značka na reveru i dugme na koje rade svoj posao. */

export interface OpisOdijela {
  sako: string;
  rever: string;
  kosulja: string;
  /** Bez kravate je košulja raskopčana, pa treba i boja kože. */
  kravata?: string;
  pruge?: string;
  maramica?: string;
  koza?: readonly [ImeMat, string];
}

export function odijelo(m: Modelar, t: Trup, o: OpisOdijela) {
  if (o.kravata) {
    sloj(m, t, { boja: o.kosulja, van: 0, od: -0.8, doo: 2.76, luk: 1.1, mreza: [14, 7] });
    kragna(m, o.kosulja, { raskop: 0.2, duga: 0.95 });
    kravata(m, t, o.kravata, 0.045, { dno: -0.1, pruge: o.pruge, sirina: 0.95 });
  } else {
    if (o.koza)
      m.ploha(o.koza[0], 6, 4, (u, v, q) => t.tacka(mix(-0.5, 0.5, u), mix(2.86, 1.85, v), -0.05, q), {
        boja: o.koza[1], kost: K.grudi, okreni: true, uv: [0, 0], bojar: (_p, _n, c, _u, v) => c.multiplyScalar(mix(0.62, 0.86, v)),
      });
    sloj(m, t, { boja: o.kosulja, van: 0.02, od: -0.8, doo: 2.76, otvor: [[-5, 0], [1.95, 0.004], [2.45, 0.17], [2.95, 0.42]], mreza: [20, 9] });
    kragna(m, o.kosulja, { raskop: 0.52, duga: 1.05 });
    lajsna(m, t, o.kosulja, 1.98);
    for (const y of [1.75, 1.2, 0.65]) dugme(m, t, 0, y, 0.08, '#d9d2c2', 0.045);
  }
  const otvor = [[-5, 0.06], [0.1, 0.03], [2.36, 0.5], [2.95, 0.64]] as const;
  sloj(m, t, { boja: o.sako, van: 0.12, otvor, doo: 2.62, nabori: 0.9 });
  rever(m, t, otvor, o.rever, { dno: 0.2 });
  dugme(m, t, 0.03, 0.05, 0.2, '#14161c', 0.09);
  if (o.maramica)
    for (const [dx, r] of [[-0.09, 0.3], [0.05, -0.1], [0.16, -0.45]] as const)
      m.kvadar('tkanina', 0.17, 0.26, 0.04, 0.03, { boja: o.maramica, kost: K.grudi, m: t.na(0.7 + dx, 1.52, 0.17, r) });
}

/** Lajsna s dugmadima preko šava raskopčane košulje ili bluze. */
export const lajsna = (m: Modelar, t: Trup, boja: string, vrh: number) =>
  m.ploha('tkanina', 3, 8, (u, v, q) => t.tacka(mix(-0.065, 0.065, u), mix(vrh, -0.6, v), u > 0 && u < 1 ? 0.075 : 0.02, q), {
    boja, kost: K.grudi, okreni: true, uv: [0.2, 1.4], bojar: (_p, _n, c, u) => c.multiplyScalar(u > 0 && u < 1 ? 1 : 0.8),
  });

/** Mala značka na reveru, bez ikakvog znaka na njoj. */
export const znacka = (m: Modelar, t: Trup, boja = '#e2b64f') =>
  m.elipsoid('metal', 0, 0, 0, 0.06, 0.07, 0.028, 9, 5, { boja, kost: K.grudi, m: t.na(-0.52, 1.95, 0.22) });

/** Kvadar na kosti, da rekviziti ostanu u jednom redu. */
export const kutija = (m: Modelar, mt: ImeMat, kost: number, boja: string, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, r = 0.02) =>
  m.kvadar(mt, w, h, d, r, { boja, kost, m: mat(x, y, z, 0, ry, 0) });

/**
 * Dugme čelnika: `signal` podigne `veselje` na 2,4 (preko 2 ne ide ni od čega drugog), a posao odavde
 * čita koliko je sekundi prošlo od pritiska, ili −1.
 */
export function naDugme(z: Zivot, traje: number) {
  let ostalo = 0;
  return (dt: number) => {
    if (z.veselje >= 2 && ostalo <= 0) ostalo = traje;
    ostalo = Math.max(0, ostalo - dt);
    return ostalo > 0 ? traje - ostalo : -1;
  };
}

export const signalCelnika: OpisLika['signal'] = (z, s) => {
  if (s.tip !== 'celnik') return;
  if (s.faza === 'dugme') z.veselje = 2.4;
  else {
    z.iznenadjenje = 0;
    z.prica = 3;
  }
};
