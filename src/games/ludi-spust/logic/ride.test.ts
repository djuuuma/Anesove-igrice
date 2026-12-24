import { describe, expect, it } from 'vitest';
import { FIXED_DT, STRM_VMAX, VMAX, VMIN, VTOP, XMAX } from './constants';
import { parseLevel, type RawLevel } from './level';
import { newRide, steerBy, step, type RideEvent, type RideState } from './ride';
import { release, setPull } from './slingshot';
import type { Piece } from './track';

const make = (pieces: Piece[], obstacles: RawLevel['obstacles'] = [], finish = 300) =>
  parseLevel({ id: 't', name: 'T', pieces, start: 0, finish, obstacles });

const go = (level: ReturnType<typeof make>, pull = 1) => {
  const c = newRide(level);
  setPull(c, pull);
  release(c);
  return c;
};

/** Pusti `sec` sekundi fizike; upravljanje drži na `target` ako je zadano. */
const run = (c: RideState, level: ReturnType<typeof make>, sec: number, target?: number, ev: RideEvent[] = []) => {
  for (let t = 0; t < sec; t += FIXED_DT) {
    if (target !== undefined) c.target = target;
    step(c, level, FIXED_DT, (e) => ev.push(e));
  }
  return ev;
};

describe('vožnja', () => {
  it('na startu se ništa ne pomjera', () => {
    const l = make([[400, 0, 0.3]]);
    const c = newRide(l);
    run(c, l, 2);
    expect(c).toEqual(newRide(l));
  });

  it('niz strminu ubrzava do najveće brzine i ne preko nje', () => {
    const l = make([[400, 0, 0.35]]);
    const c = go(l);
    run(c, l, 0.5);
    const v1 = c.v;
    run(c, l, 7);
    expect(c.v).toBeGreaterThan(v1);
    expect(c.v).toBe(VMAX);
  });

  it('na velikoj strmini je najveća brzina veća, a na ravnijem se višak izgubi', () => {
    const l = make([[200, 0, 0.7], [400, 0, 0.2]], [], 500);
    const c = go(l);
    while (c.s < 140) step(c, l, FIXED_DT);
    expect(c.v).toBeGreaterThan(VMAX + 5);
    expect(c.v).toBeLessThanOrEqual(VMAX + STRM_VMAX);
    while (c.s < 460) step(c, l, FIXED_DT);
    expect(c.v).toBeLessThanOrEqual(VMAX);
  });

  it('velika strmina brzo ubrza: na 60 m za više od 10 m/s', () => {
    const l = make([[100, 0, 0.18], [20, 0, 0.08], [100, 0, 0.7], [400, 0, 0.17]], [], 500);
    const c = go(l);
    while (c.s < 90) step(c, l, FIXED_DT);
    const v0 = c.v;
    while (c.s < 155) step(c, l, FIXED_DT);
    expect(c.v).toBeGreaterThan(v0 + 10);
  });

  it('ubrzivač na velikoj strmini ne uspori onoga ko je već brži, i ne preko VTOP', () => {
    const l = parseLevel({
      id: 't', name: 'T', pieces: [[300, 0, 0.75], [400, 0, 0.2]], start: 0, finish: 500, obstacles: [], boosts: [{ s: 150, x: 0 }],
    });
    const c = go(l);
    while (c.s < 149) step(c, l, FIXED_DT);
    const v0 = c.v;
    expect(v0).toBeGreaterThan(38); // brži od VBOOST
    let top = 0;
    while (c.s < 220) {
      step(c, l, FIXED_DT);
      top = Math.max(top, c.v);
      expect(c.v).toBeGreaterThanOrEqual(v0 - 1e-9);
    }
    expect(c.lastBoost).toBe(0);
    expect(top).toBeLessThanOrEqual(VTOP);
  });

  it('na rubu velike strmine se kratko odlijepi od leda, a na blagom prelazu ne', () => {
    const hop = (grade: number) => {
      const l = make([[130, 0, 0.15], [100, 0, grade], [400, 0, 0.15]], [], 500);
      const c = go(l), ev: RideEvent[] = [];
      let air = 0, h = 0;
      while (c.s < 180) {
        step(c, l, FIXED_DT, (e) => ev.push(e));
        if (c.air) air += FIXED_DT;
        h = Math.max(h, c.h);
      }
      return { crests: l.crests.length, ev: ev.map((e) => e.type), air, h };
    };
    const big = hop(0.7);
    expect(big.crests).toBe(1);
    expect(big.ev).toEqual(['skok', 'doskok']);
    expect(big.air).toBeGreaterThan(0.2);
    expect(big.air).toBeLessThan(0.7);
    expect(big.h).toBeLessThan(1.5);
    expect(hop(0.3)).toMatchObject({ crests: 0, ev: [], air: 0 });
  });

  it('spor Pahuljko (slab start) preko ruba ne poleti', () => {
    const l = make([[60, 0, 0.05], [100, 0, 0.7], [400, 0, 0.15]], [], 400);
    const c = go(l, 0.12), ev = run(c, l, 3, 0);
    expect(l.crests).toHaveLength(1);
    expect(c.s).toBeGreaterThan(l.crests[0].s);
    expect(ev.some((e) => e.type === 'skok')).toBe(false);
  });

  it('na ravnom usporava, ali ne ispod najmanje brzine', () => {
    const l = make([[600, 0, 0]], [], 500);
    const c = go(l);
    run(c, l, 3);
    expect(c.v).toBeLessThan(27);
    run(c, l, 15);
    expect(c.v).toBe(VMIN);
  });

  it('upravljanje: Pahuljko sustiže cilj ograničenom bočnom brzinom', () => {
    const l = make([[400, 0, 0.1]]);
    const c = go(l);
    c.target = 3;
    step(c, l, FIXED_DT);
    expect(c.xv).toBeLessThanOrEqual(3 + 0.32 * c.v + 1e-9);
    run(c, l, 1.2, 3);
    expect(c.x).toBeCloseTo(3, 1);
  });

  it('prevlačenje prstom pomjera cilj i ostaje u koritu', () => {
    const l = make([[400, 0, 0.1]]);
    const c = newRide(l);
    steerBy(c, l, 0.2);
    expect(c.target).toBe(0); // na startu se ne upravlja
    setPull(c, 1);
    release(c);
    steerBy(c, l, 0.2);
    expect(c.target).toBeCloseTo(2.2);
    steerBy(c, l, 5);
    expect(c.target).toBe(XMAX);
  });

  it('uz nasip korita usporava', () => {
    const l = make([[400, 0, 0.1]]);
    const a = go(l);
    const b = go(l);
    run(a, l, 4, 0);
    run(b, l, 4, XMAX);
    expect(b.wall).toBe(true);
    expect(a.wall).toBe(false);
    expect(b.v).toBeLessThan(a.v);
  });

  it('krivina gura prema vanjskoj ivici', () => {
    const right = make([[40, 0, 0.1], [120, 60, 0.1], [240, 0, 0.1]]);
    const c = go(right);
    run(c, right, 3);
    expect(c.x).toBeLessThan(-0.5); // desna krivina → vani je lijevo
    const left = make([[40, 0, 0.1], [120, -60, 0.1], [240, 0, 0.1]]);
    const d = go(left);
    run(d, left, 3);
    expect(d.x).toBeGreaterThan(0.5);
  });

  it('udarac u prepreku: pad, pa Pahuljko stane', () => {
    const l = make([[400, 0, 0.1]], [{ type: 'snjesko', s: 40, x: 0 }]);
    const c = go(l);
    const ev = run(c, l, 3, 0);
    expect(c.phase).toBe('pad');
    expect(ev.filter((e) => e.type === 'pad')).toHaveLength(1);
    expect(ev.find((e) => e.type === 'pad')).toMatchObject({ obstacle: { type: 'snjesko', s: 40 } });
    expect(c.s).toBeGreaterThan(38.5);
    expect(c.s).toBeLessThan(39.2); // ne prođe kroz prepreku
    run(c, l, 3);
    expect(c.v).toBe(0);
  });

  it('pored prepreke se prođe', () => {
    const l = make([[400, 0, 0.1]], [{ type: 'snjesko', s: 40, x: 0 }, { type: 'kombi', s: 41, x: 2.5 }]);
    const c = go(l);
    run(c, l, 4, -2);
    expect(c.phase).toBe('voznja');
    expect(c.s).toBeGreaterThan(50);
  });

  it('duga prepreka udari i prije svog centra', () => {
    const l = make([[400, 0, 0.1]], [{ type: 'snjesko', s: 58, x: 3 }, { type: 'kombi', s: 60, x: 0 }]);
    const c = go(l);
    let hitAt = 0;
    while (c.phase === 'voznja') {
      c.target = 0;
      step(c, l, FIXED_DT);
      hitAt = c.s;
    }
    expect(c.phase).toBe('pad');
    expect(hitAt).toBeLessThan(60 - 2.35);
    expect(hitAt).toBeGreaterThan(60 - 2.35 - 0.35 - 0.5);
  });

  it('u skoku preleti nisku prepreku i javi doskok', () => {
    const l = make([[400, 0, 0.1]], [{ type: 'sanduk', s: 40, x: 0 }]);
    const c = go(l);
    while (c.s < 36) step(c, l, FIXED_DT);
    c.air = true;
    c.h = 1.6;
    c.vh = 4;
    const ev = run(c, l, 2, 0);
    expect(c.phase).toBe('voznja');
    const land = ev.find((e) => e.type === 'doskok');
    expect(land).toBeDefined();
    expect(land!.type === 'doskok' && land!.impact).toBeGreaterThan(4);
    expect(c.air).toBe(false);
    expect(c.h).toBe(0);
  });

  it('na cilju javi cilj, stane i vrati se na sredinu', () => {
    const l = make([[400, 0, 0.1]], [], 200);
    const c = go(l);
    const ev = run(c, l, 15, 2);
    expect(c.phase).toBe('cilj');
    expect(ev.filter((e) => e.type === 'cilj')).toHaveLength(1);
    expect(c.v).toBe(0);
    expect(Math.abs(c.x)).toBeLessThan(0.01);
    expect(c.time).toBeGreaterThan(5);
    expect(c.time).toBeLessThan(10);
  });
});
