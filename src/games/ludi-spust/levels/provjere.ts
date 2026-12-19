import { RIDER_HD, RIDER_HW } from '../logic/collisions';
import { RAMP_HW, RAMP_LEN } from '../logic/constants';
import type { Level } from '../logic/level';
import { xLimit } from '../logic/surface';

/**
 * Provjere nivoa iz plana (§4), zajedničke za test i alat `scripts/ludi-spust-nivoi.mjs`:
 * prolaz kroz svaki red prepreka, mjesto za doskok iza rampe, trajanje nivoa.
 */

/** Najuži dozvoljeni prolaz kroz red prepreka (od ivice do ivice): 1,5 Pahuljka sa sanjkama. */
export const PASSAGE_MIN = 1.5 * 2 * RIDER_HW;
/** Red prepreka do ovoliko metara iza kraja rampe se preskače, pa mu ne treba prolaz. */
export const JUMP_ROW = 16;
/** Doskok: od LAND_FROM do LAND_TO metara iza kraja rampe nema prepreka u pravcu rampe. */
export const LAND_FROM = 20;
export const LAND_TO = 45;
/** Nivo traje između ovoliko sekundi (vožnja autopilota). */
export const LEVEL_TIME: readonly [number, number] = [35, 70];

const SAMPLE = 0.25;

/** Najuži prolaz na stazi (širina od ivice do ivice, m) i gdje je; prepreke iza rampe se preskaču. */
export function narrowestPassage(level: Level): { s: number; width: number } {
  const obs = level.obstacles;
  let worst = { s: NaN, width: Infinity };
  if (!obs.length) return worst;
  const jumped = (s: number) => level.ramps.some((r) => s >= r.s + RAMP_LEN && s <= r.s + RAMP_LEN + JUMP_ROW);
  let first = 0;
  for (let s = obs[0].s - 3; s <= obs[obs.length - 1].s + 3; s += SAMPLE) {
    while (first < obs.length && obs[first].s + 3 < s) first++;
    const act = [];
    for (let i = first; i < obs.length && obs[i].s - 3 < s; i++) {
      if (Math.abs(s - obs[i].s) < obs[i].hd + RIDER_HD) act.push(obs[i]);
    }
    if (!act.length || act.some((o) => jumped(o.s))) continue;
    const lim = xLimit(level.pipes, s);
    const blocked = act.map((o) => [o.x - o.hw - RIDER_HW, o.x + o.hw + RIDER_HW]).sort((a, b) => a[0] - b[0]);
    let best = 0, cur = -lim;
    for (const [a, b] of blocked) {
      if (a > cur) best = Math.max(best, Math.min(a, lim) - cur);
      cur = Math.max(cur, b);
      if (cur >= lim) break;
    }
    if (cur < lim) best = Math.max(best, lim - cur);
    const width = best + 2 * RIDER_HW;
    if (width < worst.width) worst = { s, width };
  }
  return worst;
}

/** Rampe iza kojih nema mjesta za doskok (prepreka u pravcu rampe između LAND_FROM i LAND_TO). */
export function badLandings(level: Level): number[] {
  return level.ramps
    .filter((r) => {
      const a = r.s + RAMP_LEN + LAND_FROM, b = r.s + RAMP_LEN + LAND_TO;
      return level.obstacles.some((o) => o.s + o.hd > a && o.s - o.hd < b && Math.abs(o.x - r.x) < o.hw + RAMP_HW + RIDER_HW)
        || level.movers.some((m) => m.s + m.hd > a && m.s - m.hd < b);
    })
    .map((r) => r.s);
}
