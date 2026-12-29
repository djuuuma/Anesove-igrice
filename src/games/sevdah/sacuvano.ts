/** Sve što se pamti na uređaju, po igraču (null = gost). Nikad ne baca grešku. */
import { napisi, procitaj, spoji, type Napredak } from './logic/napredak';
import type { Boja } from './zvuk/izvodjac';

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

export const ucitajBoju = (igrac: string | null): Boja => (citaj(kljuc('boja', igrac)) === 'violina' ? 'violina' : 'glas');
export const sacuvajBoju = (igrac: string | null, b: Boja) => pisi(kljuc('boja', igrac), b);
