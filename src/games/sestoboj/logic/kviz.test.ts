import { describe, expect, it } from 'vitest';
import { parseTime } from './duel';
import {
  formatMs,
  kvizCanAnswer,
  kvizDot,
  kvizPoints,
  kvizTotals,
  parseKvizData,
  parseKvizResult,
  type KvizPick,
} from './kviz';

const pick = (c: number, ms: number): KvizPick => ({ c, ms });

describe('bodovanje pitanja', () => {
  // tačan odgovor je 2
  it('oba tačno: brži dobija 6, sporiji 0', () => {
    expect(kvizPoints(2, pick(2, 1500), pick(2, 2100), 'p1')).toEqual({ p1: 6, p2: 0 });
    expect(kvizPoints(2, pick(2, 2100), pick(2, 1500), 'p1')).toEqual({ p1: 0, p2: 6 });
  });
  it('oba tačno u istoj milisekundi: domaćin', () => {
    expect(kvizPoints(2, pick(2, 1500), pick(2, 1500), 'p1')).toEqual({ p1: 6, p2: 0 });
    expect(kvizPoints(2, pick(2, 1500), pick(2, 1500), 'p2')).toEqual({ p1: 0, p2: 6 });
  });
  it('brzina se poredi samo među tačnima', () => {
    expect(kvizPoints(2, pick(0, 500), pick(2, 9000), 'p1')).toEqual({ p1: -3, p2: 6 });
    expect(kvizPoints(2, pick(2, 9000), pick(1, 500), 'p2')).toEqual({ p1: 6, p2: -3 });
  });
  it('netačno −3, „Ne znam“ i bez odgovora 0', () => {
    expect(kvizPoints(2, pick(0, 500), pick(3, 900), 'p1')).toEqual({ p1: -3, p2: -3 });
    expect(kvizPoints(2, pick(-1, 500), pick(2, 900), 'p1')).toEqual({ p1: 0, p2: 6 });
    expect(kvizPoints(2, null, pick(2, 900), 'p1')).toEqual({ p1: 0, p2: 6 });
    expect(kvizPoints(2, pick(-1, 500), pick(0, 900), 'p1')).toEqual({ p1: 0, p2: -3 });
    expect(kvizPoints(2, pick(-1, 500), pick(-1, 900), 'p1')).toEqual({ p1: 0, p2: 0 });
    expect(kvizPoints(2, null, null, 'p2')).toEqual({ p1: 0, p2: 0 });
  });
  it('najviše jedan igrač dobija 6 po pitanju', () => {
    const opts: (KvizPick | null)[] = [null, pick(-1, 100), pick(0, 100), pick(1, 200), pick(1, 100), pick(3, 50)];
    for (const a of opts)
      for (const b of opts)
        for (const host of ['p1', 'p2'] as const)
          for (let c = 0; c < 4; c++) {
            const r = kvizPoints(c, a, b, host);
            expect([r.p1, r.p2].filter((x) => x === 6).length).toBeLessThanOrEqual(1);
            for (const x of [r.p1, r.p2]) expect([6, 0, -3]).toContain(x);
          }
  });
});

describe('pomoćne funkcije', () => {
  it('tačkice napretka', () => {
    expect(kvizDot({ p1: 6, p2: 0 })).toBe('p1');
    expect(kvizDot({ p1: -3, p2: 6 })).toBe('p2');
    expect(kvizDot({ p1: -3, p2: 0 })).toBe('minus');
    expect(kvizDot({ p1: 0, p2: 0 })).toBe('none');
  });
  it('formatMs i zbir', () => {
    expect(formatMs(2410)).toBe('2,4 s');
    expect(formatMs(0)).toBe('0,0 s');
    expect(formatMs(-5)).toBe('0,0 s');
    expect(kvizTotals([{ p1: 6, p2: -3 }, { p1: -3, p2: 0 }])).toEqual({ p1: 3, p2: -3 });
    expect(kvizTotals([])).toEqual({ p1: 0, p2: 0 });
  });
});

