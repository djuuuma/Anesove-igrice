/**
 * Uvod igre: jedina animacija pri ulasku (docs/plan-pocetna.md §3a). Pločica se raširi, naslov se
 * složi od slova u stilu igre, junak odigra radnju, a onda se slika na svoj način skloni i otkrije
 * igru. Ovdje je samo opis; vodi ga `launcher/ulaz.ts`.
 */

/** Ton (`f` Hz, može kliziti do `na`) ili šum oko `sum` Hz; `t` i `d` su u milisekundama. */
export type Nota =
  | { t: number; d: number; v: number; f: number; na?: number; w?: OscillatorType }
  | { t: number; d: number; v: number; sum: number; na?: number };

export type OblikIskre = 'kocka' | 'slovo' | 'karta' | 'oblak' | 'zar' | 'snijeg' | 'papir' | 'polje' | 'kliker' | 'latica';

export interface Iskre {
  oblik: OblikIskre;
  boje: readonly string[];
  broj: number;
  /** Početna brzina i teža (px/s i px/s², za ekran visok 800 px). */
  sila: number;
  teza: number;
}

/**
 * Kako se slika skloni: raspadne se u blokove, zatvori u krug, okrene kao karta, odleti s balonom,
 * otvori kao vrata, odnese je snijeg, digne se kao roletna na šalteru ili postane devet kutija
 * sudokua preko cijelog ekrana, pa odu jedna za drugom.
 */
export type Izlaz = 'blokovi' | 'krug' | 'karta' | 'uzlet' | 'vrata' | 'snijeg' | 'roletna' | 'kutije';

export interface Uvod {
  /** Klasa naslova `uvod-<stil>` (uvod.css). */
  stil: string;
  /** Boje slova redom, u krug. */
  boje?: readonly string[];
  /** Dodatak uz slovo (npr. znak karte). */
  uzSlovo?(i: number): string;
  /** Odakle slovo `i` od `n` u redu `red` stigne; zadnji kadar je uvijek mjesto u naslovu. */
  slovo(i: number, n: number, red: number): Keyframe[];
  /** Daleka i bliska slika preko cijelog ekrana: viewBox 0 0 1600 800 i 0 0 1600 200, sredina x = 800. */
  nebo: string;
  prvi: string;
  /** false = bez zraka koje se vrte iza junaka (ravna slika u jednoj boji). */
  zrake?: false;
  iskre: Iskre;
  /** Koliko poslije početka radnje junaka pada udar (iskre, talas, zvuk) i kad kreće izlaz. */
  udar: number;
  kraj: number;
  izlaz: Izlaz;
  /** Zvuk kad slovo `i` legne i kad padne udar. */
  zvukSlova(i: number): Nota;
  zvukUdara: readonly Nota[];
}

/** Ponovljiv slučajan broj 0–1 (isti seed = ista slika). */
export const slucajno = (seed: number) => () => {
  seed = (Math.imul(seed ^ (seed >>> 15), 1 | seed) + 0x6d2b79f5) | 0;
  return ((seed ^ (seed >>> 14)) >>> 0) / 4294967296;
};

export const niz = <T>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i));
