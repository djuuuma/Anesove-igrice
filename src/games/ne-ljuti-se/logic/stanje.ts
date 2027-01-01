/** Stanje partije i šta se iz njega može izračunati: gdje je ko, ko kud smije i ko kome prijeti. Bez bacanja i bez redoslijeda. */
import { Rng } from '../../../lib/rng';
import { BROJ_POLJA, STRANE, tablaPo, ZADNJI, type Strana } from './table';

export const PUN_ZIVAC = 3;
/** Koliko krugova štiti hamajlija. */
export const STIT = 3;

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
  /** Najviše kutija na tabli odjednom; 0 = partija bez kutija. */
  kutija: Kutija;
  /** Ko je počeo: pred svaki njegov potez (jedan krug) padne nova kutija. */
  prvi: Strana;
  /** Polja na kojima su kutije. */
  kutije: number[];
  /** Najviše jedna zamka po strani. */
  zamke: { polje: number; strana: Strana }[];
  /** Po figuri: koliko je još krugova štiti hamajlija. */
  stit: number[][];
  /** Moći koje čekaju sljedeći potez, po strani. */
  kafa: boolean[];
  feferon: boolean[];
  namjestena: boolean[];
  rng: number;
}
export type Kutija = 0 | 3 | 6;
export const KUTIJE: readonly Kutija[] = [0, 3, 6];

