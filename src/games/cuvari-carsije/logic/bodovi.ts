/**
 * Bodovi za rang-listu i lični rekord (plan §9): trofeji (medalje i pečati) × 1000 + najveći preživljen talas.
 * Mali modul bez mapa, jer ga launcher učitava odmah (rang-lista i kartica igre).
 */

/** Najveći talas koji se broji (baza ga čuva do 999, da ne pređe u hiljade trofeja). */
export const MAX_TALAS = 999;

/** „1 trofej“, „2+ trofeja“, „21 trofej“ (11 trofeja); trofej je medalja ili pečat. */
export const trofejRijec = (n: number): string => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'trofej' : 'trofeja'}`;

/** Bodovi kako ih pokazuju rang-lista i kartica igre: „21 trofej · talas 62“. */
export function opisBodova(b: number): string {
  const m = Math.floor(b / 1000), t = b % 1000;
  return t > 0 ? `${trofejRijec(m)} · talas ${t}` : trofejRijec(m);
}
