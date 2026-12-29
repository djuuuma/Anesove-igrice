/** Udarac: smjer i jačina 0–1. Isto za igrača, protivnika i skriptu koja provjerava nivoe. */
export interface Udarac {
  /** Jedinični smjer kretanja klikera (suprotno od povlačenja). */
  dx: number;
  dy: number;
  /** 0–1 */
  jacina: number;
}

const NAJSLABIJE = 150;
const RASPON = 640;
/** Povlačenje kraće od ovoga je odustajanje, a duže od MRTVO + PUNO je puna snaga. */
export const MRTVO = 12;
export const PUNO = 130;

export const brzina = (jacina: number) => NAJSLABIJE + jacina * RASPON;

/** Od povlačenja prstom (u jedinicama terena) do udarca; null = prekratko. */
export function odPovlacenja(dx: number, dy: number): Udarac | null {
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < MRTVO) return null;
  return { dx: -dx / d, dy: -dy / d, jacina: Math.min(1, Math.max(0.03, (d - MRTVO) / PUNO)) };
}
