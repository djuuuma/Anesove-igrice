import { describe, expect, it } from 'vitest';
import { initialState, replay } from './game';
import { levelHash, parseLevel } from './level';
import {
  emptyProgress, firstUnsolved, fromRows, isPlayable, mergeProgress, openUnsolved, parseProgress,
  record, serializeProgress, toOpen, toRows, totalPoints, totalStars, type Progress,
} from './progress';
import { parseRun, runLevelId, serializeRun } from './run';
import { HINTS_PER_TRY, levelResult } from './score';
import type { Move, RawLevel } from './types';

describe('bodovi', () => {
  const lvl = { timeSec: 120, targetMoves: 12 };
  it('primjer iz plana: 45 s, 15 poteza → 837, dvije zvjezdice', () => {
    expect(levelResult(lvl, 45_000, 15)).toMatchObject({ points: 837, stars: 2, timePoints: 187, movePoints: 150, inTime: true, onTarget: false });
  });
  it('tačno na limitu se još dobijaju dvije zvjezdice, poslije samo jedna', () => {
    expect(levelResult(lvl, 120_000, 13).stars).toBe(2);
    expect(levelResult(lvl, 120_001, 1)).toMatchObject({ stars: 1, timePoints: 0, movePoints: 200, points: 700 });
  });
  it('tri zvjezdice u vremenu i cilju; granice 500 i 1000', () => {
    expect(levelResult(lvl, 0, 12)).toMatchObject({ stars: 3, points: 1000 });
    expect(levelResult(lvl, 1e9, 24).points).toBe(500);
    expect(levelResult(lvl, 1e9, 999).points).toBe(500);
    expect(levelResult(lvl, -5, 0).points).toBe(1000);
  });
  it('savjet uzima samo treću zvjezdicu; bodovi ostaju isti', () => {
    expect(levelResult(lvl, 0, 12, 1)).toMatchObject({ stars: 2, points: 1000 });
    expect(levelResult(lvl, 0, 12, HINTS_PER_TRY)).toMatchObject({ stars: 2, points: 1000 });
    expect(levelResult(lvl, 45_000, 15, 2)).toEqual(levelResult(lvl, 45_000, 15));
    expect(levelResult(lvl, 120_001, 1, 1).stars).toBe(1);
  });
});

describe('napredak', () => {
  const ids = ['k1-01', 'k1-02', 'k1-03', 'k1-04', 'k1-05', 'k1-06'];
  const p = (levels: Progress['levels']): Progress => ({ levels });

  it('čitanje i pisanje; pokvareni i nepoznati zapisi', () => {
    const a = p({ 'k1-01': { stars: 3, points: 900 } });
    expect(parseProgress(serializeProgress(a))).toEqual(a);
    expect(parseProgress('{')).toEqual(emptyProgress());
    expect(parseProgress(JSON.stringify({ v: 2, levels: a.levels }))).toEqual(emptyProgress());
    const mixed = parseProgress(JSON.stringify({ v: 1, levels: { 'k1-01': { stars: 4, points: 900 }, 'k1-02': { stars: 2, points: 700 }, 'k9-99': { stars: 1, points: 500 }, x: { stars: 1, points: 500 } } }));
    expect(mixed.levels).toEqual({ 'k1-02': { stars: 2, points: 700 }, 'k9-99': { stars: 1, points: 500 } });
    expect(totalPoints(mixed, ids)).toBe(700); // nepoznat k9-99 se čuva, ali ne računa
  });

  it('slabiji pokušaj ne smanjuje ništa; zvjezdice i bodovi se spajaju posebno', () => {
    let s = record(emptyProgress(), 'k1-01', { stars: 3, points: 800 });
    expect(s.improved).toBe(true);
    s = record(s.progress, 'k1-01', { stars: 1, points: 700 });
    expect(s.improved).toBe(false);
    s = record(s.progress, 'k1-01', { stars: 1, points: 900 });
    expect(s.improved).toBe(true);
    expect(s.progress.levels['k1-01']).toEqual({ stars: 3, points: 900 });
  });

  it('dva uređaja: spajanje uzima bolje, i ponavljanje ne mijenja ništa', () => {
    const a = p({ 'k1-01': { stars: 3, points: 700 }, 'k1-02': { stars: 1, points: 600 } });
    const b = p({ 'k1-01': { stars: 2, points: 900 }, 'k1-03': { stars: 2, points: 650 } });
    const m = mergeProgress(a, b);
    expect(m.levels).toEqual({ 'k1-01': { stars: 3, points: 900 }, 'k1-02': { stars: 1, points: 600 }, 'k1-03': { stars: 2, points: 650 } });
    expect(mergeProgress(m, b)).toEqual(m);
    expect(mergeProgress(m, m)).toEqual(m);
    expect(totalStars(m, ids)).toBe(6);
  });

  it('server: redovi u napredak i nazad; neispravni redovi se preskaču', () => {
    const rows = [{ level_id: 'k1-01', stars: 2, points: 750 }, { level_id: 'k1-01', stars: 3, points: 600 }, { level_id: 'bad', stars: 1, points: 500 }, null, { level_id: 'k1-02', stars: 1, points: 2000 }];
    expect(fromRows(rows).levels).toEqual({ 'k1-01': { stars: 3, points: 750 } });
    expect(fromRows('x').levels).toEqual({});
    expect(toRows(p({ 'k1-01': { stars: 2, points: 750 } }))).toEqual([{ level_id: 'k1-01', stars: 2, points: 750 }]);
  });

  it('otvorena su tri prva neriješena nivoa, i preko reda', () => {
    expect(openUnsolved(emptyProgress(), ids)).toEqual([0, 1, 2]);
    const q = p({ 'k1-01': { stars: 1, points: 500 }, 'k1-03': { stars: 1, points: 500 } });
    expect(openUnsolved(q, ids)).toEqual([1, 3, 4]);
    expect(firstUnsolved(q, ids)).toBe(1);
    expect(isPlayable(q, ids, 2)).toBe(true);
    expect(isPlayable(q, ids, 5)).toBe(false);
    expect(toOpen(q, ids, 5)).toBe(1);
    expect(toOpen(emptyProgress(), ids, 5)).toBe(3);
    expect(firstUnsolved(p(Object.fromEntries(ids.map((id) => [id, { stars: 1, points: 500 }]))), ids)).toBe(ids.length);
  });
});

