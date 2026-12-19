import { describe, expect, it } from 'vitest';
import { PIPE_EASE, XMAX, XMAX_PIPE } from './constants';
import { pipeWeight, surfaceHeight, surfaceSlope, xLimit } from './surface';
import { profileHeight } from './track';

const pipes = [{ from: 100, to: 140 }];

describe('korito', () => {
  it('prelaz je postepen: 0 prije, 1 u koritu, 0 poslije', () => {
    expect(pipeWeight(pipes, 100 - PIPE_EASE - 1)).toBe(0);
    expect(pipeWeight(pipes, 100 - PIPE_EASE / 2)).toBeCloseTo(0.5);
    expect(pipeWeight(pipes, 100)).toBe(1);
    expect(pipeWeight(pipes, 120)).toBe(1);
    expect(pipeWeight(pipes, 140 + PIPE_EASE / 2)).toBeCloseTo(0.5);
    expect(pipeWeight(pipes, 160)).toBe(0);
    expect(pipeWeight([], 120)).toBe(0);
  });

  it('van korita je površina obični presjek staze', () => {
    for (const x of [0, 2, 4, -4.2, 6]) expect(surfaceHeight(pipes, 50, x)).toBeCloseTo(profileHeight(x));
    expect(xLimit(pipes, 50)).toBe(XMAX);
  });

  it('u koritu je dno ravno, a zid se diže sve strmije do ivice', () => {
    expect(surfaceHeight(pipes, 120, 0)).toBe(0);
    expect(surfaceHeight(pipes, 120, 1.9)).toBe(0);
    expect(xLimit(pipes, 120)).toBe(XMAX_PIPE);
    const top = surfaceHeight(pipes, 120, XMAX_PIPE);
    expect(top).toBeGreaterThan(2);
    expect(surfaceHeight(pipes, 120, -XMAX_PIPE)).toBe(top);
    expect(surfaceSlope(pipes, 120, 5)).toBeGreaterThan(surfaceSlope(pipes, 120, 3.5));
    expect(surfaceSlope(pipes, 120, -5)).toBe(-surfaceSlope(pipes, 120, 5));
  });
});
