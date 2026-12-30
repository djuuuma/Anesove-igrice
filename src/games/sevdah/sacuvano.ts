/** Sve što se pamti na uređaju, po igraču (null = gost). Nikad ne baca grešku. */
import { napisi, procitaj, spoji, type Napredak } from './logic/napredak';

const kljuc = (sta: 'napredak' | 'glas' | 'slusalice', igrac: string | null) => `sevdah.${sta}.${igrac ?? 'gost'}`;
function citaj(k: string): string | null {
  try { return localStorage.getItem(k); } catch { return null; }
}
function pisi(k: string, tekst: string) {
  try { localStorage.setItem(k, tekst); } catch { /* privatni prozor ili puna memorija: samo se ne pamti */ }
}

export const ucitajNapredak = (igrac: string | null): Napredak => procitaj(citaj(kljuc('napredak', igrac)));
/** Spaja se sa zapisom, da igra otvorena u dva prozora ne obriše ono što je drugi upisao. */
export const sacuvajNapredak = (igrac: string | null, n: Napredak) => pisi(kljuc('napredak', igrac), napisi(spoji(ucitajNapredak(igrac), n)));

/** Ton koji je pjevaču ugodan, u polutonovima od A4. */
export const ucitajUgodno = (igrac: string | null): number | null => {
  const z = citaj(kljuc('glas', igrac)), p = Number(z);
  return z && Number.isFinite(p) && Math.abs(p) < 60 ? p : null;
};
export const sacuvajUgodno = (igrac: string | null, p: number) => pisi(kljuc('glas', igrac), p.toFixed(1));

export const ucitajSlusalice = (igrac: string | null) => citaj(kljuc('slusalice', igrac)) === '1';
export const sacuvajSlusalice = (igrac: string | null, da: boolean) => pisi(kljuc('slusalice', igrac), da ? '1' : '0');
