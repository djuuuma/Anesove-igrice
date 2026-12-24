import { describe, expect, it } from 'vitest';
import { CILIM_H, CILIM_TIME, DUPLO_TIME, FIXED_DT, MAGNET_TIME, RAKETA_TIME, VBOOST, VMAX } from './constants';
import { parseLevel, type RawLevel } from './level';
import { cloneRide, newRide, step, type RideEvent, type RideState } from './ride';
import { release, setPull } from './slingshot';

const make = (o: Partial<RawLevel>) =>
  parseLevel({ id: 't', name: 't', pieces: [[600, 0, 0.2]], start: 8, finish: 400, obstacles: [], ...o });

/** Pusti Pahuljka punom snagom i vozi do `s` (pravo, ili držeći `target`); vraća stanje i događaje. */
function drive(o: Partial<RawLevel>, to: number, target?: number, each?: (c: RideState) => void): { c: RideState; ev: RideEvent[] } {
  const l = make(o), c = newRide(l), ev: RideEvent[] = [];
  setPull(c, 1);
  release(c);
  while (c.phase === 'voznja' && c.s < to) {
    if (target !== undefined) c.target = target;
    step(c, l, FIXED_DT, (e) => ev.push(e));
    each?.(c);
  }
  return { c, ev };
}

describe('pojačanja', () => {
  it('uzme se dodirom, jednom, i javi se događajem', () => {
    const { c, ev } = drive({ powers: [{ type: 'magnet', s: 60, x: 0 }, { type: 'stit', s: 80, x: 3 }] }, 90);
    expect(ev.filter((e) => e.type === 'pojacanje')).toEqual([{ type: 'pojacanje', power: 'magnet', index: 0 }]);
    expect([...c.gotPow]).toEqual([1, 0]);
    expect(c.magnet).toBeGreaterThan(0);
    expect(c.magnet).toBeLessThan(MAGNET_TIME);
  });

  it('magnet kupi kovanice sa cijele širine staze', () => {
    const chestnuts = [{ s: 100, x: 4 }, { s: 110, x: -4 }];
    expect(drive({ chestnuts }, 130).c.kest).toBe(0);
    expect(drive({ chestnuts, powers: [{ type: 'magnet', s: 60, x: 0 }] }, 130).c.kest).toBe(2);
  });

  it('štit preživi jedan udarac, drugi ne', () => {
    const powers = [{ type: 'stit' as const, s: 60, x: 0 }];
    const one = drive({ powers, obstacles: [{ type: 'snjesko', s: 100, x: 0 }] }, 200);
    expect(one.c.phase).toBe('voznja');
    expect(one.ev.some((e) => e.type === 'odbijanje')).toBe(true);
    expect(one.c.stit).toBe(0);
    const rows = [100, 200].flatMap((s) => [-4, -2.7, -1.4, 0, 1.4, 2.7, 4].map((x) => ({ type: 'snjesko' as const, s, x })));
    expect(drive({ powers, obstacles: rows }, 300).c.phase).toBe('pad');
  });

  it('raketa ubrza iznad obične najveće brzine', () => {
    expect(drive({ powers: [{ type: 'raketa', s: 60, x: 0 }] }, 120).c.v).toBeGreaterThan(VMAX);
  });

  it('dvostruke marke idu samo u garažu, ne u broj kovanica', () => {
    const chestnuts = [{ s: 90, x: 0 }, { s: 100, x: 0 }], golden = [{ s: 110, x: 0 }];
    const plain = drive({ chestnuts, golden }, 130).c;
    expect([plain.kest, plain.gold, plain.bonus]).toEqual([2, 1, 2]);
    const twice = drive({ chestnuts, golden, powers: [{ type: 'duplo', s: 60, x: 0 }] }, 130).c;
    expect([twice.kest, twice.gold, twice.bonus]).toEqual([2, 1, 6]);
    expect(twice.duplo).toBeLessThan(DUPLO_TIME);
  });

  it('leteći ćilim nosi preko autobusa, pa se spusti', () => {
    const { c, ev } = drive({ powers: [{ type: 'cilim', s: 60, x: 0 }], obstacles: [{ type: 'autobus', s: 100, x: 0 }] }, 60 + 33 * (CILIM_TIME + 1.5));
    expect(c.phase).toBe('voznja');
    expect(c.cilim).toBe(0);
    expect(c.h).toBe(0);
    expect(ev).toContainEqual({ type: 'pojacanje-kraj', power: 'cilim' });
  });

  it('ćilim se ne spušta na prepreku, rampu ni ulicu: nosi dalje dok put nije slobodan', () => {
    const powers = [{ type: 'cilim' as const, s: 60, x: 0 }];
    const free = drive({ powers }, 390);
    const end = 60 + 24.5 * CILIM_TIME; // otprilike gdje bi se inače spustio
    const landed = (r: ReturnType<typeof drive>) => r.ev.filter((e) => e.type === 'doskok').length;
    expect(landed(free)).toBe(1);
    for (const o of [
      { obstacles: Array.from({ length: 6 }, (_, k) => ({ type: 'golf' as const, s: end - 10 + k * 9, x: 0 })) },
      { ramps: [{ s: end + 14, x: 0 }] },
      { movers: [{ type: 'autobus' as const, s: end + 12, from: 0, to: 0.001, period: 1000 }] },
    ]) {
      const { c, ev } = drive({ powers, ...o }, 390, 0);
      expect(c.phase).toBe('voznja');
      expect(ev.filter((e) => e.type === 'pojacanje-kraj')).toHaveLength(1);
      expect(ev.some((e) => e.type === 'skok' || e.type === 'pad')).toBe(false);
      expect(c.time).toBeGreaterThan(0);
    }
  });

  it('ćilim nad koritom drži visinu nad ledom, pa se spusti u korito', () => {
    let min = Infinity;
    const { c } = drive({ powers: [{ type: 'cilim', s: 60, x: 0 }], pipes: [{ from: 100, to: 340 }] }, 330, 5, (k) => {
      if (k.cilim > 0 && k.s > 90) min = Math.min(min, k.h);
    });
    expect(min).toBeGreaterThan(CILIM_H - 0.2);
    expect(c.phase).toBe('voznja');
    expect(c.h).toBe(0);
  });

  it('cilj u letu: vožnja se računa, a Pahuljko se spusti', () => {
    const l = make({ powers: [{ type: 'cilim', s: 370, x: 0 }] }), c = newRide(l), ev: RideEvent[] = [];
    setPull(c, 1);
    release(c);
    for (let t = 0; t < 30; t += FIXED_DT) step(c, l, FIXED_DT, (e) => ev.push(e));
    expect(ev.filter((e) => e.type === 'cilj')).toHaveLength(1);
    expect(c).toMatchObject({ phase: 'cilj', cilim: 0, h: 0, air: false, v: 0 });
  });

  it('novi pokušaj kreće bez pojačanja', () => {
    const o = { powers: [{ type: 'stit' as const, s: 50, x: 0 }, { type: 'magnet' as const, s: 60, x: 0 }] };
    const l = make(o);
    expect(drive(o, 100).c).toMatchObject({ stit: 1 });
    expect(newRide(l)).toMatchObject({ stit: 0, magnet: 0, duplo: 0, raketa: 0, cilim: 0 });
    expect([...newRide(l).gotPow]).toEqual([0, 0]);
  });

  it('štit preživi i vozilo koje prelazi ulicu', () => {
    for (const type of ['auto', 'tramvaj', 'autobus', 'ralica'] as const) {
      const { c, ev } = drive({
        powers: [{ type: 'stit', s: 60, x: 0 }], movers: [{ type, s: 120, from: 0, to: 0.001, period: 1000 }],
      }, 200);
      expect(c.phase, type).toBe('voznja');
      expect(ev.filter((e) => e.type === 'odbijanje'), type).toHaveLength(1);
    }
  });

  it('štit uz nasip: odbije se na stranu gdje ima mjesta, i pored dugog autobusa', () => {
    for (const x of [3, -3]) {
      const { c, ev } = drive({ powers: [{ type: 'stit', s: 60, x: x * 0.8 }], obstacles: [{ type: 'autobus', s: 120, x }] }, 112, x * 1.15);
      expect(ev.some((e) => e.type === 'odbijanje')).toBe(false);
      const l = make({ obstacles: [{ type: 'autobus', s: 120, x }] });
      while (c.phase === 'voznja' && c.s < 140) step(c, l, FIXED_DT, (e) => ev.push(e));
      expect(c.phase).toBe('voznja');
      expect(ev.filter((e) => e.type === 'odbijanje')).toHaveLength(1);
      expect(Math.abs(c.x)).toBeLessThan(1.5); // s unutrašnje strane autobusa
    }
  });

  it('magnet u koritu kupi i kovanice visoko na oba zida', () => {
    const o: Partial<RawLevel> = { pipes: [{ from: 100, to: 160 }], chestnuts: [{ s: 125, x: 5.2 }, { s: 135, x: -5.2 }] };
    expect(drive(o, 170, 0).c.kest).toBe(0);
    expect(drive({ ...o, powers: [{ type: 'magnet', s: 60, x: 0 }] }, 170, 0).c.kest).toBe(2);
  });

  it('obični ubrzivač ne skrati raketu', () => {
    const { c } = drive({ powers: [{ type: 'raketa', s: 60, x: 0 }], boosts: [{ s: 66, x: 0 }] }, 72);
    expect(c.lastBoost).toBe(0);
    expect(c.boost).toBeGreaterThan(RAKETA_TIME - 0.6);
    expect(c.v).toBeLessThanOrEqual(VBOOST);
  });

  it('kopija vožnje ne dijeli listu uzetih pojačanja', () => {
    const c = newRide(make({ powers: [{ type: 'magnet', s: 60, x: 0 }] }));
    cloneRide(c).gotPow[0] = 1;
    expect(c.gotPow[0]).toBe(0);
  });

  it('odbija nepoznatu vrstu i mjesto van staze', () => {
    expect(() => make({ powers: [{ type: 'krila' as never, s: 60, x: 0 }] })).toThrow(/nepoznata vrsta/);
    expect(() => make({ powers: [{ type: 'magnet', s: 60, x: 6 }] })).toThrow(/unutar korita/);
    expect(() => make({ powers: [{ type: 'magnet', s: 10, x: 0 }] })).toThrow(/između/);
  });
});
