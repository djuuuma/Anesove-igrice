import { PROTIVNICI } from '../data/protivnici';
import { stazeMape } from './put';
import { statTornja } from './statistika';
import type { Meta, Protivnik, Stanje, Toranj } from './types';

/** Šta toranj (ili njegov dodatni napad) može gađati. */
export interface Dohvat {
  domet: number;
  zrak: boolean;
  vidi: boolean;
}

/**
 * Može li se protivnik gađati: leteće samo ako se gađa zrak (spušteni helikopter i bez toga),
 * nevidljive samo ako se vidi ili ih otkriva Golubije oko.
 */
export function mozeGadjatiD(d: Pick<Dohvat, 'zrak' | 'vidi'>, p: Protivnik): boolean {
  const pp = PROTIVNICI[p.vrsta];
  if (pp.leti && !d.zrak && p.prizemljen <= 0) return false;
  if (pp.nevidljiv && !d.vidi && !p.otkriven) return false;
  return true;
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
  const kandidati = st.protivnici.filter((p) => p.hp > 0 && dist(p) <= doh.domet && mozeGadjatiD(doh, p));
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
