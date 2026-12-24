import { describe, expect, it } from 'vitest';
import { addResult, badgeValues, emptyProgress, isOpen, nextLevel, parseProgress, totalPoints, totalStars } from './progress';
import { FIRST_SLED, SLEDS } from './sleds';
import type { LevelScore } from './score';

const score = (total: number, stars: 1 | 2 | 3, kest = 10): LevelScore =>
  ({ kest, gold: 0, bonus: 0, time: 20, perfect: false, timeBonus: 0, total, stars, fast: false });
const IDS = ['a-01', 'a-02', 'a-03'];

describe('upis rezultata', () => {
  it('prvi završetak otvori sljedeći nivo i doda kestenove', () => {
    const r = addResult(emptyProgress(), 'a-01', score(1500, 2, 30));
    expect(r.newBest).toBe(true);
    expect(r.before).toBeNull();
    expect(r.progress.levels['a-01']).toEqual({ stars: 2, points: 1500 });
    expect(r.progress.kest).toBe(30);
    expect(isOpen(r.progress, IDS, 'a-02')).toBe(true);
    expect(isOpen(r.progress, IDS, 'a-03')).toBe(false);
  });

  it('pamti najbolje bodove i najviše zvjezdica posebno; kestenovi se uvijek dodaju', () => {
    let p = addResult(emptyProgress(), 'a-01', score(2000, 1)).progress;
    const r = addResult(p, 'a-01', score(1800, 3));
    expect(r.newBest).toBe(false);
    expect(r.before).toEqual({ stars: 1, points: 2000 });
    p = r.progress;
    expect(p.levels['a-01']).toEqual({ stars: 3, points: 2000 });
    expect(p.kest).toBe(20);
    expect(addResult(p, 'a-01', score(2100, 1)).newBest).toBe(true);
  });

  it('ne mijenja stari napredak', () => {
    const p = emptyProgress();
    addResult(p, 'a-01', score(1500, 2));
    expect(p).toEqual(emptyProgress());
  });
});

describe('zbirovi i redoslijed', () => {
  const p = parseProgress({ levels: { 'a-01': { stars: 3, points: 3000 }, 'a-02': { stars: 1, points: 1200 }, stari: { stars: 2, points: 9999 } } });

  it('rezultat za rang-listu je zbir najboljih bodova postojećih nivoa', () => {
    expect(totalPoints(p, IDS)).toBe(4200);
    expect(totalStars(p, IDS)).toBe(4);
    expect(totalPoints(emptyProgress(), IDS)).toBe(0);
  });

  it('prvi nivo je uvijek otvoren, nepoznat nikad', () => {
    expect(isOpen(emptyProgress(), IDS, 'a-01')).toBe(true);
    expect(isOpen(emptyProgress(), IDS, 'a-02')).toBe(false);
    expect(isOpen(p, IDS, 'a-03')).toBe(true);
    expect(isOpen(p, IDS, 'x')).toBe(false);
  });

  it('sljedeći nivo', () => {
    expect(nextLevel(IDS, 'a-01')).toBe('a-02');
    expect(nextLevel(IDS, 'a-03')).toBeNull();
    expect(nextLevel(IDS, 'x')).toBeNull();
  });
});

describe('čitanje sačuvanog napretka', () => {
  it('pokvaren zapis daje prazan napredak', () => {
    for (const raw of [null, 'x', 5, [], { levels: 'x' }]) expect(parseProgress(raw)).toEqual(emptyProgress());
  });

  it('preskoči loše nivoe, ograniči brojeve, zadrži samo kupljeno sanjkalo', () => {
    const p = parseProgress({
      levels: { 'a-01': { stars: 7, points: 1500.7 }, 'A B': { stars: 2, points: 1 }, 'a-02': { stars: 0, points: 50 }, 'a-03': null },
      kest: -5,
      owned: ['tepsija', 'tepsija', 7, 'Loše ime', 'avion'],
      sled: 'raketa',
    });
    expect(p.levels).toEqual({ 'a-01': { stars: 3, points: 1500 } });
    expect(p.kest).toBe(0);
    expect(p.owned).toEqual([FIRST_SLED, 'tepsija']);
    expect(p.sled).toBe(FIRST_SLED);
    expect(parseProgress({ owned: ['tepsija'], sled: 'tepsija' }).sled).toBe('tepsija');
  });

  it('upisan pa pročitan napredak je isti', () => {
    const p = addResult(emptyProgress(), 'a-01', score(1500, 2, 30)).progress;
    expect(parseProgress(JSON.parse(JSON.stringify(p)))).toEqual(p);
  });
});

describe('vrijednosti za značke', () => {
  it('broji samo nivoe iz spiska, zvjezdice i punu garažu', () => {
    let p = addResult(emptyProgress(), 'a-01', score(1500, 2)).progress;
    p = addResult(p, 'a-02', score(900, 3)).progress;
    p = { ...p, levels: { ...p.levels, 'z-99': { stars: 3, points: 10 } } };
    expect(badgeValues(p, IDS, SLEDS.length)).toEqual({ nivoi: 2, zvjezdice: 5, garaza: 0 });
    const sve = { ...p, owned: SLEDS.map((s) => s.id) };
    expect(badgeValues(sve, IDS, SLEDS.length).garaza).toBe(1);
  });
});
