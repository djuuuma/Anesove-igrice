import { describe, expect, it } from 'vitest';
import { Rng } from '../../../lib/rng';
import { applyMove, initialState, isSolved, replay } from './game';
import { parseLevel } from './level';
import { solve } from './solver';
import { COLORS, type Level, type RawLevel, type Side } from './types';

const make = (p: Partial<RawLevel> & Pick<RawLevel, 'map' | 'blocks' | 'doors'>): Level => parseLevel({ id: 'test', timeSec: 60, targetMoves: 5, ...p });
const solvedBy = (l: Level, moves: Parameters<typeof replay>[1]) => isSolved(replay(l, moves) ?? initialState(l));

describe('solve', () => {
  it('rješava nivo u kojem blok mora skloniti drugi', () => {
    const l = make({
      map: ['AB.', '...'],
      blocks: { A: { color: 'crvena' }, B: { color: 'plava' } },
      doors: [{ at: [0, 0], side: 'left', len: 1, colors: ['crvena'] }, { at: [1, 0], side: 'left', len: 1, colors: ['plava'] }],
    });
    const r = solve(l);
    expect(r.status).toBe('solved');
    expect(solvedBy(l, r.moves)).toBe(true);
  });

  it('prepoznaje nerješiv nivo (blok je preširok za jedina vrata)', () => {
    const l = make({ map: ['AA', '..'], blocks: { A: { color: 'crvena' } }, doors: [{ at: [0, 0], side: 'up', len: 1, colors: ['crvena'] }] });
    expect(solve(l).status).toBe('unsolvable');
    expect(solve(l, { method: 'events' }).status).toBe('unsolvable');
    expect(solve(l, { method: 'bfs' }).status).toBe('unsolvable');
  });

  it('javlja „nepoznato“ kad dostigne granicu stanja', () => {
    const l = make({
      map: ['AB.', '...'],
      blocks: { A: { color: 'crvena' }, B: { color: 'plava' } },
      doors: [{ at: [0, 0], side: 'left', len: 1, colors: ['crvena'] }, { at: [1, 0], side: 'left', len: 1, colors: ['plava'] }],
    });
    expect(solve(l, { maxStates: 1 }).status).toBe('unknown');
  });

  it('rješava i od zadatog stanja (za savjet), a riješeno stanje ne traži poteze', () => {
    const l = make({
      map: ['AB.', '...'],
      blocks: { A: { color: 'crvena' }, B: { color: 'plava' } },
      doors: [{ at: [0, 0], side: 'left', len: 1, colors: ['crvena'] }, { at: [1, 0], side: 'left', len: 1, colors: ['plava'] }],
    });
    const start = applyMove(l, initialState(l), { t: 'exit', block: 'A', from: [0, 0], door: 0 })!;
    for (const method of ['staged', 'events', 'bfs'] as const) {
      const r = solve(l, { method, start });
      expect(r.status, method).toBe('solved');
      expect(r.moves.every((m) => m.block === 'B'), method).toBe(true);
      expect(isSolved(replay(l, r.moves, start)!), method).toBe(true);
    }
    const end = replay(l, solve(l).moves)!;
    expect(solve(l, { method: 'bfs', start: end }).moves).toEqual([]);
  });

  it('šarena vrata: izlazak kroz obična vrata bi zaglavio nivo, a solver ga izbjegne', () => {
    const l = make({
      map: ['A.', '.B'],
      blocks: { A: { color: 'crvena' }, B: { color: 'plava' } },
      doors: [{ at: [0, 0], side: 'left', len: 1, colors: ['crvena'] }, { at: [1, 1], side: 'right', len: 1, colors: ['crvena', 'plava'] }],
    });
    const trap = applyMove(l, initialState(l), { t: 'exit', block: 'A', from: [0, 0], door: 0 })!;
    expect(solve(parseLevel({ ...rawOf(l), map: ['..', '.B'], blocks: { B: { color: 'plava' } } })).status).toBe('unsolvable');
    expect(trap.pos[0]).toBeNull();
    const r = solve(l);
    expect(r.status).toBe('solved');
    expect(r.moves.find((m) => m.block === 'A' && m.t === 'exit')).toMatchObject({ door: 1 });
    expect(solvedBy(l, r.moves)).toBe(true);
  });

  it('boja na podu: pogrešno obojen blok ne može izaći, a solver nađe pravi put', () => {
    const l = make({
      map: ['A...', 'B...'],
      blocks: { A: { color: 'bijela' }, B: { color: 'plava' } },
      paint: { color: 'plava', cells: [[1, 3]] },
      doors: [{ at: [0, 3], side: 'right', len: 1, colors: ['plava'] }, { at: [1, 3], side: 'right', len: 1, colors: ['plava', 'crvena'] }],
    });
    const r = solve(l);
    expect(r.status).toBe('solved');
    expect(solvedBy(l, r.moves)).toBe(true);
  });
});

