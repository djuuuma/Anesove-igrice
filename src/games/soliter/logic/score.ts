import { HIDDEN_AT_START, foundationCount, hiddenCount, isWon, type State } from './game';

export const FOUNDATION_POINTS = 10;
export const REVEAL_POINTS = 5;
export const UNDO_PENALTY = 5;
export const RECYCLE_PENALTY = 10;
/** Mora ostati veće od najboljeg poraza (615): rezultat ≥ 1000 uvijek znači pobjedu. */
export const WIN_BONUS = 1000;
export const TIME_BONUS_SECONDS = 1200;

export interface Score {
  foundation: number;
  revealed: number;
  /** Kazne su već ograničene tako da osnova ne padne ispod nule. */
  undoPenalty: number;
  recyclePenalty: number;
  win: number;
  time: number;
  total: number;
}

/** Bodovi zavise samo od stanja, broja poništavanja i vremena — ne od puta do njih. */
export function scoreOf(s: State, undos: number, activeMs: number): Score {
  const foundation = FOUNDATION_POINTS * foundationCount(s);
  const revealed = REVEAL_POINTS * (HIDDEN_AT_START - hiddenCount(s));
  const base = foundation + revealed;
  const undoPenalty = Math.min(base, UNDO_PENALTY * undos);
  const recyclePenalty = Math.min(base - undoPenalty, RECYCLE_PENALTY * s.paidRecycles);
  const won = isWon(s);
  const win = won ? WIN_BONUS : 0;
  const time = won ? Math.max(0, TIME_BONUS_SECONDS - Math.floor(activeMs / 1000)) : 0;
  return {
    foundation,
    revealed,
    undoPenalty,
    recyclePenalty,
    win,
    time,
    total: base - undoPenalty - recyclePenalty + win + time,
  };
}
