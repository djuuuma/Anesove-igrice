import { nextRandom } from '../../../lib/rng';
import type { ClanId, DogadjajId, MjestoPravila, Pojacanje, Signal, Stanje, StanjePapira, StanjePravila } from '../ugovor';

/** Ono što ide u zapis, a prikaz ne treba znati. */
export interface Tajno {
  /** Stanje generatora slučajnih brojeva (`lib/rng.ts`). */
  sjeme: number;
  /** Igrač je nešto uradio: tek tada postoji šta sačuvati i nastaviti. */
  pocela: boolean;
  /** Do sljedeće ponude događaja i do sljedećih „tri verzije“ (ms). */
  doDogadjaja: number;
  doTriVerzije: number;
  /** Broj svih događaja do sada, i zadnjih nekoliko, da se ne ponavljaju. */
  brojDogadjaja: number;
  nedavni: DogadjajId[];
  /** Ova ponuda je već zamjena za propuštenu (štela „Pita za komisiju“). */
  zamjenska: boolean;
  /** Trebinje: koliko se puni ladica koja je sada otvorena. */
  punjenjeMs: number;
  /** Sarajevo: broj svih velikih predmeta do sada. */
  brojPredmeta: number;
  /** Neum, „Turistička taksa“: koliko još stranaka plaća dodatno. */
  taksa: number;
  /** Sjeme ponude na pregovorima (0 = još nije izvučena): ista ostaje do potpisa, da se resori ne mogu „mućkati“. */
  pregovori: number;
}

/** Predsjedništvo: ono što stoji iza igala. */
export interface TrenSjednice {
  /** Gdje je koja igla u svom kretanju (radijani) i koliko je već ms van zelenog. */
  ugao: Record<ClanId, number>;
  van: Record<ClanId, number>;
  /** Kome je koja brzina: raste sa svakom rotacijom, pa svako dobije svaku. */
  red: number;
  odPecata: number;
  /** Pogrešnih pečata zaredom. */
  gresaka: number;
  doPauze: number;
}

/** Važi samo dok je igra otvorena. */
export interface Tren {
  drzi: boolean;
  doDrzanja: number;
  /** Pečati koji se trenutno smiju udariti (najviše 10 u sekundi). */
  zetoni: number;
  odPecata: number;
  /** Vrijeme koje još nije postalo korak: dodir između dva koraka tako zna svoj tačan trenutak. */
  ostatakMs: number;
  /** Banja Luka: zadnji uhvaćeni otkucaj i koliko ih je zaredom prošlo bez dodira. */
  uhvacen: number;
  praznih: number;
  sjednica: TrenSjednice | null;
}

/** Sve što logika mijenja. `st` se nikad ne mijenja na mjestu, nego se zamijeni novim objektom. */
export interface Partija {
  st: Stanje;
  tajno: Tajno;
  tren: Tren;
  /** Čekaju da se korak ili akcija završi, pa ih jezgro pošalje. */
  signali: Signal[];
}

export const promijeni = (p: Partija, d: Partial<Stanje>) => { p.st = { ...p.st, ...d }; };
export const promijeniPravilo = <M extends MjestoPravila>(p: Partija, m: M, polje: NonNullable<StanjePravila[M]>) =>
  promijeni(p, { pravilo: { ...p.st.pravilo, [m]: polje } });
export const javi = (p: Partija, s: Signal) => { p.signali.push(s); };

export function dodajKm(p: Partija, km: number) {
  promijeni(p, { km: p.st.km + km, zaradjeno: p.st.zaradjeno + km });
}

/** Isto pojačanje se obnovi, ne sabira se. */
export function pojacaj(p: Partija, izvor: Pojacanje['izvor'], na: Pojacanje['na'], mnozilac: number, ms: number) {
  promijeni(p, {
    pojacanja: [...p.st.pojacanja.filter((x) => x.izvor !== izvor || x.na !== na), { izvor, na, mnozilac, preostaloMs: ms, ukupnoMs: ms }],
  });
}

/* Slučajnost je uvijek iz sjemena u zapisu, pa se ista partija može ponoviti. */

export function izvuci(t: { sjeme: number }): number {
  const [v, s] = nextRandom(t.sjeme);
  t.sjeme = s;
  return v;
}
export const cijeli = (t: { sjeme: number }, max: number) => Math.floor(izvuci(t) * max);
export const izmedju = (t: { sjeme: number }, od: number, ddo: number) => od + izvuci(t) * (ddo - od);

export const noviPapir = (t: { sjeme: number }, broj: number): StanjePapira => ({ broj, sjeme: cijeli(t, 1e6), jezik: null });

export const noviTren = (): Tren => ({ drzi: false, doDrzanja: 0, zetoni: 2, odPecata: Infinity, ostatakMs: 0, uhvacen: -1, praznih: 0, sjednica: null });
