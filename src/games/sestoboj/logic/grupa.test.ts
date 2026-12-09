import { describe, expect, it } from 'vitest';
import {
  boardColumns,
  canStart,
  grupaPlaces,
  grupaStages,
  grupaWinner,
  initial,
  isNewerOrSameGrupa,
  parseGrupa,
  scoreBrojGrupa,
  scoreRijecGrupa,
  seatOf,
} from './grupa';

// Isti slučajevi kao scripts/sql-tests/grupa.mjs (SQL i TS moraju se poklapati).
describe('scoreRijecGrupa', () => {
  it('svi s najdužom riječi: +6 i +3 kad je jednaka računarovoj', () => {
    expect(scoreRijecGrupa([5, 5, null], 5)).toEqual({ points: [14, 14, 0], best: 5, computerBonus: 3 });
  });
  it('duža od računarove → +6, kraća → bez bonusa; ostali svoja slova', () => {
    expect(scoreRijecGrupa([7, 4, 6], 6).points).toEqual([19, 4, 6]);
    expect(scoreRijecGrupa([6, 4, null], 8)).toEqual({ points: [12, 4, 0], best: 6, computerBonus: 0 });
  });
  it('niko nema ispravnu riječ → svi 0', () => {
    expect(scoreRijecGrupa([null, null], 5)).toEqual({ points: [0, 0], best: null, computerBonus: 0 });
  });
});

describe('scoreBrojGrupa', () => {
  it('10 svima koji su najbliže', () => {
    expect(scoreBrojGrupa([21, 8, 75], 21)).toEqual([10, 0, 0]);
    expect(scoreBrojGrupa([21, null, 17], 19)).toEqual([10, 0, 10]);
    expect(scoreBrojGrupa([21, 21], 21)).toEqual([10, 10]);
  });
  it('bez ispravnog izraza nema bodova', () => {
    expect(scoreBrojGrupa([null, null, null], 500)).toEqual([0, 0, 0]);
    expect(scoreBrojGrupa([null, 900], 100)).toEqual([0, 10]);
  });
});

describe('grupaWinner', () => {
  const p = (id: string, score: number, left = false) => ({ id, score, left });
  it('jedini s najviše bodova', () => {
    expect(grupaWinner([p('a', 46), p('b', 18, true), p('c', 10)])).toBe('a');
  });
  it('izjednačenje za prvo mjesto → bez pobjednika', () => {
    expect(grupaWinner([p('a', 10), p('b', 10), p('c', 3)])).toBeNull();
  });
  it('igrač koji je izašao ne može pobijediti', () => {
    expect(grupaWinner([p('a', 50, true), p('b', 20), p('c', 10)])).toBe('b');
  });
  it('prijevremeni kraj → bez pobjednika', () => {
    expect(grupaWinner([p('a', 30), p('b', 0, true)], true)).toBeNull();
  });
});

describe('grupaPlaces', () => {
  it('isti bodovi = isto mjesto, izašli na kraju', () => {
    const places = grupaPlaces([
      { id: 'a', score: 20, left: false },
      { id: 'b', score: 40, left: true },
      { id: 'c', score: 20, left: false },
      { id: 'd', score: 5, left: false },
    ]);
    expect(places).toEqual([
      { id: 'a', place: 1 },
      { id: 'c', place: 1 },
      { id: 'd', place: 3 },
      { id: 'b', place: 4 },
    ]);
  });
});

describe('grupaStages', () => {
  it('puna partija (0037): 7 rundi + Asocijacije × N', () => {
    const base = ['rijec', 'rijec', 'broj', 'broj', 'sifra', 'parovi', 'kviz'];
    expect(grupaStages(2)).toEqual([...base, 'asocijacije', 'asocijacije']);
    expect(grupaStages(6)).toHaveLength(13);
    expect(grupaStages(6).slice(7).every((t) => t === 'asocijacije')).toBe(true);
  });
});

describe('parseGrupa', () => {
  const row = {
    id: 'g1',
    code: 'ABC12',
    status: 'playing',
    owner: 'u1',
    igraci: [
      { id: 'u1', name: 'Ana', seat: 0, score: 14, ready: true, submitted: true, left: false },
      { id: 'u2', name: 'Bobo', seat: 1, score: 6, ready: true, submitted: false, left: true },
    ],
    stages: '{rijec,rijec,broj,broj}',
    stage: 2,
    phase: 'reveal',
    stage_data: { type: 'broj', numbers: [1, 2, 3, 4, 10, 25], target: 300 },
    stage_result: { type: 'broj', igraci: [{ rpn: [25, 10, '*'], value: 250, points: 10 }, { rpn: null, value: null, points: 0 }] },
    stage_points: { '0': [8, 6], '2': [10, 0] },
    play_from: '2026-12-09T10:00:00Z',
    deadline: '2026-12-09T10:01:30Z',
    winner: null,
    ended_early: false,
    created_at: '2026-12-09T09:55:00Z',
    updated_at: '2026-12-09T10:01:31Z',
  };

  it('čita red tabele grupe (i Postgres niz kao tekst)', () => {
    const g = parseGrupa(row)!;
    expect(g.stages).toEqual(['rijec', 'rijec', 'broj', 'broj']);
    expect(g.igraci.map((p) => [p.seat, p.score, p.left])).toEqual([
      [0, 14, false],
      [1, 6, true],
    ]);
    expect(g.stageData).toEqual({ type: 'broj', numbers: [1, 2, 3, 4, 10, 25], target: 300 });
    expect(g.stageResult?.type).toBe('broj');
    expect(g.stagePoints['2']).toEqual([10, 0]);
    expect(g.deadline).toBe(Date.parse('2026-12-09T10:01:30Z'));
  });

  it('odbija neispravan red', () => {
    expect(parseGrupa(null)).toBeNull();
    expect(parseGrupa({ ...row, status: 'nesto' })).toBeNull();
    expect(parseGrupa({ ...row, owner: undefined })).toBeNull();
  });

  it('starije stanje ne pregazi novije', () => {
    const g = parseGrupa(row)!;
    const older = { ...g, updatedAt: g.updatedAt - 1 };
    expect(isNewerOrSameGrupa(older, g)).toBe(false);
    expect(isNewerOrSameGrupa(g, older)).toBe(true);
    expect(isNewerOrSameGrupa(g, null)).toBe(true);
  });

  it('pokretanje, mjesto i kolone semafora', () => {
    const g = { ...parseGrupa(row)!, status: 'waiting' as const };
    expect(seatOf(g, 'u2')).toBe(1);
    expect(seatOf(g, 'x')).toBeNull();
    expect(canStart(g)).toBe(true);
    expect(canStart({ ...g, igraci: [g.igraci[0], { ...g.igraci[1], ready: false }] })).toBe(false);
    expect(canStart({ ...g, igraci: [g.igraci[0]] })).toBe(false);
    expect([2, 3, 4, 5, 6].map(boardColumns)).toEqual([2, 3, 2, 3, 3]);
    expect(initial(' šemso')).toBe('Š');
  });
});
