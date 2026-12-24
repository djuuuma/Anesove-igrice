import { describe, expect, it } from 'vitest';
import { PROBNI } from '../levels/probni';
import { LevelError, parseLevel, type RawLevel } from './level';

const base = (p: Partial<RawLevel> = {}): RawLevel => ({
  id: 'test',
  name: 'Test',
  pieces: [[400, 0, 0.1]],
  start: 0,
  finish: 300,
  obstacles: [{ type: 'snjesko', s: 100, x: 1 }],
  ...p,
});

const error = (p: Partial<RawLevel>) => {
  try {
    parseLevel(base(p));
  } catch (e) {
    expect(e).toBeInstanceOf(LevelError);
    return (e as Error).message;
  }
  throw new Error('nivo je prošao provjeru');
};

describe('parseLevel', () => {
  it('čita probni nivo: staza, poredane prepreke s veličinama', () => {
    const l = parseLevel(PROBNI);
    expect(l.track.end).toBe(930);
    expect(l.obstacles).toHaveLength(PROBNI.obstacles.length);
    for (let i = 1; i < l.obstacles.length; i++) expect(l.obstacles[i].s).toBeGreaterThanOrEqual(l.obstacles[i - 1].s);
    const kombi = l.obstacles.find((o) => o.type === 'kombi')!;
    expect(kombi).toMatchObject({ hw: 1.05, hd: 2.35, h: 2.1 });
  });

  it('odbija loše komade staze', () => {
    expect(error({ pieces: [] })).toMatch(/nijedan komad/);
    expect(error({ pieces: [[401, 0, 0.1]] })).toMatch(/djeljiva/);
    expect(error({ pieces: [[400, 120, 0.1]] })).toMatch(/skretanje/);
    expect(error({ pieces: [[400, 0, 0.95]] })).toMatch(/strmina/);
  });

  it('odbija loš start i cilj', () => {
    expect(error({ start: -15 })).toMatch(/start/);
    expect(error({ finish: 50 })).toMatch(/bar 100 m/);
    expect(error({ finish: 320 })).toMatch(/iza cilja/);
  });

  it('odbija loše prepreke', () => {
    expect(error({ obstacles: [{ type: 'tenk' as never, s: 100, x: 0 }] })).toMatch(/nepoznata vrsta/);
    expect(error({ obstacles: [{ type: 'golf', s: 100, x: 5 }] })).toMatch(/unutar korita/);
    expect(error({ obstacles: [{ type: 'golf', s: 10, x: 0 }] })).toMatch(/između/);
    expect(error({ obstacles: [{ type: 'golf', s: 310, x: 0 }] })).toMatch(/između/);
  });

  it('čita kestenove, rampe, ubrzivače, korito i auto; sve poredano po s', () => {
    const l = parseLevel(PROBNI);
    expect(l.goldenCount).toBe(3);
    expect(l.chestnutCount).toBe(PROBNI.chestnuts!.length);
    expect(l.chestnuts).toHaveLength(l.chestnutCount + 3);
    for (let i = 1; i < l.chestnuts.length; i++) expect(l.chestnuts[i].s).toBeGreaterThanOrEqual(l.chestnuts[i - 1].s);
    // kesten visoko na zidu korita: `top` uključuje visinu zida
    const wall = l.chestnuts.find((k) => k.s === 446)!;
    expect(wall.top).toBeGreaterThan(wall.y + 1.5);
    expect(l.ramps.map((r) => r.s)).toEqual([186, 404, 520, 652]);
    expect(l.movers[0]).toMatchObject({ type: 'auto', hw: 2.0, hd: 0.9 });
  });

  it('odbija loše rampe, ubrzivače, kestenove, korita i pokretne prepreke', () => {
    expect(error({ ramps: [{ s: 100, x: 3 }] })).toMatch(/stati u korito/);
    expect(error({ ramps: [{ s: 280, x: 0 }] })).toMatch(/rampa 1: s mora/);
    expect(error({ ramps: [{ s: 100, x: 0 }], pipes: [{ from: 110, to: 140 }] })).toMatch(/ne smije biti u koritu/);
    expect(error({ boosts: [{ s: 100, x: 5 }] })).toMatch(/ubrzivač 1/);
    expect(error({ chestnuts: [{ s: 100, x: 5 }] })).toMatch(/kesten 1: x/);
    expect(error({ chestnuts: [{ s: 100, x: 0, y: 9 }] })).toMatch(/visina/);
    expect(error({ golden: [1, 2, 3, 4].map((i) => ({ s: 100 + i, x: 0 })) })).toMatch(/najviše 3/);
    expect(error({ pipes: [{ from: 100, to: 105 }] })).toMatch(/bar 10 m/);
    expect(error({ pipes: [{ from: 60, to: 100 }, { from: 110, to: 150 }] })).toMatch(/preklapaju/);
    expect(error({ movers: [{ type: 'auto', s: 120, from: -30, to: 30, period: 0 }] })).toMatch(/period/);
    expect(error({ movers: [{ type: 'auto', s: 120, from: -30, to: 30, period: 6 }], pipes: [{ from: 110, to: 140 }] }))
      .toMatch(/ne smije biti u koritu/);
  });

  it('ulica ne smije biti na velikoj strmini, korito također', () => {
    const steep: RawLevel['pieces'] = [[130, 0, 0.1], [80, 0, 0.6], [300, 0, 0.1]];
    const movers: RawLevel['movers'] = [{ type: 'traktor', s: 140, from: -30, to: 30, period: 8 }];
    expect(error({ pieces: steep, movers })).toMatch(/ulica ne smije biti na strmini/);
    expect(() => parseLevel(base({ pieces: steep, movers: [{ ...movers[0], s: 60 }] }))).not.toThrow();
    expect(error({ pieces: steep, pipes: [{ from: 130, to: 170 }] })).toMatch(/korito 1: ne smije biti na velikoj strmini/);
  });

  it('nađe rubove velikih strmina (grebene), blage prelaze ne', () => {
    const l = parseLevel(base({ pieces: [[130, 0, 0.1], [80, 0, 0.6], [60, 0, 0.1], [40, 0, 0.3], [200, 0, 0.1]] }));
    expect(l.crests).toHaveLength(1);
    expect(l.crests[0].s).toBeGreaterThan(85);
    expect(l.crests[0].s).toBeLessThan(105);
    expect(l.crests[0].k).toBeGreaterThan(0.01);
  });

  it('u koritu kesten i prepreka smiju biti i uz zid (šire od obične staze)', () => {
    const l = parseLevel(base({ pipes: [{ from: 100, to: 140 }], chestnuts: [{ s: 120, x: 5.4 }] }));
    expect(l.chestnuts[0].x).toBe(5.4);
  });
});
