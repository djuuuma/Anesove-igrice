import { RANKS } from '../cards';

/** Osam kompleta iste boje. Karta je broj 0..103: vrijednost = c % 13 (0 = as, 12 = kralj). */
export const CARD_COUNT = 104;
/** Sve karte su pik. `suitOf` iz ../cards ovdje ne važi. */
export const SUIT = 1;

export const rankOf = (card: number) => card % RANKS;
