/** Sve što se pamti na uređaju, po igraču (null = gost). Nikad ne baca grešku. */
import { napisi, procitaj, spoji, type Napredak } from './logic/napredak';
import type { Izbor } from './zvuk/smjena';

const kljuc = (sta: 'napredak' | 'boja', igrac: string | null) => `sevdah.${sta}.${igrac ?? 'gost'}`;
function citaj(k: string): string | null {
  try { return localStorage.getItem(k); } catch { return null; }
}
function pisi(k: string, tekst: string) {
  try { localStorage.setItem(k, tekst); } catch { /* privatni prozor ili puna memorija: samo se ne pamti */ }
}

export const ucitajNapredak = (igrac: string | null): Napredak => procitaj(citaj(kljuc('napredak', igrac)));
/** Spaja se sa zapisom, da igra otvorena u dva prozora ne obriše ono što je drugi upisao. */
export const sacuvajNapredak = (igrac: string | null, n: Napredak) => pisi(kljuc('napredak', igrac), napisi(spoji(ucitajNapredak(igrac), n)));

/** Dok igrač ne izabere drugačije, glas i violina se smjenjuju. */
export const ucitajBoju = (igrac: string | null): Izbor => {
  const b = citaj(kljuc('boja', igrac));
  return b === 'glas' || b === 'violina' ? b : 'oboje';
};
export const sacuvajBoju = (igrac: string | null, b: Izbor) => pisi(kljuc('boja', igrac), b);
