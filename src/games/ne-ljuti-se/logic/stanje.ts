/** Stanje partije i šta se iz njega može izračunati: gdje je ko, ko kud smije i ko kome prijeti. Bez bacanja i bez redoslijeda. */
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
