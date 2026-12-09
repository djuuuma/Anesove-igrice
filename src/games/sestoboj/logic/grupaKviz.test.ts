import { describe, expect, it } from 'vitest';
import { parseGrupa } from './grupa';
import { formatMs2, grupaKvizCanAnswer, kvizDotGrupa, kvizTotalsGrupa, parseGrupaKvizData, scoreKvizGrupa } from './grupaKviz';

// Isti slučajevi kao scripts/sql-tests/grupa-kviz.mjs (SQL i TS moraju se poklapati).
describe('scoreKvizGrupa', () => {
  it('najbrži tačan +6, sporiji tačan 0, netačan −3, ne znam / bez odgovora 0', () => {
    expect(
      scoreKvizGrupa(2, [
        { c: 2, ms: 1800 },
        { c: 2, ms: 2400 },
        { c: 0, ms: 900 },
        { c: -1, ms: 500 },
        null,
      ]),
    ).toEqual([6, 0, -3, 0, 0]);
  });
  it('isti ms → svi najbrži dobiju +6', () => {
    expect(scoreKvizGrupa(1, [{ c: 1, ms: 150 }, { c: 1, ms: 150 }, { c: 1, ms: 151 }])).toEqual([6, 6, 0]);
  });
  it('niko tačno → nema +6', () => {
    expect(scoreKvizGrupa(3, [{ c: 0, ms: 1 }, null, { c: -1, ms: 2 }])).toEqual([-3, 0, 0]);
  });
});

describe('prikaz', () => {
  it('vrijeme na dvije decimale s decimalnim zarezom', () => {
    expect(formatMs2(2370)).toBe('2,37 s');
    expect(formatMs2(0)).toBe('0,00 s');
    expect(formatMs2(10_412)).toBe('10,41 s');
  });
  it('tačkica napretka', () => {
    expect(kvizDotGrupa([0, 6, -3])).toEqual({ kind: 'won', seats: [1] });
    expect(kvizDotGrupa([6, 6, 0])).toEqual({ kind: 'won', seats: [0, 1] });
    expect(kvizDotGrupa([0, -3])).toEqual({ kind: 'minus' });
    expect(kvizDotGrupa([0, 0])).toEqual({ kind: 'none' });
  });
  it('zbir runde po mjestu', () => {
    expect(kvizTotalsGrupa([[6, 0, -3], [0, 6, 0], [-3, 6, 0]], 3)).toEqual([3, 12, -3]);
  });
});

describe('parseGrupaKvizData', () => {
  const time = (v: unknown) => (typeof v === 'string' ? Date.parse(v) : null);
  const ask = {
    type: 'kviz',
    n: 15,
    q: 3,
    step: 'ask',
    q_from: '2026-12-09T10:00:00Z',
    kategorija: 'Geografija',
    pitanje: 'Glavni grad?',
    odgovori: ['A', 'B', 'C', 'D'],
    last: null,
    hist: [[6, 0], [0, -3], [0, 0]],
  };
  it('pitanje u toku', () => {
    const d = parseGrupaKvizData(ask, time)!;
    expect(d.step).toBe('ask');
    expect(d.qFrom).toBe(Date.parse('2026-12-09T10:00:00Z'));
    expect(d.hist).toEqual([[6, 0], [0, -3], [0, 0]]);
  });
  it('poslije pitanja: odgovori svih igrača', () => {
    const d = parseGrupaKvizData(
      { ...ask, step: 'show', last: { correct: 1, igraci: [{ c: 1, ms: 2370, pts: 6 }, { c: null, ms: null, pts: 0 }] } },
      time,
    )!;
    expect(d.last).toEqual({ correct: 1, igraci: [{ c: 1, ms: 2370, pts: 6 }, { c: null, ms: null, pts: 0 }] });
  });
  it('uvod nema pitanja', () => {
    const d = parseGrupaKvizData({ ...ask, step: 'intro', q: 0, q_from: null, pitanje: null, odgovori: null, hist: [] }, time)!;
    expect(d.pitanje).toBeNull();
  });
  it('odbija neispravan oblik (i oblik iz dvoboja)', () => {
    expect(parseGrupaKvizData({ ...ask, step: 'show', last: null }, time)).toBeNull();
    expect(parseGrupaKvizData({ ...ask, hist: [{ p1: 6, p2: 0 }] }, time)).toBeNull();
    expect(parseGrupaKvizData({ ...ask, odgovori: ['A'] }, time)).toBeNull();
    expect(parseGrupaKvizData({ ...ask, q: 15 }, time)).toBeNull();
  });
  it('može li igrač odgovoriti', () => {
    const d = parseGrupaKvizData(ask, time)!;
    const t0 = d.qFrom!;
    expect(grupaKvizCanAnswer(d, false, t0 + 100, t0 + 10_000)).toBe(true);
    expect(grupaKvizCanAnswer(d, true, t0 + 100, t0 + 10_000)).toBe(false);
    expect(grupaKvizCanAnswer(d, false, t0 - 1, t0 + 10_000)).toBe(false);
    expect(grupaKvizCanAnswer(d, false, t0 + 10_000, t0 + 10_000)).toBe(false);
  });
  it('parseGrupa: kviz ide u `kviz`, ne u stageData', () => {
    const g = parseGrupa({
      id: 'g1',
      code: 'ABCD',
      status: 'playing',
      owner: 'u1',
      igraci: [{ id: 'u1', name: 'Ana', score: 6, submitted: true }],
      stages: ['kviz'],
      stage: 0,
      phase: 'play',
      stage_data: ask,
      updated_at: '2026-12-09T10:00:01Z',
    })!;
    expect(g.stageData).toBeNull();
    expect(g.kviz?.q).toBe(3);
  });
});
