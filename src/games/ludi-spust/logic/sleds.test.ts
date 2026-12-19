import { describe, expect, it } from 'vitest';
import { PROBNI } from '../levels/probni';
import { autoRun } from './autopilot';
import { FIXED_DT, XMAX } from './constants';
import { parseLevel, type Level, type RawLevel } from './level';
import { emptyProgress, parseProgress } from './progress';
import { newRide, step, type RideEvent, type RideState } from './ride';
import { SLEDS, sledById, sledState, takeSled, type SledId } from './sleds';
import { release, setPull } from './slingshot';

const make = (p: Partial<RawLevel> = {}): Level =>
  parseLevel({ id: 't', name: 'T', pieces: [[600, 0, 0.12]], start: 0, finish: 500, obstacles: [], ...p });

const go = (level: Level, id: SledId, pull = 0.6): RideState => {
  const c = newRide(level, sledById(id));
  setPull(c, pull);
  release(c);
  return c;
};
const until = (c: RideState, level: Level, s: number, target?: number, ev: RideEvent[] = []) => {
  while (c.phase === 'voznja' && c.s < s) {
    if (target !== undefined) c.target = target;
    step(c, level, FIXED_DT, (e) => ev.push(e));
  }
  return ev;
};
/** Vrijeme da bočni pomak stigne od 0 do `x`. */
const steerTime = (level: Level, id: SledId, x: number) => {
  const c = go(level, id);
  until(c, level, 100);
  const t0 = c.time;
  while (c.x < x - 0.01) {
    c.target = x;
    step(c, level, FIXED_DT);
  }
  return c.time - t0;
};

describe('garaža', () => {
  it('cijene rastu redom, prvo je besplatno, ID-ovi su različiti', () => {
    expect(SLEDS[0].price).toBe(0);
    for (let i = 1; i < SLEDS.length; i++) expect(SLEDS[i].price).toBeGreaterThan(SLEDS[i - 1].price);
    expect(new Set(SLEDS.map((s) => s.id)).size).toBe(SLEDS.length);
  });

  it('kupovina troši kestenove, izbor kupljenog je besplatan', () => {
    let p = { ...emptyProgress(), kest: 400 };
    expect(sledState(p, 'najlon')).toBe('izabrano');
    expect(sledState(p, 'tepsija')).toBe('moze');
    expect(sledState(p, 'drvene')).toBe('malo');
    expect(takeSled(p, 'drvene')).toBeNull();
    p = takeSled(p, 'tepsija')!;
    expect(p).toMatchObject({ kest: 250, sled: 'tepsija', owned: ['najlon', 'tepsija'] });
    p = takeSled(p, 'najlon')!;
    expect(p).toMatchObject({ kest: 250, sled: 'najlon' });
    expect(sledState(p, 'tepsija')).toBe('tvoje');
    expect(parseProgress(JSON.parse(JSON.stringify(p)))).toEqual(p);
  });

  it('nepoznat ID daje najlon kesu', () => {
    expect(sledById('avion').id).toBe('najlon');
  });
});

describe('sanjkala u vožnji', () => {
  const level = make();

  it('tepsija je na dugoj strmini brža od najlon kese, lavor sporiji', () => {
    const v = (id: SledId) => {
      const c = go(level, id);
      until(c, level, 400);
      return c.v;
    };
    expect(v('tepsija')).toBeGreaterThan(v('najlon'));
    expect(v('lavor')).toBeLessThan(v('najlon'));
  });

  it('lavor najbrže skreće, tepsija najsporije', () => {
    const x = XMAX - 0.5;
    expect(steerTime(level, 'lavor', x)).toBeLessThan(steerTime(level, 'najlon', x));
    expect(steerTime(level, 'tepsija', x)).toBeGreaterThan(steerTime(level, 'najlon', x));
  });

  it('drvene sanke uz nasip gube manje brzine', () => {
    const v = (id: SledId) => {
      const c = go(level, id);
      until(c, level, 120, 0);
      until(c, level, 260, 9);
      return c.v;
    };
    expect(v('drvene')).toBeGreaterThan(v('najlon') + 1);
  });

  it('guma se jednom odbije od prepreke i vozi dalje, drugi put padne', () => {
    const l = make({ obstacles: [{ type: 'sanduk', s: 150, x: 0 }, { type: 'sanduk', s: 300, x: 0 }] });
    const c = go(l, 'guma');
    const ev = until(c, l, 200, 0);
    expect(ev.map((e) => e.type)).toContain('odbijanje');
    expect(c.phase).toBe('voznja');
    expect(c.shield).toBe(0);
    // poslije odbijanja je skrenuo u stranu; vrati ga na sredinu, pred drugi sanduk
    until(c, l, 400, 0);
    expect(c.phase).toBe('pad');
    // najlon kesa padne već na prvom
    const n = go(l, 'najlon');
    until(n, l, 200, 0);
    expect(n.phase).toBe('pad');
    expect(n.s).toBeLessThan(155);
  });

  it('bob u koritu zadrži više brzine', () => {
    const l = make({ pipes: [{ from: 150, to: 450 }] });
    const v = (id: SledId) => {
      const c = go(l, id);
      until(c, l, 170, 0);
      for (let k = 0; k < 6; k++) {
        until(c, l, c.s + 18, 5.4);
        until(c, l, c.s + 18, -5.4);
      }
      return c.v;
    };
    expect(v('bob')).toBeGreaterThan(v('najlon') + 0.5);
  });

  it('sanke s raketom su 3 s poslije starta mnogo brže', () => {
    const v3 = (id: SledId) => {
      const c = go(level, id, 0.5);
      while (c.time < 3) step(c, level, FIXED_DT);
      return c.v;
    };
    expect(v3('raketa')).toBeGreaterThan(v3('najlon') + 6);
  });
});

describe('probni nivo sa svakim sanjkalom', () => {
  const level = parseLevel(PROBNI);
  // najlon kesu već provjerava levels.test.ts
  // cijela vožnja autopilota: uz testove svjetova koji se vrte usporedo treba više od zadanih 5 s
  it.each(SLEDS.slice(1).map((s) => s.id))('%s: autopilot ga pređe bez pada', { timeout: 30_000 }, (id) => {
    const { state, crash } = autoRun(level, { sled: sledById(id) });
    expect(crash).toBeNull();
    expect(state.phase).toBe('cilj');
    expect(state.sled.id).toBe(id);
  });
});
