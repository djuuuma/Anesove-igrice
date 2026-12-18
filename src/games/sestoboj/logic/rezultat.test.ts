import { describe, expect, it } from 'vitest';
import { parseDuel } from './duel';
import { parseGrupa } from './grupa';
import { duelResultScore, grupaResultScore } from './rezultat';

const duel = (over: Record<string, unknown> = {}) =>
  parseDuel({
    id: 'd1', code: 'KX7P', status: 'finished', p1: 'A', p2: 'B', p1_name: 'ana', p2_name: 'bob',
    stages: ['broj'], stage: 0, phase: 'reveal', p1_score: 42, p2_score: 17, winner: 'A',
    forfeit_by: null, updated_at: '2026-12-18T10:00:00Z', ...over,
  })!;

const grupa = (over: Record<string, unknown> = {}) =>
  parseGrupa({
    id: 'g1', code: 'GR5P', status: 'finished', owner: 'A',
    igraci: [
      { id: 'A', name: 'ana', score: 80, left: false },
      { id: 'B', name: 'bob', score: 55, left: true },
      { id: 'C', name: 'cica', score: -3, left: false },
    ],
    winner: 'A', ended_early: false, updated_at: '2026-12-18T10:00:00Z', ...over,
  })!;

describe('duelResultScore', () => {
  it('svako dobija svoje bodove iz završene partije', () => {
    expect(duelResultScore(duel(), 'A')).toBe(42);
    expect(duelResultScore(duel(), 'B')).toBe(17);
  });
  it('ko preda, ne dobija bodove; protivnik ih dobija', () => {
    const d = duel({ forfeit_by: 'B', winner: 'A' });
    expect(duelResultScore(d, 'B')).toBeNull();
    expect(duelResultScore(d, 'A')).toBe(42);
    // pobjeda predajom i s manje bodova
    expect(duelResultScore(duel({ forfeit_by: 'A', winner: 'B' }), 'B')).toBe(17);
  });
  it('nedovršena partija, gledalac i gost ne šalju ništa', () => {
    expect(duelResultScore(duel({ status: 'playing' }), 'A')).toBeNull();
    expect(duelResultScore(duel(), 'X')).toBeNull();
    expect(duelResultScore(duel(), null)).toBeNull();
  });
  it('rezultat ispod nule se šalje kao 0', () => {
    expect(duelResultScore(duel({ p2_score: -6 }), 'B')).toBe(0);
  });
});

describe('grupaResultScore', () => {
  it('aktivni igrači dobijaju svoje bodove (ispod nule → 0)', () => {
    expect(grupaResultScore(grupa(), 0)).toBe(80);
    expect(grupaResultScore(grupa(), 2)).toBe(0);
  });
  it('ko je izašao iz partije, ne dobija bodove', () => {
    expect(grupaResultScore(grupa(), 1)).toBeNull();
  });
  it('prekinuta partija: onaj ko je ostao dobija bodove, kao u dvoboju', () => {
    expect(grupaResultScore(grupa({ ended_early: true, winner: null }), 0)).toBe(80);
  });
  it('nedovršena partija i igrač kojeg nema ne šalju ništa', () => {
    expect(grupaResultScore(grupa({ status: 'playing' }), 0)).toBeNull();
    expect(grupaResultScore(grupa(), null)).toBeNull();
    expect(grupaResultScore(grupa(), 5)).toBeNull();
  });
});
