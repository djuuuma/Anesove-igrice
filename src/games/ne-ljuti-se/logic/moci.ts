/** Šta sve izleti iz kutije: 13 moći, kad su moguće i koga pogađaju. Šta se zatim desi je u `pravila.ts`. */
import { napredak, polje, praznaPolja, prazno, smije, tudja, zasticena, type Stanje } from './stanje';
import { BROJ_POLJA, FIGURA, type Strana } from './table';

export type MocId = 'zamka' | 'pegla' | 'burek' | 'zamjena' | 'propuh' | 'hamajlija' | 'stela' | 'kafa' | 'feferon' | 'teleport' | 'pauk' | 'merhamet' | 'kocka';
export interface Moc {
  id: MocId;
  ime: string;
  vrsta: 'dobro' | 'lose' | 'haos';
  opis: string;
}
/** Redom kojim stoje na kolu. */
export const MOCI: readonly Moc[] = [
  { id: 'zamka', ime: 'Zamka', vrsta: 'dobro', opis: 'Čeka na polju. Ko stane na nju, ide kući.' },
  { id: 'pegla', ime: 'Pegla', vrsta: 'lose', opis: 'Ostala je uključena! Figura trči kući.' },
  { id: 'burek', ime: 'Burek', vrsta: 'dobro', opis: 'Figura se najela: još 6 polja naprijed.' },
  { id: 'zamjena', ime: 'Zamjena', vrsta: 'dobro', opis: 'Zamijeni mjesto s figurom do 10 polja daleko.' },
  { id: 'propuh', ime: 'Propuh', vrsta: 'lose', opis: 'Odnese figuru 5 polja nazad.' },
  { id: 'hamajlija', ime: 'Hamajlija', vrsta: 'dobro', opis: 'Tri kruga ovu figuru niko ne može vratiti.' },
  { id: 'stela', ime: 'Štela', vrsta: 'dobro', opis: 'Nova figura izlazi bez šestice.' },
  { id: 'kafa', ime: 'Kafa', vrsta: 'lose', opis: 'Sjedi i popij je. Preskačeš jedan krug.' },
  { id: 'feferon', ime: 'Feferon', vrsta: 'dobro', opis: 'Sljedeće bacanje vrijedi duplo.' },
  { id: 'teleport', ime: 'Teleport', vrsta: 'haos', opis: 'Figura iskoči negdje na tabli.' },
  { id: 'pauk', ime: 'Pauk', vrsta: 'dobro', opis: 'Odveze tuđu figuru 8 polja nazad.' },
  { id: 'merhamet', ime: 'Merhamet', vrsta: 'lose', opis: 'Onaj ko je zadnji ide 6 polja naprijed.' },
  { id: 'kocka', ime: 'Namještena kocka', vrsta: 'dobro', opis: 'Sljedeći broj se bira, ne baca.' },
];
export const BUREK = 6;
const PROPUH = 5, PAUK = 8, MERHAMET = 6, ZAMJENA = 10;

/** Tuđa figura: strana i broj figure. */
export type Meta = readonly [strana: Strana, figura: number];

/** Korak kojim strana stoji na tom polju. */
export const korakNa = (strana: Strana, gdje: number) => (gdje - strana * 10 + BROJ_POLJA) % BROJ_POLJA;

/**
 * Ko je prebačen, ne vraća nikoga i ništa ne otvara: stane na prvo prazno polje od tog koraka u tom smjeru.
 * Na svoj start smije.
 */
function prvoPrazno(st: Stanje, strana: Strana, korak: number, smjer: 1 | -1): number | null {
  for (let k = korak; k >= 0 && k < BROJ_POLJA; k += smjer) if (prazno(st, polje(strana, k)) || (k === 0 && smije(st, strana, 0) && !tudja(st, strana, 0))) return k;
  return null;
}
const nazad = (st: Stanje, strana: Strana, figura: number, koliko: number): number | null => {
  const k = st.figure[strana]![figura]!;
  return k > 0 && k < BROJ_POLJA ? prvoPrazno(st, strana, Math.max(0, k - koliko), -1) : null;
};
/** Gdje propuh odnese figuru. */
export const propuh = (st: Stanje, strana: Strana, figura: number) => nazad(st, strana, figura, PROPUH);
/** Gdje pauk odveze figuru. */
export const pauk = (st: Stanje, [s, i]: Meta) => nazad(st, s, i, PAUK);

/** Tuđe figure na putu koje se smiju dirati. */
const naPutu = (st: Stanje, strana: Strana): Meta[] =>
  st.igraju.flatMap((s) => (s === strana ? [] : Array.from({ length: FIGURA }, (_, i): Meta => [s, i]).filter(([, i]) => polje(s, st.figure[s]![i]!) >= 0 && !zasticena(st, s, i))));
export const metePauka = (st: Stanje, strana: Strana): Meta[] => naPutu(st, strana).filter((m) => pauk(st, m) !== null);
/** Do 10 polja daleko, i to tako da niko ne preskoči svoj start: bez te granice je zamjena dobijala 42 % partija. */
export const meteZamjene = (st: Stanje, strana: Strana, figura: number): Meta[] => naPutu(st, strana).filter(([s, i]) => {
  const moj = st.figure[strana]![figura]!, njen = st.figure[s]![i]!;
  return Math.abs(korakNa(strana, polje(s, njen)) - moj) <= ZAMJENA && Math.abs(korakNa(s, polje(strana, moj)) - njen) <= ZAMJENA;
});
/** Najdalja figura onoga ko je zadnji (osim mene) i gdje će stati, ako ima kud. */
export function merhamet(st: Stanje, strana: Strana): { meta: Meta; do: number } | null {
  const s = st.igraju.filter((x) => x !== strana).sort((a, b) => napredak(st, a) - napredak(st, b))[0]!;
  const red = st.figure[s]!.map((k, i) => ({ k, i })).filter(({ k }) => k >= 0 && k + MERHAMET < BROJ_POLJA).sort((a, b) => b.k - a.k);
  for (const { k, i } of red) {
    const novi = prvoPrazno(st, s, k + MERHAMET, 1);
    if (novi !== null) return { meta: [s, i], do: novi };
  }
  return null;
}

const MOGUCE: Readonly<Record<MocId, (st: Stanje, strana: Strana, figura: number) => boolean>> = {
  zamka: (st) => praznaPolja(st).length > 0,
  pegla: () => true,
  burek: (st, s, i) => smije(st, s, st.figure[s]![i]! + BUREK),
  zamjena: (st, s, i) => meteZamjene(st, s, i).length > 0,
  propuh: (st, s, i) => propuh(st, s, i) !== null,
  hamajlija: () => true,
  stela: (st, s) => st.figure[s]!.includes(-1) && smije(st, s, 0),
  kafa: (st, s) => !st.kafa[s],
  feferon: (st, s) => !st.feferon[s],
  teleport: (st) => praznaPolja(st).length > 0,
  pauk: (st, s) => metePauka(st, s).length > 0,
  merhamet: (st, s) => merhamet(st, s) !== null,
  kocka: (st, s) => !st.namjestena[s],
};
/** Kolo nikad ne stane na nešto što se ne može izvesti. */
export const moguce = (st: Stanje, strana: Strana, figura: number): MocId[] => MOCI.filter((m) => MOGUCE[m.id](st, strana, figura)).map((m) => m.id);
