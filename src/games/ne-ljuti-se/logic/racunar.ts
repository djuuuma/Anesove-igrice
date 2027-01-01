/**
 * Računari su likovi: ista ocjena poteza, a svako drugačije važe razloge. Kocka i kolo su svima isti i niko ne
 * gleda unaprijed. Mjerenja su u `CODEBASE.md` (`scripts/ne-ljuti-se-simulacija.mjs`).
 */
import { korakNa, type Meta } from './moci';
import type { Odgovor, Pitanje } from './pravila';
import { cilj, krajnji, napredak, polje, potezi, prijetnji, sigurno, tudja, type Stanje } from './stanje';
import { BROJ_POLJA, type Strana } from './table';

export interface Narav {
  /** Koliko voli vratiti tuđu figuru. */
  vracanje: number;
  /** Koliko se plaši da bude vraćen. */
  oprez: number;
  /** Koliko juri figurom koja je najdalje. */
  zurba: number;
  /** Koliko ga vuku kutije. */
  kutije: number;
  /** Ispod ove ocjene najboljeg poteza radije udari o sto. */
  prag: number;
}
/** Po mjestu za stolom: Amra igra na sigurno, Dedo juri u kuću, Komšija vraća koga god stigne i skuplja kutije. */
export const NARAVI: Readonly<Record<Strana, Narav>> = {
  0: { vracanje: 0.7, oprez: 1.6, zurba: 1, kutije: 0.8, prag: 0 },
  1: { vracanje: 0.4, oprez: 0.5, zurba: 2, kutije: 0.6, prag: 8 },
  2: { vracanje: 1.7, oprez: 1, zurba: 1.5, kutije: 1.8, prag: 12 },
  3: { vracanje: 1, oprez: 1, zurba: 1, kutije: 1, prag: 4 },
};

export function ocjena(st: Stanje, strana: Strana, figura: number, broj: number, n: Narav): number {
  const od = st.figure[strana]![figura]!, stane = cilj(st, strana, figura, broj)!, novi = krajnji(st, strana, stane), gdje = polje(strana, novi);
  const opasno = (korak: number) => (st.stit[strana]![figura]! || sigurno(st, polje(strana, korak)) ? 0 : prijetnji(st, strana, korak));
  let v = novi * 0.3 * n.zurba + (opasno(od) - opasno(novi)) * 16 * n.oprez;
  // vrati i onoga na koga stane i onoga kome se doveze
  for (const korak of new Set([stane, novi])) {
    const meta = tudja(st, strana, korak);
    if (meta) v += (60 + st.figure[meta[0]]![meta[1]]!) * n.vracanje;
  }
  if (od < 0) v += 38;
  if (od >= BROJ_POLJA) v -= 12 + novi * 0.3 * n.zurba; // pomjeranje po kući rijetko pomaže
  else if (novi >= BROJ_POLJA) v += 45;
  if (st.zamke.some((z) => z.polje === gdje && z.strana !== strana)) v -= 60 + Math.max(0, od);
  if (st.kutije.includes(gdje)) v += (22 - Math.max(0, od) * 0.5) * n.kutije; // ko je daleko stigao, ima šta izgubiti
  return v;
}

/** Prvi s najvećom ocjenom, ili null kad nema ničega. */
function najbolji<T>(l: readonly T[], f: (x: T) => number): { sta: T; ocjena: number } | null {
  let naj: { sta: T; ocjena: number } | null = null;
  for (const sta of l) {
    const o = f(sta);
    if (!naj || o > naj.ocjena) naj = { sta, ocjena: o };
  }
  return naj;
}

/** Koliko tuđih figura uskoro nailazi na to polje, i koliko bi izgubile. */
const plijen = (st: Stanje, strana: Strana, gdje: number) => st.igraju.reduce<number>((v, s) => (s === strana ? v : v + st.figure[s]!.reduce((a, k) => {
  const jos = korakNa(s, gdje) - k;
  return a + (k >= 0 && k < BROJ_POLJA && jos > 0 && jos <= 12 ? (jos <= 6 ? 1 : 0.6) * (10 + k) : 0);
}, 0)), 0);

export function odluci(st: Stanje, p: Pitanje, narav: Narav = NARAVI[p.strana]): Odgovor {
  const { strana } = p;
  switch (p.vrsta) {
    case 'biraj': {
      const naj = najbolji(p.figure, (i) => ocjena(st, strana, i, p.broj, narav));
      return p.udarac && (!naj || (p.broj < 4 && naj.ocjena < narav.prag)) ? 'udari' : naj?.sta ?? null;
    }
    case 'namjesti':
      // šestica vrijedi više od svog poteza, jer se poslije nje opet baca
      return najbolji([1, 2, 3, 4, 5, 6], (broj) => (najbolji(potezi(st, strana, broj), (i) => ocjena(st, strana, i, broj, narav))?.ocjena ?? -99) + (broj === 6 ? 20 : 0))!.sta;
    case 'gdje':
      return najbolji(p.polja, (gdje) => plijen(st, strana, gdje))?.sta ?? null;
    case 'koga': {
      const moj = st.figure[strana]![p.figura]!;
      const dobit = ([s, i]: Meta) => {
        const njen = st.figure[s]![i]!;
        if (p.moc === 'pauk') return Math.min(8, njen) * (1 + napredak(st, s) / 80);
        return korakNa(strana, polje(s, njen)) - moj + (njen - korakNa(s, polje(strana, moj))) * 0.4;
      };
      const naj = najbolji(p.mete.map((meta, n) => ({ meta, n })), (x) => dobit(x.meta));
      return naj && (p.moc === 'pauk' || naj.ocjena > 0) ? naj.sta.n : null;
    }
  }
}
