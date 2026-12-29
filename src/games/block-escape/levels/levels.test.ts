import { describe, expect, it } from 'vitest';
import { isSolved, replay } from '../logic/game';
import { levelHash, parseLevel } from '../logic/level';
import { LEVEL_COUNT } from './broj';
import { ALL_LEVELS, LEVELS } from './index';
import { PROBNI } from './probni';
import { RJESENJA } from './rjesenja';

describe('nivoi igre', () => {
  it('ima ih 100, redom k1-01 … k5-20, i nijedan nije probni', () => {
    const want = Array.from({ length: 100 }, (_, i) => `k${Math.floor(i / 20) + 1}-${String((i % 20) + 1).padStart(2, '0')}`);
    expect(LEVELS.map((l) => l.id)).toEqual(want);
    expect(LEVEL_COUNT).toBe(LEVELS.length);
  });
});

describe('svi nivoi', () => {
  it('imaju ispravan zapis i jedinstven id', () => {
    const ids = ALL_LEVELS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const raw of ALL_LEVELS) expect(() => parseLevel(raw)).not.toThrow();
  });

  it('imaju provjereno rješenje za tačno ovaj zapis, i ono izvodi sve blokove u cilju poteza', () => {
    for (const raw of ALL_LEVELS) {
      const saved = RJESENJA[raw.id];
      expect(saved, `${raw.id}: nema rješenja; pokreni node scripts/build_block_escape.mjs`).toBeDefined();
      expect(saved.hash, `${raw.id}: nivo je promijenjen poslije provjere`).toBe(levelHash(raw));
      const end = replay(parseLevel(raw), saved.moves);
      expect(end, `${raw.id}: rješenje ima nedozvoljen potez`).not.toBeNull();
      expect(isSolved(end!)).toBe(true);
      expect(saved.moves.length).toBeLessThanOrEqual(raw.targetMoves);
    }
  }, 30_000); // teška provjera; uz sve ostale testove zna trajati duže od 5 s
});

describe('probni nivoi (korak 2 plana)', () => {
  const kinds = {
    osnove: (l: ReturnType<typeof parseLevel>) => !l.dynamic && !l.barriers.length && l.blocks.every((b) => !b.axis),
    sine: (l: ReturnType<typeof parseLevel>) => l.blocks.some((b) => b.axis),
    zid: (l: ReturnType<typeof parseLevel>) => l.barriers.some((b) => 'after' in b.opens),
    zvono: (l: ReturnType<typeof parseLevel>) => l.barriers.some((b) => 'block' in b.opens),
    vrata: (l: ReturnType<typeof parseLevel>) => l.doors.some((d) => d.colors.length > 1),
    boja: (l: ReturnType<typeof parseLevel>) => !!l.paint,
  };
  /** Najveća planirana tabla svijeta u kojem prepreka dolazi (kolone × redovi, §4). */
  const largest: Record<keyof typeof kinds, [number, number]> = { osnove: [6, 7], sine: [6, 8], zid: [7, 9], zvono: [7, 9], vrata: [7, 8], boja: [8, 10] };

  it('po tri za svaku vrstu, s tom preprekom i s najvećom tablom tog svijeta', () => {
    for (const [kind, has] of Object.entries(kinds) as [keyof typeof kinds, (l: ReturnType<typeof parseLevel>) => boolean][]) {
      const levels = PROBNI.filter((r) => r.id.startsWith(`p-${kind}-`)).map(parseLevel);
      expect(levels, kind).toHaveLength(3);
      for (const l of levels) expect(has(l), l.id).toBe(true);
      expect(levels.some((l) => l.cols === largest[kind][0] && l.rows === largest[kind][1]), kind).toBe(true);
    }
  });
});
