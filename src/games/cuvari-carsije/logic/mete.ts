import { PROTIVNICI } from '../data/protivnici';
import { podKrovom, stazeMape } from './put';
import { statTornja } from './statistika';
import type { Meta, Protivnik, Stanje, Toranj } from './types';

/** Šta toranj (ili njegov dodatni napad) može gađati. */
export interface Dohvat {
  domet: number;
  zrak: boolean;
  vidi: boolean;
}

/** Vidi ga samo toranj koji „vidi“: SIPA, i svako ko dođe u civilu. */
export const nevidljiv = (p: Protivnik): boolean => !!PROTIVNICI[p.vrsta].nevidljiv || !!p.civil;

/**
 * Može li se protivnik gađati: leteće samo ako se gađa zrak (spušteni helikopter i bez toga),
 * nevidljive samo ako se vidi ili ih otkriva Golubije oko.
 */
export function mozeGadjatiD(d: Pick<Dohvat, 'zrak' | 'vidi'>, p: Protivnik): boolean {
  const pp = PROTIVNICI[p.vrsta];
  if (pp.leti && !d.zrak && p.prizemljen <= 0) return false;
  if (nevidljiv(p) && !d.vidi && !p.otkriven) return false;
  return true;
}

/** „Natkriveno“: protivnike na zemlji ispod krova gađaju samo tornjevi bliži od ovoliko metara. */
export const POD_KROVOM_R = 18;

/**
 * Zaklanja li krov protivnika od tornja na (x, z). Leteći idu iznad krova. Pita se za svaki napad koji
 * kreće s tornja; dugmad sposobnosti i udar u krug oko pogođenog rade i ispod krova.
 */
export function zaklonjen(st: Stanje, p: Protivnik, x: number, z: number): boolean {
  return !PROTIVNICI[p.vrsta].leti && podKrovom(stazeMape(st.mapa)[p.put], p.s) && Math.hypot(p.x - x, p.z - z) > POD_KROVOM_R;
}

/** Može li toranj uopšte gađati protivnika (glavnim napadom). */
export function mozeGadjati(t: Toranj, p: Protivnik): boolean {
  return mozeGadjatiD(statTornja(t), p);
}

/**
 * Do `broj` različitih meta u dometu tornja, po izboru mete: „prvi“ je onaj kome je najmanje
 * ostalo do kraja puta, „zadnji“ obrnuto, „najjači“ ima najviše zdravlja, „najbliži“ je najbliži
 * tornju. Kod jednakih odlučuje ko je prvi, pa manji id (deterministički). `d` mijenja domet i
 * šta se gađa (dodatni napadi); bez toga vrijedi glavni napad tornja.
 */
export function izaberiMete(st: Stanje, t: Toranj, broj = 1, d?: Dohvat): Protivnik[] {
  const s = statTornja(t);
  const doh = d ?? { domet: s.cijelaMapa ? Infinity : s.domet, zrak: s.zrak, vidi: s.vidi };
  if (broj < 1 || doh.domet <= 0) return [];
  const staze = stazeMape(st.mapa);
  const ostalo = (p: Protivnik) => staze[p.put].kraj - p.s;
  const dist = (p: Protivnik) => Math.hypot(p.x - t.x, p.z - t.z);
  const kandidati = st.protivnici.filter((p) => p.hp > 0 && dist(p) <= doh.domet && mozeGadjatiD(doh, p) && !zaklonjen(st, p, t.x, t.z));
  const kljuc: Record<Meta, (p: Protivnik) => number> = {
    prvi: ostalo,
    zadnji: (p) => -ostalo(p),
    najjaci: (p) => -p.hp,
    najblizi: dist,
  };
  const k = kljuc[t.meta];
  kandidati.sort((a, b) => k(a) - k(b) || ostalo(a) - ostalo(b) || a.id - b.id);
  return kandidati.slice(0, broj);
}
