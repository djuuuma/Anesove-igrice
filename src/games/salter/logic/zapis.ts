/**
 * Zapis na uređaju (plan §12). Učitava se zajedno s launcherom, pa ovdje nema nijednog uvoza; provjera i
 * popravka sadržaja je u `ocisti.ts`. Ništa odavde ne baca grešku.
 */
export const VERZIJA_ZAPISA = 1;

export const kljucZapisa = (igrac: string | null) => `igrice.salter.v1.${igrac ?? 'gost'}`;

/** Sirov, neprovjeren zapis; null kad ga nema ili se ne može pročitati. */
export function procitajZapis(igrac: string | null): Record<string, unknown> | null {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(kljucZapisa(igrac)) ?? 'null');
    return typeof x === 'object' && x !== null && !Array.isArray(x) ? (x as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Puna memorija ili privatni način: igra radi dalje, samo se ne pamti. */
export function upisiZapis(igrac: string | null, zapis: object): boolean {
  try {
    localStorage.setItem(kljucZapisa(igrac), JSON.stringify(zapis));
    return true;
  } catch {
    return false;
  }
}

/** Za „Nastavi ▶“ na početnoj: tek kad je Karijera stvarno počela, a ne kad je igra samo otvorena. */
export const imaZapis = (igrac: string | null): boolean => procitajZapis(igrac)?.pocela === true;
