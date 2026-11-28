import { describe, expect, it } from 'vitest';
import { isNewerOrSame, parseDuel, parseTime } from './duel';

const row = (over: Record<string, unknown> = {}) => ({
  id: 'd1', code: 'KX7P', status: 'playing', p1: 'A', p2: 'B', p1_name: 'ana', p2_name: 'bob',
  stages: ['broj', 'broj'], stage: 0, phase: 'play', stage_data: null, stage_result: null,
  deadline: null, p1_submitted: false, p2_submitted: false, p1_ready: true, p2_ready: false,
  p1_score: 0, p2_score: 0, winner: null, forfeit_by: null,
  updated_at: '2026-11-28T03:40:00.123456+00:00', ...over,
});

describe('parseTime', () => {
  it('čita Postgres formate (mikrosekunde, razmak, +00)', () => {
    const ms = Date.UTC(2026, 10, 28, 3, 40, 0, 123);
    expect(parseTime('2026-11-28T03:40:00.123456+00:00')).toBe(ms);
    expect(parseTime('2026-11-28 03:40:00.123456+00')).toBe(ms);
    expect(parseTime('2026-11-28T03:40:00.123456')).toBe(ms);
    expect(parseTime('nije datum')).toBeNull();
    expect(parseTime(null)).toBeNull();
  });
});

describe('parseDuel', () => {
  it('čita red iz baze', () => {
    const d = parseDuel(row())!;
    expect(d.p1Ready).toBe(true);
    expect(d.p2Ready).toBe(false);
    expect(d.phase).toBe('play');
    expect(d.updatedAt).toBe(Date.UTC(2026, 10, 28, 3, 40, 0, 123));
  });
  it('prihvata fazu ready i stages kao "{a,b}" string', () => {
    const d = parseDuel(row({ phase: 'ready', stages: '{broj,broj}' }))!;
    expect(d.phase).toBe('ready');
    expect(d.stages).toEqual(['broj', 'broj']);
  });
});

describe('parseDuel — Slagalica', () => {
  const L = ['a', 'k', 'u', 'ć', 'a', 'r', 'o', 't', 'i', 'n', 'e', 'lj'];
  it('čita slova i rezultat runde', () => {
    const d = parseDuel(
      row({
        stages: ['rijec', 'rijec'],
        stage_data: { type: 'rijec', letters: L },
        stage_result: {
          type: 'rijec', host: 'p2', computer: { word: 'ruka', len: 4 },
          p1: { word: 'kuća', len: 4, valid: true, points: 4 },
          p2: { word: 'kuat', len: 0, valid: false, points: 0 },
        },
      }),
    )!;
    expect(d.stageData).toEqual({ type: 'rijec', letters: L });
    expect(d.stageResult).toMatchObject({
      type: 'rijec', host: 'p2', computer: { word: 'ruka', len: 4 },
      p1: { word: 'kuća', valid: true }, p2: { valid: false, points: 0 },
    });
  });
  it('odbija neispravna slova', () => {
    expect(parseDuel(row({ stage_data: { type: 'rijec', letters: ['a', 'b'] } }))!.stageData).toBeNull();
    expect(parseDuel(row({ stage_data: { type: 'rijec', letters: [...L.slice(0, 11), 'x'] } }))!.stageData).toBeNull();
  });
});

describe('isNewerOrSame', () => {
  it('starije stanje ne pregazi novije, isto vrijeme se prihvata', () => {
    const old = parseDuel(row({ updated_at: '2026-11-28T03:40:00+00:00' }))!;
    const mid = parseDuel(row({ stage: 1, phase: 'reveal', updated_at: '2026-11-28T03:40:05+00:00' }))!;
    const fin = parseDuel(row({ stage: 1, phase: 'play', updated_at: '2026-11-28T03:40:05+00:00' }))!;
    expect(isNewerOrSame(mid, old)).toBe(true);
    expect(isNewerOrSame(fin, mid)).toBe(true); // ovo je bio bug: stanje runde 2 se odbacivalo
    expect(isNewerOrSame(old, fin)).toBe(false);
    expect(isNewerOrSame(old, null)).toBe(true);
  });
});