const askRaw = {
  type: 'kviz',
  n: 10,
  q: 3,
  step: 'ask',
  q_from: '2026-11-28 18:00:00.123456+00',
  kategorija: 'Geografija',
  pitanje: 'Koja rijeka protiče kroz Mostar?',
  odgovori: ['Una', 'Neretva', 'Drina', 'Bosna'],
  answered: { p1: true, p2: false },
  last: null,
  hist: [{ p1: 6, p2: 0 }, { p1: 0, p2: -3 }, { p1: 0, p2: 0 }],
};
const last = { correct: 1, p1: { c: 1, ms: 2410, pts: 6 }, p2: { c: null, ms: null, pts: 0 } };

describe('parsiranje', () => {
  it('ask', () => {
    const d = parseKvizData(askRaw, parseTime)!;
    expect(d.step).toBe('ask');
    expect(d.qFrom).toBe(Date.parse('2026-11-28T18:00:00.123Z'));
    expect(d.answered).toEqual({ p1: true, p2: false });
    expect(d.odgovori).toHaveLength(4);
    expect(d.hist).toHaveLength(3);
    expect(d.last).toBeNull();
  });
  it('intro nema pitanje', () => {
    const d = parseKvizData({ type: 'kviz', n: 10, q: 0, step: 'intro', answered: {}, hist: [] }, parseTime)!;
    expect(d.step).toBe('intro');
    expect(d.pitanje).toBeNull();
    expect(d.answered).toEqual({ p1: false, p2: false });
  });
  it('show traži last', () => {
    expect(parseKvizData({ ...askRaw, step: 'show' }, parseTime)).toBeNull();
    const d = parseKvizData({ ...askRaw, step: 'show', last }, parseTime)!;
    expect(d.last).toEqual(last);
  });
  it('odbija neispravne oblike, bez izuzetaka', () => {
    const bad = [
      { ...askRaw, n: 0 },
      { ...askRaw, q: 10 },
      { ...askRaw, q: -1 },
      { ...askRaw, q: 1.5 },
      { ...askRaw, step: 'play' },
      { ...askRaw, odgovori: ['a', 'b', 'c'] },
      { ...askRaw, odgovori: ['a', 'b', 'c', 4] },
      { ...askRaw, pitanje: null },
      { ...askRaw, q_from: 'juče' },
      { ...askRaw, hist: null },
      { ...askRaw, hist: [{ p1: 6 }] },
      { ...askRaw, step: 'show', last: { ...last, correct: 4 } },
      { ...askRaw, step: 'show', last: { ...last, p1: { c: 7, ms: 1, pts: 0 } } },
      { ...askRaw, step: 'show', last: { ...last, p1: { c: 1, ms: -1, pts: 0 } } },
    ];
    for (const b of bad) expect(parseKvizData(b as Record<string, unknown>, parseTime)).toBeNull();
  });
  it('rezultat runde', () => {
    const q = { pitanje: 'P?', odgovori: ['a', 'b', 'c', 'd'], correct: 0, p1: last.p1, p2: last.p2 };
    const r = parseKvizResult({ type: 'kviz', host: 'p2', pitanja: [q, q], p1: { points: 12 }, p2: { points: -3 } })!;
    expect(r.host).toBe('p2');
    expect(r.pitanja).toHaveLength(2);
    expect(r.p2.points).toBe(-3);
    expect(parseKvizResult({ type: 'kviz', pitanja: [{ ...q, correct: 9 }] })).toBeNull();
    expect(parseKvizResult({ type: 'kviz', pitanja: 'x' })).toBeNull();
  });
});

describe('kvizCanAnswer', () => {
  const d = parseKvizData(askRaw, parseTime)!;
  const t = d.qFrom!;
  it('samo u ask, prije roka i ako nisam već odgovorio', () => {
    expect(kvizCanAnswer(d, 'p2', t + 100, t + 10_000)).toBe(true);
    expect(kvizCanAnswer(d, 'p1', t + 100, t + 10_000)).toBe(false); // već odgovorio
    expect(kvizCanAnswer(d, 'p2', t - 1, t + 10_000)).toBe(false); // prerano
    expect(kvizCanAnswer(d, 'p2', t + 10_000, t + 10_000)).toBe(false); // rok
    expect(kvizCanAnswer({ ...d, step: 'show' }, 'p2', t + 100, t + 10_000)).toBe(false);
  });
});
