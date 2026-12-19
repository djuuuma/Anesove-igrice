import { describe, expect, it } from 'vitest';
import { dnevniSeed } from '../../../lib/dnevni';
import { runKey } from '../savedRun';
import { dnevniKey, jeZavrsen, parseDnevni, serializeDnevni } from './dnevni';
import { newGame } from './game';
import { parseRun, serializeRun } from './run';

const DAN = '2026-12-19';

describe('zapis dnevnog izazova', () => {
  it('pokušaj koji traje čuva zapis partije za taj dan', () => {
    const state = { ...newGame(dnevniSeed(DAN, 'slozi')), moves: 1, score: 25 };
    const run = serializeRun({ state, activeMs: 4000, bestAtStart: 0 });
    const z = parseDnevni(serializeDnevni({ dan: DAN, run }), DAN);
    expect(jeZavrsen(z)).toBe(false);
    expect(parseRun(z && !jeZavrsen(z) ? z.run : null)?.state.seed).toBe(dnevniSeed(DAN, 'slozi'));
  });

  it('završen pokušaj pamti bodove i vrijeme', () => {
    const z = parseDnevni(serializeDnevni({ dan: DAN, score: 3125, durationMs: 180_500 }), DAN);
    expect(z).toEqual({ dan: DAN, score: 3125, durationMs: 180_500 });
    expect(jeZavrsen(z)).toBe(true);
  });

  it('zapis drugog dana i neispravan zapis se ne računaju', () => {
    expect(parseDnevni(serializeDnevni({ dan: '2026-12-18', score: 10, durationMs: 1 }), DAN)).toBeNull();
    for (const raw of [null, '', '{', '5', JSON.stringify({ dan: DAN }), JSON.stringify({ dan: DAN, score: -5, durationMs: 1 }), JSON.stringify({ dan: DAN, score: 5, durationMs: -1 })]) {
      expect(parseDnevni(raw, DAN)).toBeNull();
    }
  });

  it('ključ izazova je odvojen od obične partije', () => {
    expect(dnevniKey('abc')).toBe('slozi.dnevni.abc');
    expect(dnevniKey(null)).toBe('slozi.dnevni.gost');
    expect(dnevniKey('abc')).not.toBe(runKey('abc'));
  });
});

describe('početak izazova', () => {
  it('isti dan daje svima istu praznu tablu i prvi set komada', () => {
    const a = newGame(dnevniSeed(DAN, 'slozi'));
    const b = newGame(dnevniSeed(DAN, 'slozi'));
    expect(a).toEqual(b);
    expect(a.board.every((v) => v === 0)).toBe(true);
  });

  it('drugi dan daje drugi početak', () => {
    const danas = newGame(dnevniSeed(DAN, 'slozi'));
    const sutra = newGame(dnevniSeed('2026-12-20', 'slozi'));
    expect(sutra.rngState).not.toBe(danas.rngState);
  });
});
