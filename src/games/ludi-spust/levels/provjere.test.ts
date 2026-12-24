import { describe, expect, it } from 'vitest';
import { parseLevel, type RawLevel } from '../logic/level';
import { jumpHeight, jumpLength } from './kit';
import {
  BRINK_FREE, PASSAGE_MIN, SEE_MIN, archHits, badLandings, blindSpots, blockedPowers, lostAfterCrest, narrowestPassage, profile, speedAt, speeds, steepest,
} from './provjere';

/** Provjere nivoa moraju stvarno uhvatiti loš nivo (inače bi alat i testovi puštali sve). */

const make = (o: Partial<RawLevel>) =>
  parseLevel({ id: 't', name: 'T', pieces: [[900, 0, 0.17]], start: 8, finish: 600, obstacles: [], ...o });
/** Prilaz, rub na s 190 i 90 m strmine. */
const STRMO: RawLevel['pieces'] = [[200, 0, 0.18], [20, 0, 0.08], [90, 0, 0.7], [16, 0, 0.35], [600, 0, 0.17]];
const row = (s: number, xs: number[], type: 'sanduk' | 'golf' = 'sanduk') => xs.map((x) => ({ type, s, x }));

describe('provjere nivoa', () => {
  it('skok: visina i dužina po istoj formuli kao fizika', () => {
    expect(jumpHeight(27, jumpLength(27))).toBeCloseTo(0, 6);
    expect(jumpLength(38)).toBeGreaterThan(jumpLength(25) + 15);
  });

  it('profil brzine prati strminu, a spora vožnja je sporija od brze', () => {
    const l = make({ pieces: STRMO }), sp = speeds(l);
    expect(speedAt(profile(l), 260)).toBeGreaterThan(38);
    expect(speedAt(sp.slow, 60)).toBeLessThan(speedAt(sp.fast, 60) - 5);
    expect(steepest(l).grade).toBeCloseTo(0.7);
    expect(steepest(make({})).length).toBe(0);
  });

  it('zatvoren red nije prolaz, osim kad se s rampe preleti pri svakoj brzini', () => {
    const wall = row(214, [-4.2, -3.1, -1.6, 0, 1.6, 3.1, 4.2]);
    expect(narrowestPassage(make({ obstacles: wall })).width).toBeLessThan(PASSAGE_MIN);
    expect(narrowestPassage(make({ obstacles: wall, ramps: [{ s: 200, x: 0 }] })).width).toBe(Infinity);
    // predaleko iza rampe: spor Pahuljko ga ne preleti
    expect(narrowestPassage(make({ obstacles: wall.map((o) => ({ ...o, s: 228 })), ramps: [{ s: 200, x: 0 }] })).width).toBeLessThan(PASSAGE_MIN);
  });

  it('dugi autobus se provjeri cijelom dužinom', () => {
    const l = make({ obstacles: [{ type: 'autobus', s: 200, x: -2.4 }, { type: 'kombi', s: 204, x: 0.7 }, { type: 'kombi', s: 204, x: 2.9 }] });
    expect(narrowestPassage(l).width).toBeLessThan(PASSAGE_MIN);
  });

  it('skok s rampe: ni u prepreku, ni na nju pri doskoku, ni na ulicu', () => {
    const ramps = [{ s: 200, x: 0 }];
    expect(badLandings(make({ ramps }))).toEqual([]);
    expect(badLandings(make({ ramps, obstacles: row(212, [0], 'golf') }))).toEqual([]);
    expect(badLandings(make({ ramps, obstacles: [{ type: 'autobus', s: 212, x: 0 }] }))).toEqual([200]);
    expect(badLandings(make({ ramps, obstacles: row(232, [0]) }))).toEqual([200]);
    expect(badLandings(make({ ramps, obstacles: row(232, [3.6]) }))).toEqual([]);
    expect(badLandings(make({ ramps, movers: [{ type: 'auto', s: 230, from: -30, to: 30, period: 7 }] }))).toEqual([200]);
  });

  it('prepreka odmah iza ruba strmine se kasno vidi, a na dnu na vrijeme', () => {
    const at = (s: number) => blindSpots(make({ pieces: STRMO, obstacles: row(s, [0]) }));
    expect(at(215)).toHaveLength(1);
    expect(at(215)[0].sees).toBeLessThan(SEE_MIN);
    expect(at(300)).toEqual([]);
    const brink = make({ pieces: STRMO }).crests[0].s;
    expect(at(brink + BRINK_FREE - 2)).toHaveLength(1);
    expect(blindSpots(make({ obstacles: row(215, [0]) }))).toEqual([]);
  });

  it('ćilim ni skok ne smiju završiti u natpisu na luku', () => {
    const cilim = (s: number, o: Partial<RawLevel> = {}) => archHits(make({ powers: [{ type: 'cilim', s, x: 0 }], ...o }));
    expect(cilim(520)).toEqual([520]);
    expect(cilim(380)).toEqual([]);
    // iza cilja ćilima let traje još malo, jer nema gdje sletjeti
    expect(cilim(440, { obstacles: [560, 575, 590, 597].flatMap((s) => row(s, [-3.2, -1.6, 0, 1.6, 3.2])) })).toEqual([440]);
    // s rampe na dnu strmine skače se visoko
    expect(archHits(make({ pieces: STRMO, finish: 340, ramps: [{ s: 306, x: 0 }] }))).toEqual([306]);
    expect(archHits(make({ pieces: STRMO, finish: 440, ramps: [{ s: 306, x: 0 }] }))).toEqual([]);
  });

  it('rampa ili ubrzivač u skoku s grebena se ne mogu uzeti', () => {
    expect(lostAfterCrest(make({ pieces: STRMO, boosts: [{ s: 192, x: 0 }] }))).toEqual([192]);
    expect(lostAfterCrest(make({ pieces: STRMO, boosts: [{ s: 224, x: 0 }] }))).toEqual([]);
  });

  it('pojačanje iza prepreke mora biti dostupno', () => {
    const powers: RawLevel['powers'] = [{ type: 'stit', s: 200, x: 0 }];
    expect(blockedPowers(make({ powers, obstacles: row(200, [0.9]) }))).toEqual([]);
    expect(blockedPowers(make({ powers, obstacles: row(200, [-0.8, 0.8]) }))).toEqual([200]);
  });
});
