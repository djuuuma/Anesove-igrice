import { describe, expect, it } from 'vitest';
import { FIXED_DT, VMAX, VMIN, XMAX } from './constants';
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
    const l = make([[400, 0, 0.4]]);
    const c = go(l);
    run(c, l, 0.5);
    const v1 = c.v;
    run(c, l, 4);
    expect(c.v).toBeGreaterThan(v1);
    expect(c.v).toBe(VMAX);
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
