import { describe, expect, it } from 'vitest';
import { parseGrupa } from './grupa';
import {
  parseGrupaSkockoData,
  parseGrupaSkockoResult,
  parseSkockoMoje,
  rankSkockoBoards,
  scoreSkockoGrupa,
  skockoDone,
  skockoProgressText,
  solvedAttempt,
  type GrupaSkockoBoard,
} from './grupaSkocko';
import { feedback } from './skocko';

const sec = [0, 3, 3, 5];
const miss = (k: number) => {
  const c = sec.map((x, i) => (i === k % 4 ? (x + 1) % 6 : x));
  return { combo: c, ...feedback(sec, c) };
};
const hit = { combo: sec, red: 4, yellow: 0 };

// Isti slučajevi kao scripts/sql-tests/grupa-skocko.mjs (SQL i TS moraju se poklapati).
describe('scoreSkockoGrupa', () => {
  it('1.–4. pokušaj 20, 5. 15, 6. 10, bez pogotka 0', () => {
    const board = (n: number) => [...Array.from({ length: n - 1 }, (_, k) => miss(k)), hit];
    expect([1, 2, 3, 4, 5, 6].map((n) => scoreSkockoGrupa(board(n)))).toEqual([20, 20, 20, 20, 15, 10]);
    expect(scoreSkockoGrupa(Array.from({ length: 6 }, (_, k) => miss(k)))).toBe(0);
    expect(scoreSkockoGrupa([])).toBe(0);
  });
  it('pokušaj pogotka', () => {
    expect(solvedAttempt([miss(0), miss(1), hit])).toBe(3);
    expect(solvedAttempt([miss(0)])).toBeNull();
  });
});

describe('napredak na semaforu', () => {
  it('tekst kartice', () => {
    expect(skockoProgressText(0, false)).toBe('1. pokušaj');
    expect(skockoProgressText(2, false)).toBe('3. pokušaj');
    expect(skockoProgressText(3, true)).toBe('u 3. · +20');
    expect(skockoProgressText(5, true)).toBe('u 5. · +15');
    expect(skockoProgressText(6, false)).toBe('✗ promašaj');
  });
  it('završio tablu', () => {
    expect(skockoDone(2, true)).toBe(true);
    expect(skockoDone(6, false)).toBe(true);
    expect(skockoDone(5, false)).toBe(false);
  });
});

describe('rankSkockoBoards', () => {
  const b = (attempt: number | null, points: number, n: number): GrupaSkockoBoard => ({
    guesses: Array.from({ length: n }, (_, k) => (attempt !== null && k === n - 1 ? hit : miss(k))),
    attempt,
    points,
  });
  it('bodovi, pa raniji pogodak; isti bodovi = isto mjesto; izašli na kraju', () => {
    const boards = [b(null, 0, 6), b(4, 20, 4), b(1, 20, 1), b(5, 15, 5), b(null, 0, 2)];
    expect(rankSkockoBoards(boards, [false, false, false, false, true])).toEqual([
      { i: 2, place: 1 },
      { i: 1, place: 1 },
      { i: 3, place: 3 },
      { i: 0, place: 4 },
      { i: 4, place: 5 },
    ]);
  });
});

describe('parsiranje', () => {
  it('javni napredak', () => {
    expect(parseGrupaSkockoData({ type: 'sifra', tries: [0, 3, 6, 9], solved: [false, true] })).toEqual({
      type: 'sifra',
      tries: [0, 3, 6, 6],
      solved: [false, true, false, false],
    });
    expect(parseGrupaSkockoData({ type: 'sifra' })).toBeNull();
  });
  it('rezultat sa svim tablama', () => {
    const r = parseGrupaSkockoResult({
      type: 'sifra',
      secret: sec,
      igraci: [
        { guesses: [hit], attempt: 1, points: 20 },
        { guesses: [], attempt: null, points: 0 },
      ],
    })!;
    expect(r.secret).toEqual(sec);
    expect(r.igraci.map((x) => [x.guesses.length, x.attempt, x.points])).toEqual([
      [1, 1, 20],
      [0, null, 0],
    ]);
    expect(parseGrupaSkockoResult({ type: 'sifra', secret: [1, 2, 3], igraci: [] })).toBeNull();
  });
  it('moja tabla iz RPC-a', () => {
    expect(parseSkockoMoje({ guesses: [miss(0), hit] })).toHaveLength(2);
    expect(parseSkockoMoje(null)).toBeNull();
    expect(parseSkockoMoje({ guesses: [{ combo: [1, 2, 3, 9], red: 0, yellow: 0 }] })).toBeNull();
  });
  it('parseGrupa: Skocko ide u `skocko`, rezultat u stageResult', () => {
    const base = {
      id: 'g1',
      code: 'ABCD',
      status: 'playing',
      owner: 'u1',
      igraci: [
        { id: 'u1', name: 'Ana', score: 0 },
        { id: 'u2', name: 'Bobo', score: 0 },
      ],
      stages: ['sifra'],
      stage: 0,
      updated_at: '2026-12-09T10:00:01Z',
    };
    const g = parseGrupa({ ...base, phase: 'play', stage_data: { type: 'sifra', tries: [2, 0], solved: [false, false] } })!;
    expect(g.stageData).toBeNull();
    expect(g.skocko?.tries).toEqual([2, 0]);
    const r = parseGrupa({
      ...base,
      phase: 'reveal',
      stage_data: { type: 'sifra', tries: [1, 6], solved: [true, false] },
      stage_result: { type: 'sifra', secret: sec, igraci: [{ guesses: [hit], attempt: 1, points: 20 }, { guesses: [], attempt: null, points: 0 }] },
    })!;
    expect(r.stageResult?.type).toBe('sifra');
  });
});
