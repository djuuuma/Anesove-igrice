/**
 * Bodovi i zvjezdice jednog nivoa (§5 plana). Sve na jednom mjestu, jer od toga zavise rekordi i
 * rang-lista: izmjena formule mijenja već upisane rezultate.
 */
export const BASE_POINTS = 500;
export const TIME_POINTS = 300;
export const MOVE_POINTS = 200;
export const MAX_POINTS = BASE_POINTS + TIME_POINTS + MOVE_POINTS;

export type Stars = 1 | 2 | 3;

export interface LevelResult {
  points: number;
  stars: Stars;
  timePoints: number;
  movePoints: number;
  /** Završeno u zadanom vremenu (tačno na limitu se još računa). */
  inTime: boolean;
  /** Broj poteza nije veći od ciljnog. */
  onTarget: boolean;
}

/**
 * `activeMs` = vrijeme dok je igra bila vidljiva, od prvog prevlačenja. `moves` = odigrani potezi
 * (poništavanje ih ne smanjuje).
 */
export function levelResult(level: { timeSec: number; targetMoves: number }, activeMs: number, moves: number): LevelResult {
  const ms = Math.max(0, activeMs), limitMs = level.timeSec * 1000;
  const left = Math.max(0, limitMs - ms);
  const timePoints = Math.floor((TIME_POINTS * left) / limitMs);
  const t = level.targetMoves;
  const movePoints = Math.floor(MOVE_POINTS * Math.min(1, Math.max(0, (2 * t - moves) / t)));
  const inTime = ms <= limitMs, onTarget = moves <= t;
  const stars: Stars = inTime ? (onTarget ? 3 : 2) : 1;
  return { points: BASE_POINTS + timePoints + movePoints, stars, timePoints, movePoints, inTime, onTarget };
}
