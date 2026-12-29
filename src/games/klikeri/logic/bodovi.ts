/** Bodovi protiv komšije. Rekord je zbir u nizu pobjeda: svaka pobjeda dodaje svoje bodove, a poraz prekida niz. */
import { CILJ, type Partija } from './partija';
import type { Tezina } from './protivnik';

/** Rezultat od ovoga naviše je pobjeda (statistika u Postavkama i značka u bazi, 0054). Poraz uvijek daje manje. */
export const POBJEDA = 1000;
export const MNOZI: Readonly<Record<Tezina, number>> = { lako: 1, srednje: 1.5, tesko: 2 };

/** Pobjeda: 1000 + 100 po klikeru razlike + 50 po klikeru u najdužem nizu, puta težina. */
export const bodoviPobjede = (p: Partija, t: Tezina) =>
  Math.round((POBJEDA + 100 * (CILJ - p.rezultat[1]) + 50 * Math.min(CILJ, p.najduzi[0])) * MNOZI[t]);

/** Poraz: 50 po izbijenom, puta težina (najviše 600). */
export const bodoviPoraza = (p: Partija, t: Tezina) => Math.round(50 * p.rezultat[0] * MNOZI[t]);

export interface Serija {
  pobjeda: number;
  bodovi: number;
}
export const PRAZNA: Serija = { pobjeda: 0, bodovi: 0 };

/** Niz poslije partije i rezultat koji se upisuje. */
export function poslijePartije(s: Serija, p: Partija, t: Tezina): { serija: Serija; rezultat: number } {
  if (p.pobjednik !== 0) return { serija: PRAZNA, rezultat: bodoviPoraza(p, t) };
  const bodovi = s.bodovi + bodoviPobjede(p, t);
  return { serija: { pobjeda: s.pobjeda + 1, bodovi }, rezultat: bodovi };
}
