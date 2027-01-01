/** Sve što se pamti na uređaju, po igraču (null = gost). Nikad ne baca grešku. */
import { igraju, POCETNI, procitajSastav, type Sastav } from './logic/sastav';
import { izZapisa, KUTIJE, type Kutija, type Stanje } from './logic/stanje';
import { KLASICNA, tablaPo } from './logic/table';

const VERZIJA = 1;
const kljuc = (sta: 'partija' | 'postavke', igrac: string | null) => `ne-ljuti-se.${sta}.${igrac ?? 'gost'}`;

function citaj(k: string): Record<string, unknown> | null {
  try {
    const o = JSON.parse(localStorage.getItem(k) ?? 'null') as Record<string, unknown> | null;
    return o && typeof o === 'object' && o.v === VERZIJA ? o : null;
  } catch { return null; }
}
function pisi(k: string, o: object | null) {
  try {
    if (o) localStorage.setItem(k, JSON.stringify({ v: VERZIJA, ...o }));
    else localStorage.removeItem(k);
  } catch { /* privatni prozor ili puna memorija: samo se ne pamti */ }
}

/** Započeta partija, sačuvana na početku svakog poteza. */
export interface Zapoceta { stanje: Stanje; sastav: Sastav }
export function ucitajPartiju(igrac: string | null): Zapoceta | null {
  const o = citaj(kljuc('partija', igrac)), stanje = o && izZapisa(o.stanje, tablaPo), sastav = o && procitajSastav(o.sastav);
  return stanje && sastav && igraju(sastav).join() === stanje.igraju.join() ? { stanje, sastav } : null;
}
export const sacuvajPartiju = (igrac: string | null, z: Zapoceta | null) => pisi(kljuc('partija', igrac), z);

export interface Postavke {
  tabla: string;
  cilj: 2 | 4;
  kutija: Kutija;
  sastav: Sastav;
  /** Pobjede protiv računara; vidi ih samo igrač na ovom uređaju. */
  pobjede: number;
}
export function ucitajPostavke(igrac: string | null): Postavke {
  const o = citaj(kljuc('postavke', igrac)) ?? {}, n = o.pobjede;
  return {
    tabla: typeof o.tabla === 'string' && tablaPo(o.tabla) ? o.tabla : KLASICNA.id,
    cilj: o.cilj === 4 ? 4 : 2,
    kutija: KUTIJE.find((k) => k === o.kutija) ?? 3,
    sastav: procitajSastav(o.sastav) ?? POCETNI,
    pobjede: Number.isInteger(n) && (n as number) > 0 ? (n as number) : 0,
  };
}
export const sacuvajPostavke = (igrac: string | null, p: Postavke) => pisi(kljuc('postavke', igrac), p);

/** „Nastavi“ na početnom ekranu (`GameModule.hasSavedRun`). */
export const hasSavedRun = (igrac: string | null): boolean => ucitajPartiju(igrac) !== null;
