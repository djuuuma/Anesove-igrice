import { describe, expect, it } from 'vitest';
import { Rng } from '../../../lib/rng';
import { ALL_LEVELS, LEVELS } from '../levels/index';
import { RJESENJA } from '../levels/rjesenja';
import { applyMove, initialState, isSolved, legalMoves, replay } from './game';
import { parseLevel } from './level';
import { nextHint, type Savjet } from './savjet';
import { solve } from './solver';
import type { Level, Move, RawLevel } from './types';

const make = (p: Partial<RawLevel> & Pick<RawLevel, 'map' | 'blocks' | 'doors'>): Level => parseLevel({ id: 'test', timeSec: 60, targetMoves: 5, ...p });

/** Igra samo po savjetima (uz povratak kad ga savjet traži), najviše `max` savjeta. */
function follow(level: Level, solution: readonly Move[], start: Move[] = [], max = 300) {
  let moves = [...start], s = replay(level, moves)!;
  const kinds: Savjet['t'][] = [];
  for (let n = 0; n < max && !isSolved(s); n++) {
    const h = nextHint(level, solution, moves, s);
    kinds.push(h.t);
    if (h.t === 'nema') break;
    if (h.t === 'nazad') {
      moves = moves.slice(0, h.keep);
      s = replay(level, moves)!;
    }
    const next = applyMove(level, s, h.move);
    if (!next) break; // nedozvoljen savjet: test pada na `solved`
    s = next;
    moves.push(h.move);
  }
  return { solved: isSolved(s), kinds, moves };
}

describe('savjet', () => {
  it('na putu rješenja je savjet sljedeći potez tog rješenja', () => {
    const raw = LEVELS.find((r) => RJESENJA[r.id].moves.length >= 5)!, level = parseLevel(raw), sol = RJESENJA[raw.id].moves;
    expect(nextHint(level, sol, [], initialState(level))).toEqual({ t: 'potez', move: sol[0] });
    const three = sol.slice(0, 3);
    expect(nextHint(level, sol, three, replay(level, three)!)).toEqual({ t: 'potez', move: sol[3] });
  });

  it('samo savjetima se od početka rješava svaki nivo, tačno provjerenim rješenjem', () => {
    for (const raw of ALL_LEVELS) {
      const level = parseLevel(raw), sol = RJESENJA[raw.id].moves;
      const r = follow(level, sol);
      expect(r.solved, raw.id).toBe(true);
      expect(r.moves, raw.id).toEqual(sol);
    }
  }, 30_000);

  it('bez šarenih vrata blok koji je izašao ranije ne smeta: njegovi potezi se preskaču', () => {
    const l = make({
      map: ['A.', 'B.'],
      blocks: { A: { color: 'crvena' }, B: { color: 'plava' } },
      doors: [{ at: [0, 1], side: 'right', len: 1, colors: ['crvena'] }, { at: [1, 1], side: 'right', len: 1, colors: ['plava'] }],
    });
    const sol = solve(l).moves;
    expect(sol[0].block).toBe('A'); // rješenje prvo izvodi A
    const early: Move = { t: 'exit', block: 'B', from: [1, 1], door: 1 };
    const s = applyMove(l, initialState(l), early)!;
    expect(nextHint(l, sol, [early], s)).toEqual({ t: 'potez', move: sol[0] });
    expect(follow(l, sol, [early]).solved).toBe(true);
  });

  it('kad je igrač skrenuo s puta, savjet je dozvoljen potez koji vodi nazad na put', () => {
    const raw = LEVELS.find((r) => !parseLevel(r).dynamic && RJESENJA[r.id].moves.length >= 8)!;
    const level = parseLevel(raw), sol = RJESENJA[raw.id].moves;
    let s = replay(level, sol.slice(0, 2))!;
    const off = legalMoves(level, s).find((m) => m.t === 'move' && JSON.stringify(m) !== JSON.stringify(sol[2]))!;
    s = applyMove(level, s, off)!;
    const h = nextHint(level, sol, [...sol.slice(0, 2), off], s);
    expect(h.t).toBe('potez');
    expect(applyMove(level, s, (h as { move: Move }).move)).not.toBeNull();
    const r = follow(level, sol, [...sol.slice(0, 2), off]);
    expect(r.solved).toBe(true);
    expect(r.kinds).not.toContain('nazad');
  });

  it('šarena vrata: poslije izlaska koji zaglavi nivo savjet nudi povratak', () => {
    const l = make({
      map: ['A.', '.B'],
      blocks: { A: { color: 'crvena' }, B: { color: 'plava' } },
      doors: [{ at: [0, 0], side: 'left', len: 1, colors: ['crvena'] }, { at: [1, 1], side: 'right', len: 1, colors: ['crvena', 'plava'] }],
    });
    const sol = solve(l).moves;
    const trap: Move = { t: 'exit', block: 'A', from: [0, 0], door: 0 };
    const s = applyMove(l, initialState(l), trap)!;
    const h = nextHint(l, sol, [trap], s);
    expect(h).toEqual({ t: 'nazad', keep: 0, move: sol[0] });
    expect(follow(l, sol, [trap]).solved).toBe(true);
  });

  it('nema savjeta za riješenu tablu ni za rješenje koje ne odgovara nivou', () => {
    const raw = LEVELS[0], level = parseLevel(raw), sol = RJESENJA[raw.id].moves;
    expect(nextHint(level, sol, sol, replay(level, sol)!)).toEqual({ t: 'nema' });
    expect(nextHint(level, RJESENJA[LEVELS[1].id].moves, [], initialState(level))).toEqual({ t: 'nema' });
  });

  it('nasumične table na svim nivoima: savjeti uvijek vode do kraja, i rijetko nazad', () => {
    const rng = new Rng(1812);
    let runs = 0, back = 0;
    for (const raw of LEVELS) {
      const level = parseLevel(raw), sol = RJESENJA[raw.id].moves;
      for (let k = 0; k < 2; k++) {
        let s = initialState(level);
        const moves: Move[] = [];
        for (let n = 3 + rng.int(13); n > 0; n--) {
          const all = legalMoves(level, s), m = all[rng.int(all.length)], next = m && applyMove(level, s, m);
          if (!next || isSolved(next)) break;
          s = next;
          moves.push(m);
        }
        const r = follow(level, sol, moves);
        expect(r.solved, `${raw.id} poslije ${JSON.stringify(moves)}`).toBe(true);
        expect(r.kinds.filter((t) => t === 'nazad').length, raw.id).toBeLessThanOrEqual(1);
        runs++;
        if (r.kinds.includes('nazad')) back++;
        // bez šarenih vrata i boje nijedan potez ne zatvara put, pa povratak skoro nikad ne treba
        if (!level.dynamic) expect(r.kinds, raw.id).not.toContain('nazad');
      }
    }
    expect(back / runs).toBeLessThan(0.15);
  }, 60_000);
});
