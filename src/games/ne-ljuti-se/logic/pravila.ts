/**
 * Tok partije kao generator: javlja redom šta se desilo, a stane kad neko mora nešto izabrati. Isti generator vodi
 * ekran, računare i testove. Kocka ide iz `stanje.rng`, pa sačuvana partija poslije nastavka baca isto.
 */
import { Rng } from '../../../lib/rng';
import { cekaSesticu, cilj, gotova, potezi, PUN_ZIVAC, tudja, type Stanje } from './stanje';
import type { Strana } from './table';

export type Dogadjaj =
  /** Počinje potez; stanje u ovom trenutku je ono što se čuva. */
  | { vrsta: 'red'; strana: Strana }
  /** Čeka da igrač baci kocku. */
  | { vrsta: 'baci'; strana: Strana; zasto: 'prvo' | 'pokusaj' | 'sestica' }
  | { vrsta: 'palo'; strana: Strana; broj: number; udarac: boolean }
  /** Pitanje: odgovor je broj figure, 'udari' (samo uz `udarac`) ili null kad nema čime. */
  | { vrsta: 'biraj'; strana: Strana; broj: number; figure: number[]; udarac: boolean }
  | { vrsta: 'korak'; strana: Strana; figura: number; od: number; do: number }
  | { vrsta: 'vracena'; strana: Strana; figura: number; od: number; ko: Strana }
  | { vrsta: 'nista'; strana: Strana; broj: number }
  | { vrsta: 'zivac'; strana: Strana }
  | { vrsta: 'kraj'; strana: Strana };
export type Pitanje = Extract<Dogadjaj, { vrsta: 'biraj' }>;
export type Odgovor = number | 'udari' | null;
export type Tok<T = void> = Generator<Dogadjaj, T, Odgovor | undefined>;

const naljuti = (st: Stanje, strana: Strana) => { st.zivci[strana] = Math.min(PUN_ZIVAC, st.zivci[strana]! + 1); };

function bacanje(st: Stanje): number {
  const rng = new Rng(st.rng), broj = 1 + rng.int(6);
  st.rng = rng.state;
  return broj;
}

function* potez(st: Stanje, strana: Strana): Tok {
  let pokusaja = cekaSesticu(st, strana) ? 3 : 1, zasto: 'prvo' | 'pokusaj' | 'sestica' = 'prvo';
  for (;;) {
    const samoSestica = cekaSesticu(st, strana);
    yield { vrsta: 'baci', strana, zasto };
    let broj = bacanje(st), figura: number | null = null;
    yield { vrsta: 'palo', strana, broj, udarac: false };
    pokusaja--;
    for (;;) {
      const figure = potezi(st, strana, broj), udarac = st.zivci[strana] === PUN_ZIVAC;
      // jedan jedini potez se odigra sam, osim kad se može i udariti o sto
      if (!udarac && figure.length < 2) { figura = figure[0] ?? null; break; }
      const odgovor: Odgovor | undefined = yield { vrsta: 'biraj', strana, broj, figure, udarac };
      if (udarac && odgovor === 'udari') {
        st.zivci[strana] = 0;
        broj = bacanje(st);
        yield { vrsta: 'palo', strana, broj, udarac: true };
        continue;
      }
      figura = typeof odgovor === 'number' && figure.includes(odgovor) ? odgovor : figure[0] ?? null;
      break;
    }
    if (figura !== null) {
      const od = st.figure[strana]![figura]!, novi = cilj(st, strana, figura, broj)!, meta = tudja(st, strana, novi);
      st.figure[strana]![figura] = novi;
      yield { vrsta: 'korak', strana, figura, od, do: novi };
      if (meta) {
        const [s, i] = meta, odakle = st.figure[s]![i]!;
        st.figure[s]![i] = -1;
        naljuti(st, s);
        yield { vrsta: 'vracena', strana: s, figura: i, od: odakle, ko: strana };
      }
      if (gotova(st, strana)) return;
    } else if (!samoSestica) yield { vrsta: 'nista', strana, broj };
    if (broj === 6) {
      pokusaja = cekaSesticu(st, strana) ? 3 : 1;
      zasto = 'sestica';
      continue;
    }
    if (pokusaja > 0 && cekaSesticu(st, strana)) { zasto = 'pokusaj'; continue; }
    if (samoSestica && figura === null) {
      naljuti(st, strana);
      yield { vrsta: 'zivac', strana };
    }
    return;
  }
}

/** Cijela partija od igrača koji je na redu do pobjede; mijenja `st`. */
export function* partija(st: Stanje): Tok {
  for (;;) {
    const strana = st.naRedu;
    yield { vrsta: 'red', strana };
    yield* potez(st, strana);
    if (gotova(st, strana)) return yield* zavrsi(strana);
    st.naRedu = st.igraju[(st.igraju.indexOf(strana) + 1) % st.igraju.length]!;
  }
}
function* zavrsi(strana: Strana): Tok { yield { vrsta: 'kraj', strana }; }
