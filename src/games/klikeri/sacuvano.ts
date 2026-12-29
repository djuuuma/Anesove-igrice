/** Sve što se pamti na uređaju, po igraču (null = gost). Nikad ne baca grešku. */
import { PRAZNA, type Serija } from './logic/bodovi';
import { napisiNapredak, procitajNapredak, spoji, type Napredak } from './logic/napredak';
import { izZapisa, uZapis, type Partija } from './logic/partija';
import type { Tezina } from './logic/protivnik';

const VERZIJA = 1;
const kljuc = (sta: 'napredak' | 'partija' | 'postavke', igrac: string | null) => `klikeri.${sta}.${igrac ?? 'gost'}`;

function citaj(k: string): string | null {
  try { return localStorage.getItem(k); } catch { return null; }
}
function pisi(k: string, tekst: string | null) {
  try {
    if (tekst === null) localStorage.removeItem(k);
    else localStorage.setItem(k, tekst);
  } catch { /* privatni prozor ili puna memorija: samo se ne pamti */ }
}
function json(k: string): Record<string, unknown> | null {
  try {
    const o = JSON.parse(citaj(k) ?? 'null') as Record<string, unknown> | null;
    return o && typeof o === 'object' && o.v === VERZIJA ? o : null;
  } catch { return null; }
}

export const ucitajNapredak = (igrac: string | null): Napredak => procitajNapredak(citaj(kljuc('napredak', igrac)));
/** Spaja se sa zapisom, da igra otvorena u dva prozora ne obriše ono što je drugi upisao. */
export const sacuvajNapredak = (igrac: string | null, n: Napredak) => pisi(kljuc('napredak', igrac), napisiNapredak(spoji(ucitajNapredak(igrac), n)));

export const jeTezina = (t: unknown): t is Tezina => t === 'lako' || t === 'srednje' || t === 'tesko';

/** Započeta partija protiv komšije. */
export interface Zapoceta {
  partija: Partija;
  tezina: Tezina;
  /** Koliko se do sada igralo. */
  ms: number;
}
export function ucitajPartiju(igrac: string | null): Zapoceta | null {
  const o = json(kljuc('partija', igrac)), partija = o && izZapisa(o.partija);
  if (!o || !partija || !jeTezina(o.tezina)) return null;
  return { partija, tezina: o.tezina, ms: Number.isFinite(o.ms) && (o.ms as number) >= 0 ? (o.ms as number) : 0 };
}
export const sacuvajPartiju = (igrac: string | null, z: Zapoceta | null) =>
  pisi(kljuc('partija', igrac), z && JSON.stringify({ v: VERZIJA, partija: uZapis(z.partija), tezina: z.tezina, ms: Math.round(z.ms) }));

export interface Postavke {
  tezina: Tezina;
  /** Vrsta klikera kojim se gađa. */
  izabran: number;
  serija: Serija;
}
export function ucitajPostavke(igrac: string | null): Postavke {
  const o = json(kljuc('postavke', igrac)) ?? {}, s = (o.serija ?? {}) as Partial<Serija>;
  const broj = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
  return {
    tezina: jeTezina(o.tezina) ? o.tezina : 'lako',
    izabran: broj(o.izabran) ? (o.izabran as number) : 0,
    serija: broj(s.pobjeda) && broj(s.bodovi) ? { pobjeda: s.pobjeda!, bodovi: s.bodovi! } : PRAZNA,
  };
}
export const sacuvajPostavke = (igrac: string | null, p: Postavke) => pisi(kljuc('postavke', igrac), JSON.stringify({ v: VERZIJA, ...p }));

/** „Nastavi“ na početnom ekranu (`GameModule.hasSavedRun`). */
export const hasSavedRun = (igrac: string | null): boolean => ucitajPartiju(igrac) !== null;