export function novaPartija(o: { tabla: string; igraju: readonly Strana[]; cilj: 2 | 4; kutija: Kutija; seed: number }): Stanje {
  const rng = new Rng(o.seed | 0), igraju = STRANE.filter((s) => o.igraju.includes(s)), naRedu = igraju[rng.int(igraju.length)]!;
  // prva figura je već na startu, da igra odmah krene
  const figure = STRANE.map((s) => (igraju.includes(s) ? [0, -1, -1, -1] : [-1, -1, -1, -1])), niko = () => STRANE.map(() => false);
  return {
    tabla: o.tabla, igraju, cilj: o.cilj, naRedu, figure, zivci: [0, 0, 0, 0],
    kutija: o.kutija, prvi: naRedu, kutije: [], zamke: [], stit: STRANE.map(() => [0, 0, 0, 0]), kafa: niko(), feferon: niko(), namjestena: niko(),
    rng: rng.state,
  };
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

/** Stoji li na tom polju figura sigurno (šara na Ćilimu). */
export const sigurno = (st: Stanje, gdje: number) => tablaPo(st.tabla)?.sigurna?.includes(gdje) ?? false;
/** Koliko polja dalje odveze čamac ili led s tog polja; 0 = nigdje. */
export const prevoz = (st: Stanje, gdje: number) => tablaPo(st.tabla)?.prevoz?.polja[gdje] ?? 0;
/** Hamajlija ili šara: tuđi potez, Pauk i Zamjena je ne mogu pomaći. */
export const zasticena = (st: Stanje, strana: Strana, figura: number) => st.stit[strana]![figura]! > 0 || sigurno(st, polje(strana, st.figure[strana]![figura]!));

/** Smije li strana stati tu: ne na svoju figuru, ne na zaštićenu i ne preko kraja kuće. */
export function smije(st: Stanje, strana: Strana, korak: number): boolean {
  if (korak > ZADNJI || st.figure[strana]!.includes(korak)) return false;
  const t = tudja(st, strana, korak);
  return !t || !zasticena(st, ...t);
}
/** Gdje bi figura stala s tim brojem, ili null kad ne može. Feferon broj udvostruči. */
export function cilj(st: Stanje, strana: Strana, figura: number, broj: number): number | null {
  const korak = st.figure[strana]![figura]!;
  if (korak < 0 && broj !== 6) return null;
  const novi = korak < 0 ? 0 : korak + broj * (st.feferon[strana] ? 2 : 1);
  return smije(st, strana, novi) ? novi : null;
}
/** Gdje će figura stvarno završiti kad stane na taj korak: čamac i led je odvezu, ako tamo smije stati. */
export function krajnji(st: Stanje, strana: Strana, korak: number): number {
  for (;;) {
    const jos = prevoz(st, polje(strana, korak));
    if (!jos || !smije(st, strana, korak + jos)) return korak;
    korak += jos;
  }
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

/** Polje na koje može pasti kutija, zamka ili prebačena figura: nije start ni posebno polje i na njemu nema ničega. */
export const prazno = (st: Stanje, gdje: number): boolean =>
  gdje % 10 !== 0 && !prevoz(st, gdje) && !sigurno(st, gdje) && !st.kutije.includes(gdje) && !st.zamke.some((z) => z.polje === gdje) && !st.igraju.some((s) => st.figure[s]!.some((k) => polje(s, k) === gdje));
export const praznaPolja = (st: Stanje): number[] => Array.from({ length: BROJ_POLJA }, (_, n) => n).filter((n) => prazno(st, n));

/** Stanje iz zapisa na uređaju; null kad je pokvareno ili je partija već gotova. */
export function izZapisa(z: unknown, tabla: (id: string) => unknown): Stanje | null {
  const o = z as Stanje | null, cio = (n: unknown, od: number, kraj: number) => Number.isInteger(n) && (n as number) >= od && (n as number) <= kraj;
  if (!o || typeof o !== 'object' || typeof o.tabla !== 'string' || !tabla(o.tabla) || !(o.cilj === 2 || o.cilj === 4) || !KUTIJE.includes(o.kutija) || !Number.isInteger(o.rng)) return null;
  const igraju = Array.isArray(o.igraju) ? STRANE.filter((s) => o.igraju.includes(s)) : [];
  if (igraju.length < 2 || igraju.join() !== o.igraju.join() || !igraju.includes(o.naRedu) || !igraju.includes(o.prvi)) return null;
  const niz = (n: unknown, f: (x: unknown) => boolean) => Array.isArray(n) && n.length === 4 && n.every(f), istina = (x: unknown) => typeof x === 'boolean';
  if (!niz(o.zivci, (n) => cio(n, 0, PUN_ZIVAC)) || !niz(o.figure, (l) => niz(l, (k) => cio(k, -1, ZADNJI))) || !niz(o.stit, (l) => niz(l, (n) => cio(n, 0, STIT)))) return null;
  if (!niz(o.kafa, istina) || !niz(o.feferon, istina) || !niz(o.namjestena, istina)) return null;
  const naPutu = (n: unknown) => cio(n, 0, BROJ_POLJA - 1), jedinstveno = (l: number[]) => new Set(l).size === l.length;
  if (!Array.isArray(o.kutije) || o.kutije.length > o.kutija || !o.kutije.every(naPutu) || !jedinstveno(o.kutije)) return null;
  if (!Array.isArray(o.zamke) || !o.zamke.every((x) => x && naPutu(x.polje) && igraju.includes(x.strana)) || !jedinstveno(o.zamke.map((x) => x.strana))) return null;
  if (!o.figure.every((l) => jedinstveno(l.filter((k) => k >= 0))) || !jedinstveno(STRANE.flatMap((s) => o.figure[s]!.map((k) => polje(s, k)).filter((p) => p >= 0)))) return null;
  const st: Stanje = {
    tabla: o.tabla, igraju, cilj: o.cilj, naRedu: o.naRedu, figure: o.figure.map((l) => [...l]), zivci: [...o.zivci],
    kutija: o.kutija, prvi: o.prvi, kutije: [...o.kutije], zamke: o.zamke.map((x) => ({ polje: x.polje, strana: x.strana })),
    stit: o.stit.map((l) => [...l]), kafa: [...o.kafa], feferon: [...o.feferon], namjestena: [...o.namjestena], rng: o.rng,
  };
  return igraju.some((s) => gotova(st, s)) ? null : st;
}
