import { HOLD_SLIP, PULL_MIN, PULL_PERFECT, PULL_SLIPPED, VLAUNCH } from './constants';
import { clamp } from './math';
import type { OnRideEvent, RideState } from './ride';

/**
 * Praćka na startu. Igrač povlači Pahuljka prema dolje (snaga 0–1) i pušta.
 * 90–100 % snage je savršen start. Ko predugo drži punu snagu, uže popusti: snaga se spusti
 * na 80 % i savršen start više nije moguć.
 */

/** Postavi snagu zatezanja (npr. iz pomaka prsta); poslije popuštanja užeta najviše 80 %. */
export function setPull(c: RideState, pull: number): void {
  if (c.phase !== 'start') return;
  c.pull = clamp(pull, 0, c.slipped ? PULL_SLIPPED : 1);
}

/** Pozovi u svakom koraku dok igrač drži praćku; broji koliko dugo drži punu snagu. */
export function holdTick(c: RideState, dt: number, on?: OnRideEvent): void {
  if (c.phase !== 'start' || c.slipped) return;
  if (c.pull >= 0.99) {
    c.hold += dt;
    if (c.hold > HOLD_SLIP) {
      c.slipped = true;
      c.pull = PULL_SLIPPED;
      on?.({ type: 'uze' });
    }
  } else c.hold = 0;
}

/** Početna brzina za datu snagu: od 42 % (jedva povučeno) do 100 % brzine izbacivanja. */
export const launchSpeed = (pull: number, perfect: boolean): number =>
  (0.42 + 0.58 * clamp(pull, 0, 1)) * VLAUNCH * (perfect ? 1.1 : 1);

/**
 * Igrač je pustio praćku. Uz premalo snage Pahuljko se samo vrati na mjesto (vraća `false`);
 * inače kreće vožnja.
 */
export function release(c: RideState, on?: OnRideEvent): boolean {
  if (c.phase !== 'start') return false;
  if (c.pull <= PULL_MIN) {
    c.pull = 0;
    c.hold = 0;
    return false;
  }
  c.perfect = c.pull >= PULL_PERFECT && !c.slipped;
  c.launchPull = c.pull;
  c.v = launchSpeed(c.pull, c.perfect);
  c.phase = 'voznja';
  c.time = 0;
  // sanke s raketom: prvih sekundi ubrzavaju kao na ubrzivaču
  if (c.sled.rocket > 0) c.boost = c.sled.rocket;
  c.pull = 0;
  c.hold = 0;
  on?.({ type: 'start', perfect: c.perfect });
  return true;
}
