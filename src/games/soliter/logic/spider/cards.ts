import { RANKS } from '../cards';

/** Osam kompleta. Karta je broj 0..103: vrijednost = c % 13 (0 = as, 12 = kralj), komplet = c / 13. */
export const CARD_COUNT = 104;
/** Pik, kao u `../cards`. `suitOf` iz ../cards ovdje ne važi (ide samo do 51). */
export const SUIT = 1;
export const HEART = 0;

/** Broj boja u igri: 1 (sve pik) ili 2 (pik i srce, po četiri kompleta). */
export type Suits = 1 | 2;

export const rankOf = (card: number) => card % RANKS;

/** Boja karte: sve pik, ili kod dvije boje neparni kompleti srce. */
export const spiderSuit = (card: number, suits: Suits) =>
  suits === 2 && Math.floor(card / RANKS) % 2 === 1 ? HEART : SUIT;