describe('započet nivo', () => {
  const raw: RawLevel = {
    id: 'k1-01', map: ['AB.', '...'], blocks: { A: { color: 'crvena' }, B: { color: 'plava' } },
    doors: [{ at: [0, 0], side: 'left', len: 1, colors: ['crvena'] }, { at: [1, 0], side: 'left', len: 1, colors: ['plava'] }],
    timeSec: 60, targetMoves: 5,
  };
  const level = parseLevel(raw), hash = levelHash(raw);
  const moves: Move[] = [{ t: 'move', block: 'B', to: [1, 2] }];

  it('ispravan krug čuvanja i čitanja; stanje je ponovljeno', () => {
    const text = serializeRun({ levelId: 'k1-01', levelHash: hash, moves, madeMoves: 3, activeMs: 1200 });
    const r = parseRun(text, level, hash)!;
    expect(r.run).toEqual({ levelId: 'k1-01', levelHash: hash, moves, madeMoves: 3, activeMs: 1200 });
    expect(r.state).toEqual(replay(level, moves, initialState(level)));
    expect(runLevelId(text)).toBe('k1-01');
  });

  it('savjeti: zapis bez savjeta je isti kao prije, a iskorišteni savjeti se pamte', () => {
    const base = { levelId: 'k1-01', levelHash: hash, moves, madeMoves: 3, activeMs: 1200 };
    expect(serializeRun({ ...base, hints: 0 })).toBe(serializeRun(base));
    expect(JSON.parse(serializeRun(base))).not.toHaveProperty('hints');
    const r = parseRun(serializeRun({ ...base, hints: 2 }), level, hash)!;
    expect(r.run.hints).toBe(2);
    expect(parseRun(serializeRun(base), level, hash)!.run.hints).toBeUndefined();
  });

  it('odbija pokvaren, stari, tuđi, promijenjen, nedozvoljen i završen zapis', () => {
    const ok = { v: 1, levelId: 'k1-01', levelHash: hash, moves, madeMoves: 1, activeMs: 0 };
    const bad = (o: object) => parseRun(JSON.stringify({ ...ok, ...o }), level, hash);
    expect(parseRun('{', level, hash)).toBeNull();
    expect(parseRun(null, level, hash)).toBeNull();
    expect(bad({ v: 2 })).toBeNull();
    expect(bad({ levelId: 'k1-02' })).toBeNull();
    expect(bad({ levelHash: 'deadbeef' })).toBeNull();
    expect(bad({ moves: [{ t: 'move', block: 'A', to: [0, 0] }] })).toBeNull();
    expect(bad({ moves: [{ t: 'jump' }] })).toBeNull();
    expect(bad({ madeMoves: 0 })).toBeNull();
    expect(bad({ activeMs: -1 })).toBeNull();
    expect(bad({ activeMs: Infinity })).toBeNull();
    expect(bad({ hints: -1 })).toBeNull();
    expect(bad({ hints: 1.5 })).toBeNull();
    expect(bad({ hints: '1' })).toBeNull();
    expect(bad({ hints: HINTS_PER_TRY + 1 })).toBeNull();
    expect(bad({ hints: HINTS_PER_TRY })).not.toBeNull();
    expect(bad({ moves: [{ t: 'exit', block: 'A', from: [0, 0], door: 0 }, { t: 'exit', block: 'B', from: [0, 1], door: 1 }] })).toBeNull(); // B ne može tako
    const done = [{ t: 'exit', block: 'A', from: [0, 0], door: 0 }, { t: 'exit', block: 'B', from: [1, 0], door: 1 }];
    expect(bad({ moves: [{ t: 'move', block: 'B', to: [1, 1] }, ...done.slice(0, 1)], madeMoves: 2 })).not.toBeNull();
    expect(bad({ moves: [{ t: 'move', block: 'B', to: [1, 1] }, { t: 'exit', block: 'A', from: [0, 0], door: 0 }, { t: 'exit', block: 'B', from: [1, 0], door: 1 }], madeMoves: 3 })).toBeNull(); // riješen
  });
});
