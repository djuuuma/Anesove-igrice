/**
 * Pravila kao čisto računanje. Partija je generator: javlja redom šta se desilo, a stane kad neko mora nešto
 * izabrati. Isti generator vodi ekran, računare i testove. Kocka ide iz `stanje.rng`, pa sačuvana partija poslije
 * nastavka baca isto.
 */
import { Rng } from '../../../lib/rng';
import { BROJ_POLJA, STRANE, ZADNJI, type Strana } from './table';

export const PUN_ZIVAC = 3;

export interface Stanje {
  tabla: string;
  /** Strane koje igraju, redom. */
  igraju: Strana[];
  /** Koliko figura treba uvesti: 2 = brza, 4 = puna partija. */
  cilj: 2 | 4;
  naRedu: Strana;
  /** Koraci figura po strani: -1 kod kuće, 0–39 na putu, 40–43 u kući. */
  figure: number[][];
  /** 0–3; kad je pun, smije se udariti o sto. */
  zivci: number[];
  rng: number;
}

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

export function novaPartija(o: { tabla: string; igraju: readonly Strana[]; cilj: 2 | 4; seed: number }): Stanje {
  const rng = new Rng(o.seed | 0), igraju = STRANE.filter((s) => o.igraju.includes(s)), naRedu = igraju[rng.int(igraju.length)]!;
  // prva figura je već na startu, da igra odmah krene
  return { tabla: o.tabla, igraju, cilj: o.cilj, naRedu, figure: STRANE.map((s) => (igraju.includes(s) ? [0, -1, -1, -1] : [-1, -1, -1, -1])), zivci: [0, 0, 0, 0], rng: rng.state };
}

/** Polje na putu (0–39) na kojem je figura s tim korakom, ili -1 kad nije na putu. */
export const polje = (strana: Strana, korak: number): number => (korak >= 0 && korak < BROJ_POLJA ? (strana * 10 + korak) % BROJ_POLJA : -1);

/** Tuđa figura na polju na koje bi strana stala tim korakom. */
export function tudja(st: Stanje, strana: Strana, korak: number): [Strana, number] | null {
  const gdje = polje(strana, korak);
  if (gdje < 0) return null;
  for (const s of st.igraju) {
    if (s === strana) continue;
    const i = st.figure[s]!.findIndex((k) => polje(s, k) === gdje);
    if (i >= 0) return [s, i];
  }
  return null;
}

/** Gdje bi figura stala s tim brojem, ili null kad ne može: u kuću se ulazi tačno, a na svoju se ne staje. */
export function cilj(st: Stanje, strana: Strana, figura: number, broj: number): number | null {
  const svoje = st.figure[strana]!, korak = svoje[figura]!;
  if (korak < 0 && broj !== 6) return null;
  const novi = korak < 0 ? 0 : korak + broj;
  return novi > ZADNJI || svoje.includes(novi) ? null : novi;
}
export const potezi = (st: Stanje, strana: Strana, broj: number): number[] => [0, 1, 2, 3].filter((i) => cilj(st, strana, i, broj) !== null);

export const uKuci = (st: Stanje, strana: Strana) => st.figure[strana]!.filter((k) => k >= BROJ_POLJA).length;
export const gotova = (st: Stanje, strana: Strana) => uKuci(st, strana) >= st.cilj;
/** Za poredak na kraju: koliko su figure ukupno prešle. */
export const napredak = (st: Stanje, strana: Strana) => st.figure[strana]!.reduce((a, k) => a + k + 1, 0);
export const poredak = (st: Stanje): Strana[] => [...st.igraju].sort((a, b) => Number(gotova(st, b)) - Number(gotova(st, a)) || napredak(st, b) - napredak(st, a));

/** Nema nikoga na putu, a u kući je sve već do kraja: pomaže samo šestica, pa ima tri pokušaja. */
export function cekaSesticu(st: Stanje, strana: Strana): boolean {
  const f = st.figure[strana]!, kuca = f.filter((k) => k >= BROJ_POLJA);
  return f.every((k) => k < 0 || k >= BROJ_POLJA) && kuca.every((k) => k > ZADNJI - kuca.length);
}

/** Koliko je tuđih figura na jedan do šest polja iza tog koraka (i još neće skrenuti u svoju kuću). */
export function prijetnji(st: Stanje, strana: Strana, korak: number): number {
  const gdje = polje(strana, korak);
  if (gdje < 0) return 0;
  return st.igraju.reduce<number>((n, s) => (s === strana ? n : n + st.figure[s]!.filter((k) => {
    const razmak = (gdje - polje(s, k) + BROJ_POLJA) % BROJ_POLJA;
    return polje(s, k) >= 0 && razmak > 0 && razmak <= 6 && k + razmak < BROJ_POLJA;
  }).length), 0);
}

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

/** Stanje iz zapisa na uređaju; null kad je pokvareno ili je partija već gotova. */
export function izZapisa(z: unknown, tabla: (id: string) => unknown): Stanje | null {
  const o = z as Stanje | null, cio = (n: unknown, od: number, kraj: number) => Number.isInteger(n) && (n as number) >= od && (n as number) <= kraj;
  if (!o || typeof o !== 'object' || typeof o.tabla !== 'string' || !tabla(o.tabla) || !(o.cilj === 2 || o.cilj === 4) || !Number.isInteger(o.rng)) return null;
  if (!Array.isArray(o.igraju) || o.igraju.length < 2 || !STRANE.filter((s) => o.igraju.includes(s)).every((s, i) => o.igraju[i] === s) || !o.igraju.every((s) => cio(s, 0, 3)) || !o.igraju.includes(o.naRedu)) return null;
  const niz = (n: unknown, f: (x: unknown) => boolean) => Array.isArray(n) && n.length === 4 && n.every(f);
  if (!niz(o.zivci, (n) => cio(n, 0, PUN_ZIVAC)) || !niz(o.figure, (l) => niz(l, (k) => cio(k, -1, ZADNJI)))) return null;
  const st: Stanje = { tabla: o.tabla, igraju: [...o.igraju], cilj: o.cilj, naRedu: o.naRedu, figure: o.figure.map((l) => [...l]), zivci: [...o.zivci], rng: o.rng };
  const jedinstveno = (l: number[]) => new Set(l).size === l.length;
  if (!st.figure.every((l) => jedinstveno(l.filter((k) => k >= 0))) || !jedinstveno(STRANE.flatMap((s) => st.figure[s]!.map((k) => polje(s, k)).filter((p) => p >= 0)))) return null;
  return st.igraju.some((s) => gotova(st, s)) ? null : st;
}
