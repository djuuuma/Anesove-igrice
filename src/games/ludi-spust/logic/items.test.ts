import { describe, expect, it } from 'vitest';
import { arc, line } from '../levels/kit';
import { moverX } from './collisions';
import { AIR_STEER, FIXED_DT, VBOOST, VMAX, XMAX, XMAX_PIPE } from './constants';
import { parseLevel, type Level, type RawLevel } from './level';
import { cloneRide, newRide, step, type RideEvent, type RideState } from './ride';
import { release, setPull } from './slingshot';
import { surfaceHeight } from './surface';

/** Ravna blaga staza od 400 m s dodatnim elementima. */
const make = (p: Partial<RawLevel>): Level =>
  parseLevel({ id: 't', name: 'T', pieces: [[400, 0, 0.1]], start: 0, finish: 300, obstacles: [], ...p });

const go = (level: Level) => {
  const c = newRide(level);
  setPull(c, 1);
  release(c);
  return c;
};

/** Vozi do `s` (ili dok ne padne); `target` drži upravljanje. */
const until = (c: RideState, level: Level, s: number, target?: number, ev: RideEvent[] = []) => {
  while (c.phase === 'voznja' && c.s < s) {
    if (target !== undefined) c.target = target;
    step(c, level, FIXED_DT, (e) => ev.push(e));
  }
  return ev;
};

describe('rampa', () => {
  const l = make({ ramps: [{ s: 40, x: 0 }], obstacles: [{ type: 'sanduk2', s: 56, x: 0 }] });

  it('skok s rampe preleti visoku prepreku iza nje i javi skok i doskok', () => {
    const c = go(l);
    let maxH = 0;
    const ev: RideEvent[] = [];
    while (c.phase === 'voznja' && c.s < 120) {
      c.target = 0;
      step(c, l, FIXED_DT, (e) => ev.push(e));
      maxH = Math.max(maxH, c.h);
    }
    expect(c.phase).toBe('voznja');
    expect(ev.map((e) => e.type)).toEqual(['skok', 'doskok']);
    expect(maxH).toBeGreaterThan(3);
    expect(c.air).toBe(false);
  });

  it('na rampi se penje, a ko je zaobiđe, ostaje na ledu i udari u sanduk', () => {
    const c = go(l);
    until(c, l, 42, 0);
    expect(c.ramp).toBe(0);
    expect(c.h).toBeGreaterThan(0.4);
    const d = go(l);
    until(d, l, 43, 2.2);
    expect(d.ramp).toBe(-1);
    until(d, l, 120, 0); // skrene na rampu prekasno: ne penje se na nju
    expect(d.phase).toBe('pad');
  });

  it('ko skrene s rampe u stranu, padne s nje bez skoka', () => {
    const c = go(l);
    until(c, l, 42, 0);
    expect(c.ramp).toBe(0);
    c.x = 1.45; // na samoj ivici rampe, i skreće dalje
    const ev = until(c, l, 52, 3);
    expect(ev.some((e) => e.type === 'skok')).toBe(false);
    expect(ev.some((e) => e.type === 'doskok')).toBe(true);
  });

  it('u zraku se upravlja samo malo', () => {
    const c = go(l);
    until(c, l, 45, 0);
    expect(c.air).toBe(true);
    c.target = 4;
    step(c, l, FIXED_DT);
    expect(Math.abs(c.xv)).toBeLessThanOrEqual((3 + 0.32 * c.v) * AIR_STEER + 1e-9);
  });
});

describe('ubrzivač', () => {
  const l = make({ boosts: [{ s: 40, x: 0 }] });

  it('daje +30 % brzine i 2 s ubrzavanja preko najveće brzine, pa višak polako nestane', () => {
    const c = go(l);
    until(c, l, 39, 0);
    const v0 = c.v;
    const ev = until(c, l, 42, 0);
    expect(ev.filter((e) => e.type === 'ubrzanje')).toHaveLength(1);
    expect(c.v).toBeGreaterThan(v0 * 1.25);
    for (let t = 0; t < 1.9; t += FIXED_DT) step(c, l, FIXED_DT);
    expect(c.v).toBeGreaterThan(VMAX);
    expect(c.v).toBeLessThanOrEqual(VBOOST);
    for (let t = 0; t < 2; t += FIXED_DT) step(c, l, FIXED_DT);
    expect(c.v).toBeLessThanOrEqual(VMAX);
  });

  it('djeluje samo ko pređe preko strelica, i samo jednom', () => {
    const c = go(l);
    expect(until(c, l, 60, 3).some((e) => e.type === 'ubrzanje')).toBe(false);
    const d = go(l);
    const ev = until(d, l, 60, 0);
    expect(ev.filter((e) => e.type === 'ubrzanje')).toHaveLength(1);
  });
});

