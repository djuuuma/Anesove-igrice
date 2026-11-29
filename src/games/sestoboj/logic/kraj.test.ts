import { describe, expect, it } from 'vitest';
import { parseDuel } from './duel';
import { gameScores } from './kraj';

const STAGES = ['rijec', 'rijec', 'broj', 'broj', 'kviz', 'asocijacije'];
const duel = (over: Record<string, unknown> = {}) =>
  parseDuel({
    id: 'd1', code: 'KX7P', status: 'finished', p1: 'A', p2: 'B', p1_name: 'ana', p2_name: 'bob',
    stages: STAGES, stage: 5, phase: 'reveal', p1_score: 46, p2_score: 49, winner: 'B', forfeit_by: null,
    stage_points: { 0: [17, 7], 1: [7, 18], 2: [10, 0], 3: [0, 10], 4: [12, -3], 5: [0, 17] },
    ...over,
  })!;

describe('gameScores', () => {
  it('sabira runde iste igre, redom igranja; neriješeno, nula i negativni bodovi', () => {
    expect(gameScores(duel())).toEqual([
      { type: 'rijec', p1: 24, p2: 25, state: 'done', winner: 'p2' },
      { type: 'broj', p1: 10, p2: 10, state: 'done', winner: 'tie' },
      { type: 'kviz', p1: 12, p2: -3, state: 'done', winner: 'p1' },
      { type: 'asocijacije', p1: 0, p2: 17, state: 'done', winner: 'p2' },
    ]);
  });

  it('runda bez zapisa je 0 : 0 (odigrana, neriješeno)', () => {
    const d = duel({ stage_points: { 0: [17, 7] }, p1_score: 17, p2_score: 7 });
    expect(gameScores(d)!.map((g) => g.winner)).toEqual(['p1', 'tie', 'tie', 'tie']);
  });

  it('kraj bez predaje: i zadnja runda u fazi play je odigrana (kviz nema pregled)', () => {
    const d = duel({ stages: ['kviz'], stage: 0, phase: 'play', stage_points: { 0: [6, 0] }, p1_score: 6, p2_score: 0 });
    expect(gameScores(d)).toEqual([{ type: 'kviz', p1: 6, p2: 0, state: 'done', winner: 'p1' }]);
  });

  it.each([
    // [runda, faza, stanja igara: rijec, broj, kviz, asocijacije]
    [2, 'play', ['done', 'cut', 'none', 'none']],
    [3, 'generate', ['done', 'cut', 'none', 'none']], // jedna od dvije runde odigrana
    [3, 'reveal', ['done', 'done', 'none', 'none']],
    [4, 'generate', ['done', 'done', 'none', 'none']],
    [4, 'play', ['done', 'done', 'cut', 'none']],
  ])('predaja u rundi %i (%s)', (stage, phase, states) => {
    const d = duel({ forfeit_by: 'B', winner: 'A', stage, phase, stage_points: { 0: [5, 9] }, p1_score: 5, p2_score: 9 });
    const games = gameScores(d)!;
    expect(games.map((g) => g.state)).toEqual(states);
    expect(games.filter((g) => g.state !== 'done').every((g) => g.winner === null)).toBe(true);
  });

  it('null kad bodovi nisu poznati, nisu ispravni ili se ne slažu s ukupnim', () => {
    expect(gameScores(duel({ stage_points: undefined }))).toBeNull();
    expect(gameScores(duel({ stage_points: null }))).toBeNull();
    expect(gameScores(duel({ stage_points: { 0: [1] } }))).toBeNull();
    expect(gameScores(duel({ stage_points: { x: [1, 2] } }))).toBeNull();
    expect(gameScores(duel({ p1_score: 47 }))).toBeNull();
  });
});
