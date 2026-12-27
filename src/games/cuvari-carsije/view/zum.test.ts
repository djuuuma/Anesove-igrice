import { describe, expect, it } from 'vitest';
import { NAJVECI, PUN, pomjeri, prema, stegni, zumiraj } from './zum';

/** Mjesto punog pogleda koje je na ekranu u tački (fx, fy). */
const pod = (p: { z: number; x: number; y: number }, fx: number, fy: number) => [p.x + fx / p.z, p.y + fy / p.z];

describe('zum', () => {
  it('ono što je pod prstom ostaje pod prstom', () => {
    const a = zumiraj(PUN, 1.8, 0.3, 0.7), b = zumiraj(a, 2.6, 0.55, 0.4);
    expect(pod(a, 0.3, 0.7)[0]).toBeCloseTo(0.3); expect(pod(a, 0.3, 0.7)[1]).toBeCloseTo(0.7);
    expect(pod(b, 0.55, 0.4)[0]).toBeCloseTo(pod(a, 0.55, 0.4)[0]);
    expect(pod(b, 0.55, 0.4)[1]).toBeCloseTo(pod(a, 0.55, 0.4)[1]);
  });

  it('ostaje u rasponu i ne izlazi iz mape', () => {
    expect(zumiraj(PUN, 9, 0.5, 0.5).z).toBe(NAJVECI);
    expect(zumiraj({ z: 2, x: 0.4, y: 0.1 }, 0.2, 0.9, 0.9)).toEqual(PUN);
    const p = pomjeri({ z: 2, x: 0.25, y: 0.25 }, -5, 5);
    expect(p).toEqual({ z: 2, x: 0.5, y: 0 });
    expect(stegni({ z: 1, x: 0.4, y: -1 })).toEqual(PUN);
  });

  it('povlačenje prstom pomjera sadržaj tačno za prstom', () => {
    const a = { z: 2, x: 0.2, y: 0.2 }, b = pomjeri(a, 0.1, -0.05);
    expect(pod(b, 0.6, 0.45)[0]).toBeCloseTo(pod(a, 0.5, 0.5)[0]);
    expect(pod(b, 0.6, 0.45)[1]).toBeCloseTo(pod(a, 0.5, 0.5)[1]);
  });

  it('glatki prelaz stigne baš na cilj', () => {
    const cilj = zumiraj(PUN, 2, 0.5, 0.5);
    let p = { ...PUN };
    for (let i = 0; i < 60; i++) p = prema(p, cilj, 0.2);
    expect(p).toBe(cilj);
  });
});