/** Isti nivo kao sirovi zapis (za izmjene u testu). */
function rawOf(l: Level): RawLevel {
  const map = Array.from({ length: l.rows }, (_, r) => Array.from({ length: l.cols }, (_, c): string => (l.floor[r * l.cols + c] ? '.' : '#')));
  const blocks: RawLevel['blocks'] = {};
  for (const b of l.blocks) {
    for (const [dr, dc] of b.shape) map[b.start[0] + dr][b.start[1] + dc] = b.id;
    blocks[b.id] = b.axis ? { color: b.color, axis: b.axis } : { color: b.color };
  }
  return {
    id: l.id, map: map.map((r) => r.join('')), blocks,
    doors: l.doors.map((d) => ({ at: [d.cells[0][0], d.cells[0][1]], side: d.side, len: d.cells.length, colors: d.colors })),
    timeSec: l.timeSec, targetMoves: l.targetMoves,
  };
}

/** Mali nasumičan nivo; `dynamic` dodaje šarena vrata i boju na podu. */
function randomLevel(rng: Rng, dynamic = false): Level | null {
  const rows = 3 + rng.int(2), cols = 3 + rng.int(2), grid = Array.from({ length: rows }, () => Array(cols).fill('.'));
  const shapes = [[[0, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 0]], [[0, 0], [1, 0], [1, 1]]];
  const blocks: RawLevel['blocks'] = {}, ids = 'ABCD', colors = COLORS.slice(0, 3);
  for (let k = 0, n = 0; k < 30 && n < 2 + rng.int(3); k++) {
    const shape = shapes[rng.int(shapes.length)], r = rng.int(rows), c = rng.int(cols);
    if (!shape.every(([dr, dc]) => grid[r + dr]?.[c + dc] === '.')) continue;
    shape.forEach(([dr, dc]) => { grid[r + dr][c + dc] = ids[n]; });
    blocks[ids[n]] = rng.int(4) ? { color: colors[rng.int(3)] } : { color: colors[rng.int(3)], axis: rng.int(2) ? 'h' : 'v' };
    n++;
  }
  const sides: Side[] = ['up', 'down', 'left', 'right'], used = new Set<string>(), doors: RawLevel['doors'] = [];
  for (const color of colors) {
    const side = sides[rng.int(4)], along = side === 'up' || side === 'down' ? cols : rows, len = 1 + rng.int(2), start = rng.int(along - len + 1);
    const at: [number, number] = side === 'up' ? [0, start] : side === 'down' ? [rows - 1, start] : side === 'left' ? [start, 0] : [start, cols - 1];
    if (used.has(`${side}${start}`) || used.has(`${side}${start + len - 1}`)) continue;
    for (let k = 0; k < len; k++) used.add(`${side}${start + k}`);
    doors.push({ at, side, len, colors: dynamic && rng.int(2) ? [color, colors[(colors.indexOf(color) + 1 + rng.int(2)) % 3]] : [color] });
  }
  const free: [number, number][] = [];
  grid.forEach((row, r) => row.forEach((ch, c) => { if (ch === '.') free.push([r, c]); }));
  const paint = dynamic && free.length && rng.int(2) ? { color: colors[rng.int(3)], cells: [free[rng.int(free.length)]] } : null;
  try {
    return make({ map: grid.map((r) => r.join('')), blocks, doors, paint });
  } catch {
    return null;
  }
}

describe('brza pretraga i pretraga po događajima', () => {
  it('osnovna pravila: obje se slažu s pretragom svih stanja, a rješenja su ispravna', () => {
    const rng = new Rng(2026);
    let checked = 0, solved = 0;
    while (checked < 80) {
      const l = randomLevel(rng);
      if (!l) continue;
      checked++;
      const staged = solve(l), events = solve(l, { method: 'events' }), bfs = solve(l, { method: 'bfs', maxStates: 50_000 });
      expect(bfs.status).not.toBe('unknown');
      expect(staged.status).toBe(bfs.status);
      expect(events.status).toBe(bfs.status);
      if (bfs.status === 'solved') {
        solved++;
        for (const r of [staged, events, bfs]) expect(solvedBy(l, r.moves)).toBe(true);
        expect(bfs.moves.length).toBeLessThanOrEqual(staged.moves.length);
      }
    }
    expect(solved).toBeGreaterThan(20);
    expect(solved).toBeLessThan(80);
  }, 30_000); // teška provjera; uz sve ostale testove zna trajati duže od 5 s

  it('šarena vrata i boja na podu: pretraga po događajima i prečica ne mijenjaju odgovor', () => {
    const rng = new Rng(77);
    let checked = 0, solved = 0, dynamicSeen = 0;
    while (checked < 150) {
      const l = randomLevel(rng, true);
      if (!l) continue;
      checked++;
      if (l.dynamic) dynamicSeen++;
      const events = solve(l, { method: 'events', maxStates: 100_000 }), bfs = solve(l, { method: 'bfs', maxStates: 100_000 });
      expect(bfs.status).not.toBe('unknown');
      expect(events.status).toBe(bfs.status);
      if (events.status === 'solved') {
        solved++;
        expect(solvedBy(l, events.moves)).toBe(true);
      }
    }
    expect(dynamicSeen).toBeGreaterThan(100);
    expect(solved).toBeGreaterThan(30);
    expect(solved).toBeLessThan(150);
  }, 30_000); // teška provjera; uz sve ostale testove zna trajati duže od 5 s

  it('brza pretraga odbija nivo u kojem se može zaglaviti', () => {
    const l = make({ map: ['A.'], blocks: { A: { color: 'crvena' } }, doors: [{ at: [0, 1], side: 'right', len: 1, colors: ['crvena', 'plava'] }] });
    expect(() => solve(l, { method: 'staged' })).toThrow(/brza pretraga/);
  });
});
