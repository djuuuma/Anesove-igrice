import { describe, expect, it } from 'vitest';
import { canPlace, newGame, placePiece, BOARD_SIZE, SCORE_SCALE, type GameState } from './game';
import { parseRun, serializeRun, RUN_VERSION } from './run';
import { getShape } from './shapes';

/** Odigraj prvi dozvoljeni potez (prvi komad, prvo slobodno mjesto). */
function playFirstMove(state: GameState): GameState {
  for (let i = 0; i < state.tray.length; i++) {
    const piece = state.tray[i];
    if (!piece) continue;
    const shape = getShape(piece.shapeId);
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        if (canPlace(state.board, shape, r, c)) return placePiece(state, i, r, c)!.state;
      }
    }
  }
  throw new Error('nema poteza');
}

function playMoves(state: GameState, n: number): GameState {
  for (let k = 0; k < n && !state.gameOver; k++) state = playFirstMove(state);
  return state;
}

const save = (state: GameState, activeMs = 1234, bestAtStart = 50) =>
  serializeRun({ state, activeMs, bestAtStart });

describe('sačuvana partija', () => {
  it('spremi pa učitaj daje isto stanje', () => {
    const state = playMoves(newGame(42), 5);
    const run = parseRun(save(state));
    expect(run).toEqual({ v: RUN_VERSION, state, activeMs: 1234, bestAtStart: 50 });
  });

  it('nastavljena partija dobija iste sljedeće komade kao neprekinuta', () => {
    const mid = playMoves(newGame(7), 4);
    const resumed = parseRun(save(mid))!.state;
    expect(playMoves(resumed, 6)).toEqual(playMoves(mid, 6));
  });

  it('odbacuje prazno, pokvareno i staru verziju', () => {
    const ok = JSON.parse(save(playMoves(newGame(1), 2)));
    expect(parseRun(null)).toBeNull();
    expect(parseRun('')).toBeNull();
    expect(parseRun('{nije json')).toBeNull();
    expect(parseRun(JSON.stringify({ ...ok, v: 999 }))).toBeNull();
    expect(parseRun(JSON.stringify({ ...ok, activeMs: -1 }))).toBeNull();
  });

  it('partiju iz verzije 1 nastavlja s pomnoženim bodovima', () => {
    const state = playMoves(newGame(5), 3);
    const old = JSON.parse(save(state, 1000, 40));
    const v1 = JSON.stringify({ ...old, v: 1, state: { ...old.state, score: 12 } });
    const run = parseRun(v1)!;
    expect(run.v).toBe(RUN_VERSION);
    expect(run.state.score).toBe(12 * SCORE_SCALE);
    expect(run.bestAtStart).toBe(40 * SCORE_SCALE);
  });

  it('odbacuje neispravnu tablu i ladicu', () => {
    const ok = JSON.parse(save(playMoves(newGame(1), 2)));
    const withState = (patch: object) => JSON.stringify({ ...ok, state: { ...ok.state, ...patch } });
    expect(parseRun(withState({ board: [1, 2, 3] }))).toBeNull();
    expect(parseRun(withState({ board: new Array(64).fill(99) }))).toBeNull();
    expect(parseRun(withState({ tray: [{ shapeId: 'ne-postoji', color: 1 }, null, null] }))).toBeNull();
    expect(parseRun(withState({ tray: [null, null, null] }))).toBeNull();
    expect(parseRun(withState({ score: -5 }))).toBeNull();
    expect(parseRun(withState({ gameOver: true }))).toBeNull();
  });

  it('ne nastavlja partiju u kojoj nijedan komad ne staje', () => {
    const state = newGame(3);
    const full = { ...state, board: new Array(64).fill(1) };
    expect(parseRun(save(full))).toBeNull();
  });
});
