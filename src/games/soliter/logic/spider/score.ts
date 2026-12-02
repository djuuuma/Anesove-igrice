import { MAX_SCORE } from '../../../../lib/scoreUtils';
import { RUNS, RUN_LINKS } from './game';

/** Bodovi za jednu vezu u prvoj etapi; u etapi n vrijede n puta više. */
export const LINK_POINTS = 60;
export const MAX_LINKS = RUNS * RUN_LINKS;

// Množioci za bonus padaju ravnomjerno od ×3 do ×1 između ovih granica.
export const TIME_BEST = 240;
export const TIME_WORST = 960;
export const MOVES_BEST = 120;
export const MOVES_WORST = 240;

/** Dobijena etapa. `moves` = odigrani potezi + poništavanja. */
export interface WonStage {
  activeMs: number;
  moves: number;
}

const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));

/** Brojnici množilaca: vrijeme = /360, potezi = /60. */
const timeUnits = (activeMs: number) => 1320 - clamp(Math.floor(activeMs / 1000), TIME_BEST, TIME_WORST);
const moveUnits = (moves: number) => 300 - clamp(moves, MOVES_BEST, MOVES_WORST);

const formatTenths = (tenths: number) => `×${String(tenths / 10).replace('.', ',')}`;
/** Za prikaz, zaokruženo naniže na jednu decimalu (bodovi se računaju tačno). */
export const timeMultiplier = (activeMs: number) =>
  formatTenths(Math.floor((timeUnits(activeMs) * 10) / 360));
export const movesMultiplier = (moves: number) =>
  formatTenths(Math.floor((moveUnits(moves) * 10) / 60));

export const stagePoints = (stage: number, links: number) => LINK_POINTS * stage * links;

/** etapa × 1000 × vrijeme × potezi, samo cijelim brojevima. */
export const winBonus = (stage: number, { activeMs, moves }: WonStage) =>
  stage * Math.floor((5 * timeUnits(activeMs) * moveUnits(moves)) / 108);

/** Ukupno za cijeli niz etapa; nikad iznad granice koju prima baza. */
export function seriesTotal(won: readonly WonStage[], current = 0): number {
  const total = won.reduce(
    (sum, w, i) => sum + stagePoints(i + 1, MAX_LINKS) + winBonus(i + 1, w),
    current,
  );
  return Math.min(total, MAX_SCORE);
}
