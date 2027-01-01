/**
 * Računari su likovi: ista ocjena poteza, a svako drugačije važe razloge. Kocka je svima ista i niko ne
 * gleda unaprijed. Mjereno na 8.000 brzih partija u četvero: Amra 27, Dedo 27, Komšija 24, četvrti 22 %.
 */
import type { Odgovor, Pitanje } from './pravila';
import { cilj, prijetnji, tudja, type Stanje } from './stanje';
import { BROJ_POLJA, type Strana } from './table';

export interface Narav {
  /** Koliko voli vratiti tuđu figuru. */
  vracanje: number;
  /** Koliko se plaši da bude vraćen. */
  oprez: number;
  /** Koliko juri figurom koja je najdalje. */
  zurba: number;
  /** Ispod ove ocjene najboljeg poteza radije udari o sto. */
  prag: number;
}
/** Po mjestu za stolom: Amra igra na sigurno, Dedo juri u kuću, Komšija vraća koga god stigne. */
export const NARAVI: Readonly<Record<Strana, Narav>> = {
  0: { vracanje: 0.7, oprez: 1.6, zurba: 1, prag: 0 },
  1: { vracanje: 0.4, oprez: 0.5, zurba: 2, prag: 8 },
  2: { vracanje: 1.7, oprez: 1, zurba: 1.5, prag: 12 },
  3: { vracanje: 1, oprez: 1, zurba: 1, prag: 4 },
};

export function ocjena(st: Stanje, strana: Strana, figura: number, broj: number, n: Narav): number {
  const od = st.figure[strana]![figura]!, novi = cilj(st, strana, figura, broj)!, meta = tudja(st, strana, novi);
  let v = novi * 0.3 * n.zurba + (prijetnji(st, strana, od) - prijetnji(st, strana, novi)) * 16 * n.oprez;
  if (meta) v += (60 + st.figure[meta[0]]![meta[1]]!) * n.vracanje;
  if (od < 0) v += 38;
  if (od >= BROJ_POLJA) v -= 12 + novi * 0.3 * n.zurba; // pomjeranje po kući rijetko pomaže
  else if (novi >= BROJ_POLJA) v += 45;
  return v;
}

export function odluci(st: Stanje, p: Pitanje, narav: Narav = NARAVI[p.strana]): Odgovor {
  let naj: number | null = null, ocjenaNaj = -Infinity;
  for (const i of p.figure) {
    const o = ocjena(st, p.strana, i, p.broj, narav);
    if (o > ocjenaNaj) { naj = i; ocjenaNaj = o; }
  }
  return p.udarac && (naj === null || (p.broj < 4 && ocjenaNaj < narav.prag)) ? 'udari' : naj;
}
