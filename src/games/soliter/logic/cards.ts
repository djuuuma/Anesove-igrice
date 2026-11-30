/** Karta je broj 0..51: boja = floor(c / 13), vrijednost = c % 13 (0 = as, 12 = kralj). */
export const CARD_COUNT = 52;
export const RANKS = 13;
export const SUITS = 4;
export const KING = 12;

/** Redom: srce, pik, karo, tref (parne boje su crvene). */
export const SUIT_NAMES = ['srce', 'pik', 'karo', 'tref'] as const;
const RANK_LABELS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export const suitOf = (card: number) => Math.floor(card / RANKS);
export const rankOf = (card: number) => card % RANKS;
export const isRed = (card: number) => suitOf(card) % 2 === 0;
export const rankLabel = (card: number) => RANK_LABELS[rankOf(card)];
