/** Izazov: izbij sve iz kruga za što manje udaraca, a crni klikeri moraju ostati. Kliker se uvijek vraća na početak. */
import type { Teren, Tijelo } from './fizika';
import { R_CILJA, R_IGRACA } from './partija';
import { brzina, type Udarac } from './udarac';

export type Dvoriste = 'skola' | 'garaze' | 'park' | 'carsija';

export interface Nivo extends Teren {
  dvoriste: Dvoriste;
  krug: readonly [x: number, y: number, r: number];
  /** Odakle se gađa. */
  moj: readonly [x: number, y: number];
  klikeri: readonly (readonly [x: number, y: number])[];
  /** Moraju ostati u krugu. */
  crni?: readonly (readonly [x: number, y: number])[];
  /** Broj udaraca za tri zvjezdice. */
  par: number;
}

export type Zvjezdice = 1 | 2 | 3;
/** Preko par + 2 nivo nije uspio. */
export const DODATNIH = 2;

export interface MojIzazov {
  nivo: Nivo;
  klikeri: Tijelo[];
  crni: Tijelo[];
  moj: Tijelo;
  udaraca: number;
  /** null = još traje */
  kraj: 'uspjeh' | 'crni' | 'potroseno' | null;
}

const tijelo = (x: number, y: number, r: number): Tijelo => ({ x, y, vx: 0, vy: 0, r, van: false });

export const noviIzazov = (nivo: Nivo): MojIzazov => ({
  nivo,
  klikeri: nivo.klikeri.map(([x, y]) => tijelo(x, y, R_CILJA)),
  crni: (nivo.crni ?? []).map(([x, y]) => tijelo(x, y, R_CILJA)),
  moj: tijelo(nivo.moj[0], nivo.moj[1], R_IGRACA),
  udaraca: 0,
  kraj: null,
});

export const tijelaIzazova = (s: MojIzazov): Tijelo[] => [...s.klikeri, ...s.crni, s.moj];

export function uKruguNivoa(n: Nivo, m: Tijelo): boolean {
  const dx = m.x - n.krug[0], dy = m.y - n.krug[1];
  return dx * dx + dy * dy < n.krug[2] * n.krug[2];
}

export function udariIzazov(s: MojIzazov, u: Udarac): void {
  const v = brzina(u.jacina);
  s.moj.vx = u.dx * v;
  s.moj.vy = u.dy * v;
}

export const najviseUdaraca = (n: Nivo) => n.par + DODATNIH;

/** Pozvati kad se sve smiri; vraća klikere koji su izašli ovim udarcem. */
export function zavrsiUdaracIzazova(s: MojIzazov): Tijelo[] {
  const vani = s.klikeri.filter((m) => !m.van && !uKruguNivoa(s.nivo, m));
  for (const m of vani) m.van = true;
  s.udaraca++;
  s.moj.x = s.nivo.moj[0]; s.moj.y = s.nivo.moj[1]; s.moj.vx = 0; s.moj.vy = 0;
  if (s.crni.some((m) => !uKruguNivoa(s.nivo, m))) s.kraj = 'crni';
  else if (s.klikeri.every((m) => m.van)) s.kraj = 'uspjeh';
  else if (s.udaraca >= najviseUdaraca(s.nivo)) s.kraj = 'potroseno';
  return vani;
}

export const zvjezdice = (n: Nivo, udaraca: number): Zvjezdice => (udaraca <= n.par ? 3 : udaraca === n.par + 1 ? 2 : 1);
