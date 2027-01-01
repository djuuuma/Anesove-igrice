import { MANJA_GRANA, NADOGRADNJE, type Korak, type Oblik, type Statistika, udariGrana } from '../data/nadogradnje';
import { TORNJEVI } from '../data/tornjevi';
import type { Toranj, VrstaTornja } from './types';

const OBLIK: Record<VrstaTornja, Oblik> = { cevabdzija: 'cevap', nana: 'papuca', golubar: 'golub', sebilj: 'voda', suvenirnica: 'cevap', kazandzija: 'tacna', harmonikas: 'nota', sahisti: 'figura' };

function osnovna(vrsta: VrstaTornja): Statistika {
  const t = TORNJEVI[vrsta];
  return {
    domet: t.domet, interval: t.interval, udar: { steta: t.steta, tip: t.tip, krug: 0 }, zrak: t.zrak, vidi: t.vidi,
    meta: t.meta, projektil: t.projektil, oblik: OBLIK[vrsta], probija: t.probija ?? 1, lepeza: 1, somun: 0, luk: 0,
    takt: t.takt ?? false, cijelaMapa: false, otkriva: false, ubrzava: 0, zarada: t.zarada ?? 0, mjenjacnica: 0, sezona: 0,
    ...(t.figura && { figure: { najvise: t.figura, odjednom: 1 } }),
  };
}

const kes = new Map<string, Statistika>();

/** Statistika tornja s nadogradnjama `[a, b]` (računa se jednom po kombinaciji, ne mijenjati). */
export function statistika(vrsta: VrstaTornja, grane: readonly [number, number]): Statistika {
  const [a, b] = grane;
  const kljuc = `${vrsta}:${a}:${b}`;
  let s = kes.get(kljuc);
  if (!s) {
    s = osnovna(vrsta);
    const [ga, gb] = NADOGRADNJE[vrsta];
    for (const k of [...ga.koraci.slice(0, a), ...gb.koraci.slice(0, b)]) Object.assign(s, k.izmjene);
    udariGrana(vrsta, a, b, s);
    kes.set(kljuc, s);
  }
  return s;
}

export const statTornja = (t: Toranj) => statistika(t.vrsta, t.grane);

/** Može li grana ići na `nivo` (1–4) uz drugu granu na `druga`: najviše 4/2 ili 2/4. */
export function dozvoljeno(nivo: number, druga: number): boolean {
  return nivo <= 4 && Math.min(nivo, druga) <= MANJA_GRANA;
}

/** Sljedeći korak grane ili null ako je grana puna ili zaključana. */
export function sljedeciKorak(t: Toranj, grana: 0 | 1): Korak | null {
  const nivo = t.grane[grana] + 1;
  if (!dozvoljeno(nivo, t.grane[1 - grana])) return null;
  return NADOGRADNJE[t.vrsta][grana].koraci[nivo - 1];
}
