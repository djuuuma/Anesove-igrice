import type { Level } from './level';
import { clamp } from './math';

/**
 * Bodovi nivoa (plan §6). Mijenjanje ovih brojeva mijenja već sačuvane rezultate i rang-listu,
 * pa ih ne diraj bez dogovora.
 */
export const POINTS = {
  cilj: 1000,
  kesten: 10,
  zlatni: 200,
  /** Najveći bonus za vrijeme (do `level.fast`), linearno do 0 na `level.slow`. */
  vrijeme: 500,
  savrsenStart: 100,
} as const;

export type Stars = 1 | 2 | 3;

/** Šta je igrač postigao na cilju (polja iz `RideState`). */
export interface RideResult {
  kest: number;
  gold: number;
  /** Marke preko običnih (2 KM po zlatnoj i `duplo`): idu samo u garažu, ne u bodove. */
  bonus: number;
  /** Vrijeme od izbacivanja do cilja (s). */
  time: number;
  perfect: boolean;
}

export interface LevelScore extends RideResult {
  timeBonus: number;
  total: number;
  stars: Stars;
  /** Vožnja do `level.fast`. */
  fast: boolean;
}

/**
 * Bodovi i zvjezdice završenog nivoa.
 * ★ cilj · ★★ i dva zlatna kestena ili brzo vrijeme · ★★★ svi zlatni i brzo vrijeme.
 */
export function scoreRide(level: Level, r: RideResult): LevelScore {
  const fast = r.time <= level.fast;
  const timeBonus = Math.round(clamp((level.slow - r.time) / (level.slow - level.fast), 0, 1) * POINTS.vrijeme);
  const total = POINTS.cilj + r.kest * POINTS.kesten + r.gold * POINTS.zlatni + timeBonus
    + (r.perfect ? POINTS.savrsenStart : 0);
  const allGold = r.gold >= level.goldenCount;
  const twoGold = r.gold >= Math.min(2, level.goldenCount);
  const stars = (1 + (twoGold || fast ? 1 : 0) + (allGold && fast ? 1 : 0)) as Stars;
  return { ...r, timeBonus, total, stars, fast };
}
