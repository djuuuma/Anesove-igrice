import { describe, expect, it } from 'vitest';
import { FAST_VREF, SLOW_VREF, VREF } from './constants';
import { LevelError, parseLevel, type RawLevel } from './level';
import { POINTS, scoreRide } from './score';

const raw = (p: Partial<RawLevel> = {}): RawLevel => ({
  id: 't', name: 'T', pieces: [[400, 0, 0.1]], start: 0, finish: 300, obstacles: [],
  golden: [{ s: 100, x: 0 }, { s: 150, x: 0 }, { s: 200, x: 0 }], fast: 20, slow: 30, ...p,
});
const level = parseLevel(raw());
const ride = (o: Partial<{ kest: number; gold: number; bonus: number; time: number; perfect: boolean }> = {}) =>
  ({ kest: 0, gold: 0, bonus: 0, time: 40, perfect: false, ...o });

describe('vremena nivoa', () => {
  it('bez zadanih vremena računaju se iz dužine', () => {
    const l = parseLevel(raw({ fast: undefined, slow: undefined }));
    expect(l.fast).toBeCloseTo(300 / (FAST_VREF * VREF), 1);
    expect(l.slow).toBeCloseTo(300 / (SLOW_VREF * VREF), 1);
  });

  it('brzo vrijeme mora biti kraće od sporog', () => {
    expect(() => parseLevel(raw({ fast: 30, slow: 30 }))).toThrow(LevelError);
    expect(() => parseLevel(raw({ fast: 0 }))).toThrow(LevelError);
  });
});

describe('bodovi', () => {
  it('cilj, kestenovi, zlatni, vrijeme i savršen start', () => {
    const s = scoreRide(level, ride({ kest: 12, gold: 2, time: 25, perfect: true }));
    expect(s.timeBonus).toBe(250);
    expect(s.total).toBe(POINTS.cilj + 12 * 10 + 2 * 200 + 250 + 100);
  });

  it('bonus za vrijeme je pun do brzog vremena i nestane na sporom', () => {
    expect(scoreRide(level, ride({ time: 12 })).timeBonus).toBe(500);
    expect(scoreRide(level, ride({ time: 20 })).timeBonus).toBe(500);
    expect(scoreRide(level, ride({ time: 30 })).timeBonus).toBe(0);
    expect(scoreRide(level, ride({ time: 99 })).timeBonus).toBe(0);
    expect(scoreRide(level, ride()).total).toBe(1000);
  });
});

describe('zvjezdice', () => {
  it('★ za cilj', () => {
    expect(scoreRide(level, ride({ gold: 1, time: 25 })).stars).toBe(1);
  });

  it('★★ za dva zlatna ili brzo vrijeme', () => {
    expect(scoreRide(level, ride({ gold: 2, time: 25 })).stars).toBe(2);
    expect(scoreRide(level, ride({ gold: 0, time: 19 })).stars).toBe(2);
    expect(scoreRide(level, ride({ gold: 3, time: 25 })).stars).toBe(2);
  });

  it('★★★ samo za sva tri zlatna i brzo vrijeme', () => {
    expect(scoreRide(level, ride({ gold: 3, time: 20 })).stars).toBe(3);
    expect(scoreRide(level, ride({ gold: 2, time: 15 })).stars).toBe(2);
  });

  it('nivo bez zlatnih: brzo vrijeme je dovoljno za ★★★', () => {
    const l = parseLevel(raw({ golden: [] }));
    expect(scoreRide(l, ride({ time: 25 })).stars).toBe(2);
    expect(scoreRide(l, ride({ time: 18 })).stars).toBe(3);
  });
});
