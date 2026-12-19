import { describe, expect, it } from 'vitest';
import { duelZnacke, grupaZnacke } from './znacke';

const rijecRes = (len: number, valid = true) => ({ word: 'x', len, valid, points: 0 });

describe('značke iz dvoboja', () => {
  it('ispravna riječ javlja broj pločica (najviše 12), neispravna ništa', () => {
    const d = (p1: ReturnType<typeof rijecRes>) => ({
      phase: 'reveal' as const,
      stageData: { type: 'rijec' as const, letters: [] },
      stageResult: { type: 'rijec' as const, host: 'p1' as const, computer: { word: null, len: 0 }, p1, p2: rijecRes(4) },
    });
    expect(duelZnacke(d(rijecRes(9)), 'p1')).toEqual([['sestoboj.rijec', 9]]);
    expect(duelZnacke(d(rijecRes(14)), 'p1')).toEqual([['sestoboj.rijec', 12]]);
    expect(duelZnacke(d(rijecRes(9, false)), 'p1')).toEqual([]);
    expect(duelZnacke(d(rijecRes(9)), 'p2')).toEqual([['sestoboj.rijec', 4]]);
    expect(duelZnacke({ ...d(rijecRes(9)), phase: 'play' }, 'p1')).toEqual([]);
  });

  it('tačan broj samo za onoga ko ga je dobio', () => {
    const d = {
      phase: 'reveal' as const,
      stageData: { type: 'broj' as const, numbers: [], target: 512 },
      stageResult: {
        type: 'broj' as const,
        p1: { rpn: null, value: 512, points: 0 },
        p2: { rpn: null, value: 510, points: 0 },
      },
    };
    expect(duelZnacke(d, 'p1')).toEqual([['sestoboj.moj-broj', 1]]);
    expect(duelZnacke(d, 'p2')).toEqual([]);
  });

  it('Skocko iz prve: samo pogodak u 1. pokušaju, i samo za onoga ko je pogodio', () => {
    const d = (solvedBy: 'p1' | 'p2' | null, attempt: number | null) => ({
      phase: 'reveal' as const,
      stageData: null,
      stageResult: { type: 'sifra' as const, host: 'p1' as const, secret: [], solvedBy, attempt, p1: { points: 0 }, p2: { points: 0 } },
    });
    expect(duelZnacke(d('p1', 1), 'p1')).toEqual([['sestoboj.skocko', 1]]);
    expect(duelZnacke(d('p1', 1), 'p2')).toEqual([]);
    expect(duelZnacke(d('p1', 2), 'p1')).toEqual([]);
    expect(duelZnacke(d(null, null), 'p1')).toEqual([]);
  });
});

describe('značke iz grupe', () => {
  it('po mjestu igrača', () => {
    const rijec = {
      phase: 'reveal' as const,
      stageData: null,
      stageResult: { type: 'rijec' as const, computer: { word: null, len: 0 }, igraci: [rijecRes(8), rijecRes(11, false)] },
    };
    expect(grupaZnacke(rijec, 0)).toEqual([['sestoboj.rijec', 8]]);
    expect(grupaZnacke(rijec, 1)).toEqual([]);
    expect(grupaZnacke(rijec, 5)).toEqual([]);

    const broj = {
      phase: 'reveal' as const,
      stageData: { type: 'broj' as const, numbers: [], target: 99 },
      stageResult: { type: 'broj' as const, igraci: [{ rpn: null, value: 98, points: 0 }, { rpn: null, value: 99, points: 0 }] },
    };
    expect(grupaZnacke(broj, 1)).toEqual([['sestoboj.moj-broj', 1]]);
    expect(grupaZnacke(broj, 0)).toEqual([]);

    const sifra = {
      phase: 'reveal' as const,
      stageData: null,
      stageResult: {
        type: 'sifra' as const,
        secret: [],
        igraci: [
          { guesses: [], attempt: 1, points: 20 },
          { guesses: [], attempt: 3, points: 20 },
        ],
      },
    };
    expect(grupaZnacke(sifra, 0)).toEqual([['sestoboj.skocko', 1]]);
    expect(grupaZnacke(sifra, 1)).toEqual([]);
  });
});
