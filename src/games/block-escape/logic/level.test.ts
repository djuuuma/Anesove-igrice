import { describe, expect, it } from 'vitest';
import { LevelError, levelHash, parseLevel } from './level';
import type { RawLevel } from './types';

const base = (p: Partial<RawLevel> = {}): RawLevel => ({
  id: 'test',
  map: ['AA.', 'A.B', '..B'],
  blocks: { A: { color: 'crvena' }, B: { color: 'plava', axis: 'v' } },
  doors: [
    { at: [0, 0], side: 'up', len: 2, colors: ['crvena'] },
    { at: [1, 2], side: 'right', len: 2, colors: ['plava', 'zuta'] },
  ],
  timeSec: 60,
  targetMoves: 4,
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
  it('čita mapu, blokove, vrata i osobine', () => {
    const l = parseLevel(base());
    expect([l.rows, l.cols]).toEqual([3, 3]);
    expect(l.blocks.map((b) => b.id)).toEqual(['A', 'B']);
    expect(l.blocks[0]).toMatchObject({ start: [0, 0], shape: [[0, 0], [0, 1], [1, 0]], axis: null });
    expect(l.blocks[1]).toMatchObject({ start: [1, 2], shape: [[0, 0], [1, 0]], axis: 'v' });
    expect(l.doors[0].cells).toEqual([[0, 0], [0, 1]]);
    expect(l.doors[1].cells).toEqual([[1, 2], [2, 2]]);
    expect(l.dynamic).toBe(true);
    expect(parseLevel(base({ doors: [base().doors[0], { ...base().doors[1], colors: ['plava'] }] })).dynamic).toBe(false);
  });

  it('prepreke s malim slovom i boja na podu', () => {
    const l = parseLevel(base({ map: ['AAx', 'A.B', 'y.B'], barriers: { x: { after: 1 }, y: { block: 'A' } }, paint: { color: 'zuta', cells: [[2, 1]] } }));
    expect(l.barriers).toEqual([
      { id: 'x', cells: [[0, 2]], opens: { after: 1 } },
      { id: 'y', cells: [[2, 0]], opens: { block: 'A' } },
    ]);
    expect(l.paint).toEqual({ color: 'zuta', cells: [[2, 1]] });
    expect(l.floor.every(Boolean)).toBe(true);
  });

  it('odbija neispravne nivoe s jasnom porukom', () => {
    expect(error({ id: 'Loš id' })).toMatch(/id/);
    expect(error({ map: ['AA.', 'A.', '..B'] })).toMatch(/iste dužine/);
    expect(error({ map: ['AA.', 'A?B', '..B'] })).toMatch(/nepoznat znak/);
    expect(error({ map: ['AA.', 'A.B', 'C.B'] })).toMatch(/blok C nema opis/);
    expect(error({ map: ['A.A', '..B', '..B'] })).toMatch(/nisu spojena/);
    expect(error({ blocks: { ...base().blocks, D: { color: 'zuta' } } })).toMatch(/blok D nije na mapi/);
    expect(error({ doors: [{ at: [1, 1], side: 'up', len: 1, colors: ['crvena'] }, base().doors[1]] })).toMatch(/nije na ivici/);
    expect(error({ doors: [...base().doors, { at: [0, 0], side: 'up', len: 1, colors: ['crvena'] }] })).toMatch(/preklapa/);
    expect(error({ doors: [base().doors[0], { ...base().doors[1], colors: ['plava', 'plava'] }] })).toMatch(/ponavlja/);
    expect(error({ doors: [base().doors[0]] })).toMatch(/blok B nema vrata svoje boje/);
    expect(error({ map: ['AAx', 'A.B', '..B'], barriers: { x: { after: 2 } } })).toMatch(/prepreka x/);
    expect(error({ map: ['AAx', 'A.B', '..B'], barriers: { x: { block: 'Q' } } })).toMatch(/nepostojeći blok/);
    expect(error({ map: ['AAx', 'A.B', '..B'] })).toMatch(/prepreka x nema uslov/);
    expect(error({ paint: { color: 'zuta', cells: [[1, 2]] } })).toMatch(/ispod bloka/);
    expect(error({ map: ['AA#', 'A.B', '..B'], paint: { color: 'zuta', cells: [[0, 2]] } })).toMatch(/nije na podu/);
    expect(error({ timeSec: 5 })).toMatch(/vrijeme/);
    expect(error({ targetMoves: 0 })).toMatch(/ciljni broj/);
  });

  it('vrata uz rupu u tabli su na ivici', () => {
    const l = parseLevel(base({ map: ['AA.', 'A#B', '..B'], doors: [base().doors[0], base().doors[1], { at: [2, 1], side: 'up', len: 1, colors: ['crvena'] }] }));
    expect(l.doors[2].cells).toEqual([[2, 1]]);
  });
});

describe('levelHash', () => {
  it('ne zavisi od redoslijeda ključeva, a mijenja se sa svakom izmjenom', () => {
    const a = base(), b = { targetMoves: 4, timeSec: 60, doors: a.doors, blocks: { B: a.blocks.B, A: a.blocks.A }, map: a.map, id: 'test' } as RawLevel;
    expect(levelHash(a)).toBe(levelHash(b));
    expect(levelHash(a)).toMatch(/^[0-9a-f]{8}$/);
    expect(levelHash(base({ timeSec: 61 }))).not.toBe(levelHash(a));
    expect(levelHash(base({ map: ['AA.', 'A.B', '#.B'] }))).not.toBe(levelHash(a));
  });
});
