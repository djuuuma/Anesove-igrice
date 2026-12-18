import { describe, expect, it, vi, afterEach } from 'vitest';
import { BOARD_SIZE, canPlace, newGame, placePiece, type GameState } from './logic/game';
import { serializeRun } from './logic/run';
import { getShape } from './logic/shapes';
import { hasSavedRun, hasSavedRunIn, runKey } from './savedRun';

/** Prvi dozvoljeni potez (prvi komad, prvo slobodno mjesto). */
function play(state: GameState): GameState {
  for (let i = 0; i < state.tray.length; i++) {
    const piece = state.tray[i];
    if (!piece) continue;
    for (let r = 0; r < BOARD_SIZE; r++) for (let c = 0; c < BOARD_SIZE; c++) {
      if (canPlace(state.board, getShape(piece.shapeId), r, c)) return placePiece(state, i, r, c)!.state;
    }
  }
  throw new Error('nema poteza');
}

const store = (entries: Record<string, string>) => (key: string) => entries[key] ?? null;
const saved = (state: GameState) => serializeRun({ state, activeMs: 1000, bestAtStart: 0 });

afterEach(() => { vi.unstubAllGlobals(); });

describe('„Nastavi“ (hasSavedRun)', () => {
  const mid = play(play(newGame(3)));

  it('ispravna nedovršena partija tog igrača; gost ima svoj ključ', () => {
    expect(runKey(null)).toBe('slozi.run.gost');
    expect(hasSavedRunIn(store({ 'slozi.run.ana': saved(mid) }), 'ana')).toBe(true);
    expect(hasSavedRunIn(store({ 'slozi.run.ana': saved(mid) }), 'bobo')).toBe(false);
    expect(hasSavedRunIn(store({ 'slozi.run.ana': saved(mid) }), null)).toBe(false);
    expect(hasSavedRunIn(store({ 'slozi.run.gost': saved(mid) }), null)).toBe(true);
  });

  it('nema „Nastavi“ za prazan, pokvaren, stari ili završen zapis', () => {
    expect(hasSavedRunIn(store({}), 'ana')).toBe(false);
    expect(hasSavedRunIn(store({ 'slozi.run.ana': '{' }), 'ana')).toBe(false);
    expect(hasSavedRunIn(store({ 'slozi.run.ana': JSON.stringify({ ...JSON.parse(saved(mid)), v: 99 }) }), 'ana')).toBe(false);
    expect(hasSavedRunIn(store({ 'slozi.run.ana': saved({ ...mid, gameOver: true }) }), 'ana')).toBe(false);
  });

  it('nikad ne baca grešku, ni bez localStoragea ni kad on baca', () => {
    expect(hasSavedRun('ana')).toBe(false); // Node nema localStorage
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blokirano'); } });
    expect(hasSavedRun('ana')).toBe(false);
    vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'slozi.run.ana' ? saved(mid) : null) });
    expect(hasSavedRun('ana')).toBe(true);
  });
});
