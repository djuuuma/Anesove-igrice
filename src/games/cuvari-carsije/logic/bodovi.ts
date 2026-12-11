/**
 * Bodovi za rang-listu i lični rekord (plan §9): medalje × 1000 + najveći preživljen talas.
 * Mali modul bez mapa, jer ga launcher učitava odmah (rang-lista i kartica igre).
 */

/** Najveći talas koji se broji (baza ga čuva do 999, da ne pređe u hiljade medalja). */
export const MAX_TALAS = 999;

/** „1 medalja“, „2–4 medalje“, „5+ medalja“ (11–14 medalja). */
export function medaljaRijec(n: number): string {
  const d = n % 10, dd = n % 100;
  return `${n} ${d >= 2 && d <= 4 && (dd < 12 || dd > 14) ? 'medalje' : 'medalja'}`;
}

/** Bodovi kako ih pokazuju rang-lista i kartica igre: „7 medalja · talas 42“. */
export function opisBodova(b: number): string {
  const m = Math.floor(b / 1000), t = b % 1000;
  return t > 0 ? `${medaljaRijec(m)} · talas ${t}` : medaljaRijec(m);
}
