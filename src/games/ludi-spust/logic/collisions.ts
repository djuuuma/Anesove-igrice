import { OBSTACLE_SIZE, type Hit, type Level, type Mover, type Obstacle } from './level';
import type { RideState } from './ride';

/** Pahuljko sa sanjkama za sudar: pola širine i pola dužine (m). */
export const RIDER_HW = 0.32;
export const RIDER_HD = 0.35;
/** Prepreke dalje od ovoga iza Pahuljka više se ne provjeravaju. */
const BEHIND = 6;
/** Najduža prepreka: dalje od ovoga ispred Pahuljka ne može ga dodirnuti nijedna. */
export const MAX_HD = Math.max(...Object.values(OBSTACLE_SIZE).map((o) => o.hd));

/**
 * Prva prepreka u koju je Pahuljko udario, ili `null`. Preko prepreke se može preskočiti
 * (visina iznad leda veća od visine prepreke). Pomjera `c.next` preko prepreka koje su prošle.
 */
export function checkObstacles(c: RideState, level: Level): Obstacle | null {
  const list = level.obstacles;
  while (c.next < list.length && list[c.next].s + list[c.next].hd + BEHIND < c.s) c.next++;
  for (let i = c.next; i < list.length; i++) {
    const o = list[i];
    if (o.s - MAX_HD - RIDER_HD > c.s) break;
    if (
      Math.abs(c.s - o.s) < o.hd + RIDER_HD &&
      Math.abs(c.x - o.x) < o.hw + RIDER_HW &&
      c.h < o.h
    ) {
      return o;
    }
  }
  return null;
}

/** Bočni pomak pokretne prepreke kad sat vožnje pokazuje `clock` (bez trigonometrije, isto na svakom uređaju). */
export function moverX(m: Mover, clock: number): number {
  const u = (clock + m.offset) / m.period;
  return m.from + (m.to - m.from) * (u - Math.floor(u));
}

/** Pokretna prepreka u koju je Pahuljko udario (s njenim trenutnim položajem), ili `null`. */
export function checkMovers(c: RideState, level: Level): Hit | null {
  for (const m of level.movers) {
    if (Math.abs(c.s - m.s) >= m.hd + RIDER_HD) continue;
    const x = moverX(m, c.clock);
    if (Math.abs(c.x - x) < m.hw + RIDER_HW && c.h < m.h) return { type: m.type, s: m.s, x };
  }
  return null;
}
