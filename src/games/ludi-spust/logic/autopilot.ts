import { FIXED_DT } from './constants';
import type { Hit, Level } from './level';
import { cloneRide, newRide, step, type RideState } from './ride';
import { xLimit } from './surface';
import type { Sled } from './sleds';
import { setPull, release } from './slingshot';

/**
 * Autopilot: vozi nivo sam, da testovi provjere da se svaki nivo može preći.
 * Samo za alate i testove; igra ga ne uvozi.
 */

/** Koliko sekundi unaprijed autopilot isproba svaki cilj upravljanja. */
const LOOKAHEAD = 1.5;
/** Isti korak kao igra, da autopilot ne „provuče“ Pahuljka kroz ivicu prepreke između dva koraka. */
const PLAN_DT = FIXED_DT;
const PLAN_STEP = 0.35;
/** Zlatni kesten vrijedi autopilotu kao ovoliko običnih. */
const GOLD_WEIGHT = 25;

/**
 * Isproba ciljeve upravljanja lijevo-desno i bira onaj koji ne udara (ili udara najkasnije), s
 * najviše kestenova i ubrzivača, uz što manje skretanja.
 */
export function planTarget(c: RideState, level: Level): number {
  let best = c.target;
  let bestScore = -Infinity;
  const lim = xLimit(level.pipes, c.s);
  for (let xc = -lim + 0.05; xc <= lim - 0.05 + 1e-9; xc += PLAN_STEP) {
    const k = cloneRide(c);
    k.target = xc;
    const k0 = k.kest + k.gold * GOLD_WEIGHT;
    const b0 = k.lastBoost;
    let t = 0;
    for (; t < LOOKAHEAD; t += PLAN_DT) {
      step(k, level, PLAN_DT);
      k.target = xc;
      if (k.phase !== 'voznja') break;
    }
    let score = (k.kest + k.gold * GOLD_WEIGHT - k0) * 4 + (k.lastBoost > b0 ? 2 : 0) - Math.abs(xc - c.x) * 0.4;
    if (k.phase === 'pad') score -= 1000 - t * 300;
    if (score > bestScore) {
      bestScore = score;
      best = xc;
    }
  }
  return best;
}

export interface AutoRunResult {
  state: RideState;
  /** Prepreka u koju je udario (ako nije stigao do cilja). */
  crash: Hit | null;
}

/**
 * Odvozi nivo od starta do cilja ili pada. `steer` bira cilj upravljanja svakih 6 koraka
 * (20 puta u sekundi, otprilike kao igrač); bez njega upravlja autopilot.
 */
export function autoRun(
  level: Level,
  { pull = 1, maxTime = 120, steer, sled }: { pull?: number; maxTime?: number; steer?: (c: RideState) => number; sled?: Sled } = {},
): AutoRunResult {
  const c = newRide(level, sled);
  setPull(c, pull);
  release(c);
  let crash: Hit | null = null;
  let n = 0;
  while (c.phase === 'voznja' && c.time < maxTime) {
    if (n++ % 6 === 0) c.target = steer ? steer(c) : planTarget(c, level);
    step(c, level, FIXED_DT, (e) => {
      if (e.type === 'pad') crash = e.obstacle;
    });
  }
  return { state: c, crash };
}

// ---------------------------------------------------------------- rute

/**
 * Ruta = ciljevi upravljanja koje je autopilot birao kroz jedan nivo (svakih 6 koraka), zapisani
 * u koracima od ROUTE_Q m. Fizika je ista na svakom uređaju, pa ponovljena ruta uvijek odveze
 * istu vožnju: testovi nivoa ponove rutu (brzo) umjesto da autopilot ponovo traži put (sporo).
 * Zapis: brojevi (cilj / ROUTE_Q) odvojeni razmakom, `v*n` = isti cilj n puta zaredom.
 */
export const ROUTE_Q = 0.05;

const quantize = (x: number) => Math.round(x / ROUTE_Q);

/** Autopilot vozi nivo (ciljevi zaokruženi na ROUTE_Q) i vraća vožnju i njenu rutu. */
export function recordRoute(level: Level, pull = 1): AutoRunResult & { route: string } {
  const picks: number[] = [];
  const res = autoRun(level, {
    pull,
    steer: (c) => {
      const v = quantize(planTarget(c, level));
      picks.push(v);
      return v * ROUTE_Q;
    },
  });
  const out: string[] = [];
  for (let i = 0; i < picks.length; ) {
    let j = i;
    while (j < picks.length && picks[j] === picks[i]) j++;
    out.push(j - i > 1 ? `${picks[i]}*${j - i}` : `${picks[i]}`);
    i = j;
  }
  return { ...res, route: out.join(' ') };
}

/** Ponovi zapisanu rutu (poslije zadnjeg cilja drži zadnji). */
export function replayRoute(level: Level, route: string, pull = 1): AutoRunResult {
  const picks: number[] = [];
  for (const tok of route.split(' ')) {
    if (!tok) continue;
    const [v, n = '1'] = tok.split('*');
    for (let k = 0; k < Number(n); k++) picks.push(Number(v));
  }
  let i = 0;
  return autoRun(level, { pull, steer: () => (picks[Math.min(i++, picks.length - 1)] ?? 0) * ROUTE_Q });
}