describe('kestenovi', () => {
  const l = make({
    chestnuts: [...line(30, 58, 0, 0), { s: 66, x: 0, y: 3 }],
    golden: [{ s: 62, x: 0 }],
  });

  it('kupe se u prolazu, svaki jednom; zlatni se broje posebno', () => {
    const c = go(l);
    const ev = until(c, l, 80, 0);
    expect(c.kest).toBe(8);
    expect(c.gold).toBe(1);
    const got = ev.filter((e) => e.type === 'kesten');
    expect(got).toHaveLength(9);
    expect(got.filter((e) => e.type === 'kesten' && e.golden)).toHaveLength(1);
    expect([...c.got]).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1, 0]); // visoki (y = 3) se sa zemlje ne dohvati
  });

  it('ko vozi pored, ne uzme ništa', () => {
    const c = go(l);
    until(c, l, 80, 2);
    expect(c.kest + c.gold).toBe(0);
  });

  it('kestenovi po putanji skoka se kupe u zraku', () => {
    const k = make({ ramps: [{ s: 40, x: 0 }], chestnuts: arc(40, 0) });
    const c = go(k);
    until(c, k, 120, 0);
    expect(c.kest).toBeGreaterThanOrEqual(5);
  });

  it('kopija stanja ima svoju listu uzetih kestenova', () => {
    const c = go(l);
    const d = cloneRide(c);
    until(d, l, 80, 0);
    expect(d.kest).toBe(8);
    expect([...c.got].every((g) => g === 0)).toBe(true);
  });
});

describe('korito', () => {
  const l = make({ pipes: [{ from: 80, to: 200 }] });

  it('u koritu se može uz zid, van njega ne', () => {
    const c = go(l);
    until(c, l, 60, XMAX_PIPE);
    expect(c.x).toBeLessThanOrEqual(XMAX);
    until(c, l, 150, XMAX_PIPE);
    expect(c.x).toBeGreaterThan(XMAX + 1);
    expect(surfaceHeight(l.pipes, c.s, c.x)).toBeGreaterThan(1.5);
    until(c, l, 240, XMAX_PIPE);
    expect(c.x).toBeLessThanOrEqual(XMAX);
  });

  it('penjanje uz zid troši brzinu, a silazak je vraća', () => {
    const a = go(l);
    const b = go(l);
    until(a, l, 130, 0);
    until(b, l, 130, XMAX_PIPE);
    expect(b.v).toBeLessThan(a.v - 1);
    const top = b.v;
    until(b, l, 136, 0);
    expect(b.v).toBeGreaterThan(top + 1);
  });

  it('bez upravljanja Pahuljko klizi niz zid', () => {
    const c = go(l);
    until(c, l, 130, 5);
    for (let t = 0; t < 1; t += FIXED_DT) step(c, l, FIXED_DT);
    expect(c.target).toBeLessThan(4);
    expect(c.x).toBeLessThan(4.5);
  });
});

describe('pokretna prepreka (auto)', () => {
  it('ide od from do to za period sekundi, pa kreće iznova', () => {
    const m = make({ movers: [{ type: 'auto', s: 100, from: -30, to: 30, period: 6 }] }).movers[0];
    expect(moverX(m, 0)).toBe(-30);
    expect(moverX(m, 3)).toBe(0);
    expect(moverX(m, 4.5)).toBe(15);
    expect(moverX(m, 6)).toBe(-30);
    expect(moverX({ ...m, offset: 1.5 }, 0)).toBe(-15);
  });

  // auto koje skoro stoji na sredini staze
  const l = make({ movers: [{ type: 'auto', s: 100, from: 0, to: 0.001, period: 1000 }] });

  it('udarac u auto je pad; sat vožnje teče i poslije pada, vrijeme ne', () => {
    const c = go(l);
    const ev = until(c, l, 120, 0);
    expect(c.phase).toBe('pad');
    expect(ev.find((e) => e.type === 'pad')).toMatchObject({ obstacle: { type: 'auto', s: 100 } });
    const { time, clock } = c;
    for (let t = 0; t < 1; t += FIXED_DT) step(c, l, FIXED_DT);
    expect(c.time).toBe(time);
    expect(c.clock).toBeGreaterThan(clock + 0.99);
  });

  it('pored auta se prođe', () => {
    const c = go(l);
    until(c, l, 120, -3);
    expect(c.phase).toBe('voznja');
  });
});
