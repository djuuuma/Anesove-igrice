import { describe, expect, it } from 'vitest';
import { FIXED_DT, HOLD_SLIP, VLAUNCH } from './constants';
import { parseLevel } from './level';
import { newRide, type RideEvent } from './ride';
import { holdTick, launchSpeed, release, setPull } from './slingshot';

const level = parseLevel({ id: 't', name: 'T', pieces: [[400, 0, 0.1]], start: 0, finish: 300, obstacles: [] });

const hold = (c: ReturnType<typeof newRide>, sec: number, ev: RideEvent[]) => {
  for (let t = 0; t < sec; t += FIXED_DT) holdTick(c, FIXED_DT, (e) => ev.push(e));
};

describe('praćka', () => {
  it('snaga je između 0 i 1', () => {
    const c = newRide(level);
    setPull(c, 1.7);
    expect(c.pull).toBe(1);
    setPull(c, -1);
    expect(c.pull).toBe(0);
  });

  it('premalo povučeno: Pahuljko se vrati, vožnja ne kreće', () => {
    const c = newRide(level);
    setPull(c, 0.08);
    expect(release(c)).toBe(false);
    expect(c.phase).toBe('start');
    expect(c.pull).toBe(0);
  });

  it('pola snage: sporiji start, nije savršen', () => {
    const c = newRide(level);
    const ev: RideEvent[] = [];
    setPull(c, 0.5);
    expect(release(c, (e) => ev.push(e))).toBe(true);
    expect(c.phase).toBe('voznja');
    expect(c.perfect).toBe(false);
    expect(c.v).toBeCloseTo((0.42 + 0.29) * VLAUNCH);
    expect(ev).toEqual([{ type: 'start', perfect: false }]);
  });

  it('90–100 % snage je savršen start (+10 % brzine)', () => {
    const c = newRide(level);
    setPull(c, 0.95);
    release(c);
    expect(c.perfect).toBe(true);
    expect(c.v).toBeCloseTo(launchSpeed(0.95, false) * 1.1);
    expect(c.launchPull).toBe(0.95);
  });

  it('predugo držanje pune snage: uže popusti, najviše 80 %, bez savršenog starta', () => {
    const c = newRide(level);
    const ev: RideEvent[] = [];
    setPull(c, 1);
    hold(c, HOLD_SLIP - 0.1, ev);
    expect(c.slipped).toBe(false);
    hold(c, 0.5, ev);
    expect(c.slipped).toBe(true);
    expect(c.pull).toBe(0.8);
    expect(ev).toEqual([{ type: 'uze' }]);
    setPull(c, 1);
    expect(c.pull).toBe(0.8);
    release(c);
    expect(c.perfect).toBe(false);
  });

  it('popuštanje snage vraća brojač držanja na nulu', () => {
    const c = newRide(level);
    setPull(c, 1);
    hold(c, 1, []);
    setPull(c, 0.7);
    holdTick(c, FIXED_DT);
    setPull(c, 1);
    hold(c, 1, []);
    expect(c.slipped).toBe(false);
  });

  it('poslije starta praćka više ne radi', () => {
    const c = newRide(level);
    setPull(c, 1);
    release(c);
    setPull(c, 0.5);
    expect(c.pull).toBe(0);
    expect(release(c)).toBe(false);
  });
});
