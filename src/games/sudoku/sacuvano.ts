/** Napredak i započete partije na uređaju, po igraču (null = gost). Nikad ne baca grešku. */
import { NIVOI } from './levels/nivoi';
import { napisiNapredak, procitajNapredak, spoji, type Napredak } from './logic/napredak';
import { izZapisa, uZapis, zapoceta, type Partija, type ZapisPartije } from './logic/partija';

const VERZIJA = 1;
const kljucNapretka = (igrac: string | null) => `sudoku.napredak.${igrac ?? 'gost'}`;
const kljucPartija = (igrac: string | null) => `sudoku.partije.${igrac ?? 'gost'}`;

function citaj(kljuc: string): string | null {
  try { return localStorage.getItem(kljuc); } catch { return null; }
}
function pisi(kljuc: string, tekst: string) {
  try { localStorage.setItem(kljuc, tekst); } catch { /* privatni prozor ili puna memorija: samo se ne pamti */ }
}

export const ucitajNapredak = (igrac: string | null): Napredak => procitajNapredak(citaj(kljucNapretka(igrac)));
/** Spaja se sa zapisom, da igra otvorena u dva prozora ne obriše ono što je drugi upisao. */
export const sacuvajNapredak = (igrac: string | null, n: Napredak) => pisi(kljucNapretka(igrac), napisiNapredak(spoji(ucitajNapredak(igrac), n)));

/** Započete partije po broju nivoa i nivo koji je zadnji igran. */
export interface Partije {
  zadnji: number | null;
  nivoi: Partial<Record<number, Partija>>;
}

export function procitajPartije(tekst: string | null): Partije {
  const out: Partije = { zadnji: null, nivoi: {} };
  try {
    const zapis = JSON.parse(tekst ?? 'null') as { v?: unknown; zadnji?: unknown; nivoi?: Record<string, unknown> } | null;
    if (zapis?.v !== VERZIJA) return out;
    for (const n of NIVOI) {
      const p = izZapisa(n, zapis.nivoi?.[n.broj]);
      if (p) out.nivoi[n.broj] = p;
    }
    if (typeof zapis.zadnji === 'number' && out.nivoi[zapis.zadnji]) out.zadnji = zapis.zadnji;
  } catch {
    /* pokvaren zapis = nema partija */
  }
  return out;
}

export function napisiPartije(p: Partije): string {
  const nivoi: Record<string, ZapisPartije> = {};
  for (const n of NIVOI) {
    const partija = p.nivoi[n.broj];
    if (partija && zapoceta(partija)) nivoi[n.broj] = uZapis(n, partija);
  }
  return JSON.stringify({ v: VERZIJA, zadnji: p.zadnji, nivoi });
}

export const ucitajPartije = (igrac: string | null): Partije => procitajPartije(citaj(kljucPartija(igrac)));
export const sacuvajPartije = (igrac: string | null, p: Partije) => pisi(kljucPartija(igrac), napisiPartije(p));

/** „Nastavi“ na početnom ekranu (`GameModule.hasSavedRun`). */
export const hasSavedRun = (igrac: string | null): boolean => ucitajPartije(igrac).zadnji !== null;
