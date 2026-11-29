import { describe, expect, it } from 'vitest';
import {
  activeRow,
  boardRows,
  COMBO_LENGTH,
  feedback,
  isValidCombo,
  parseSkockoData,
  parseSkockoResult,
  pointsFor,
  SYMBOL_COUNT,
} from './skocko';

describe('parsiranje i tabla', () => {
  const g = (by: string, combo: number[], red = 0, yellow = 0) => ({ by, combo, red, yellow });

  it('stage_data iz baze', () => {
    const d = parseSkockoData({ type: 'sifra', turn: 'host', guesses: [g('p1', [0, 1, 2, 3], 1, 2)] });
    expect(d).toEqual({ type: 'sifra', turn: 'host', guesses: [{ by: 'p1', combo: [0, 1, 2, 3], red: 1, yellow: 2 }] });
    expect(parseSkockoData({ type: 'sifra', turn: 'host', guesses: [g('p1', [0, 1, 9, 3])] })).toBeNull();
    expect(parseSkockoData({ type: 'sifra', turn: 'host' })).toBeNull();
  });

  it('stage_result iz baze', () => {
    const r = parseSkockoResult({
      type: 'sifra', host: 'p2', secret: [5, 2, 5, 5], solved_by: 'p1', attempt: 7,
      p1: { points: 10 }, p2: { points: 0 },
    });
    expect(r).toEqual({ type: 'sifra', host: 'p2', secret: [5, 2, 5, 5], solvedBy: 'p1', attempt: 7, p1: { points: 10 }, p2: { points: 0 } });
    expect(parseSkockoResult({ type: 'sifra', host: 'p1', secret: [1, 2], solved_by: null })).toBeNull();
    expect(parseSkockoResult({ type: 'sifra', host: 'p1', secret: [1, 2, 3, 4], solved_by: null })?.solvedBy).toBeNull();
  });

  it('redovi: domaćin 0..5, protivnik uvijek u 7. redu', () => {
    const d = parseSkockoData({ type: 'sifra', turn: 'host', guesses: [g('p2', [0, 0, 0, 0]), g('p2', [1, 1, 1, 1])] })!;
    expect(boardRows(d, 'p2').map((x) => x?.combo[0] ?? null)).toEqual([0, 1, null, null, null, null, null]);
    expect(activeRow(d, 'p2')).toBe(2);
    // domaćinu isteklo vrijeme nakon 2 pokušaja → protivnik pogađa u 7. redu
    const o = { ...d, turn: 'opponent' as const };
    expect(activeRow(o, 'p2')).toBe(6);
    const done = { ...o, guesses: [...o.guesses, { by: 'p1' as const, combo: [2, 2, 2, 2], red: 0, yellow: 0 }] };
    expect(boardRows(done, 'p2')[6]?.combo).toEqual([2, 2, 2, 2]);
    expect(activeRow(done, 'p2')).toBeNull();
  });
});

// 0 srce, 1 pik, 2 baklava, 3 tref, 4 zvijezda, 5 kruna
describe('feedback', () => {
  it('sve na pravom mjestu', () => {
    expect(feedback([0, 1, 2, 3], [0, 1, 2, 3])).toEqual({ red: 4, yellow: 0 });
    expect(feedback([5, 5, 5, 5], [5, 5, 5, 5])).toEqual({ red: 4, yellow: 0 });
  });

  it('ništa zajedničko', () => {
    expect(feedback([0, 0, 1, 1], [2, 3, 4, 5])).toEqual({ red: 0, yellow: 0 });
  });

  it('svi znakovi na pogrešnom mjestu', () => {
    expect(feedback([0, 1, 2, 3], [3, 2, 1, 0])).toEqual({ red: 0, yellow: 4 });
  });

  it('ponavljanja: tajna ♥♥♠♦, pokušaj ♥♠♥♥', () => {
    // crveni: prvo srce; zajedno: min(3,2) srca + min(1,1) pik = 3 → žuti 2
    expect(feedback([0, 0, 1, 2], [0, 1, 0, 0])).toEqual({ red: 1, yellow: 2 });
  });

  it('ponavljanje u pokušaju se ne broji više puta nego u tajni', () => {
    expect(feedback([0, 1, 2, 3], [0, 0, 0, 0])).toEqual({ red: 1, yellow: 0 });
    expect(feedback([1, 0, 2, 3], [0, 0, 0, 4])).toEqual({ red: 1, yellow: 0 });
    expect(feedback([1, 2, 3, 0], [0, 0, 4, 4])).toEqual({ red: 0, yellow: 1 });
  });

  it('simetrično i u granicama (nasumično)', () => {
    let seed = 7;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % SYMBOL_COUNT;
    };
    for (let n = 0; n < 2000; n++) {
      const a = Array.from({ length: COMBO_LENGTH }, rnd);
      const b = Array.from({ length: COMBO_LENGTH }, rnd);
      const f = feedback(a, b);
      expect(f).toEqual(feedback(b, a));
      expect(f.red + f.yellow).toBeLessThanOrEqual(COMBO_LENGTH);
      expect(f.yellow).toBeGreaterThanOrEqual(0);
      expect(f.red === 4).toBe(a.join() === b.join());
    }
  });
});

describe('pointsFor', () => {
  it('tablica bodova', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(pointsFor)).toEqual([20, 20, 20, 20, 15, 10, 10]);
    expect(pointsFor(0)).toBe(0);
    expect(pointsFor(8)).toBe(0);
  });
});

describe('isValidCombo', () => {
  it('prihvata samo 4 znaka 0..5', () => {
    expect(isValidCombo([0, 5, 2, 2])).toBe(true);
    expect(isValidCombo([0, 1, 2])).toBe(false);
    expect(isValidCombo([0, 1, 2, 6])).toBe(false);
    expect(isValidCombo([0, 1, 2, -1])).toBe(false);
    expect(isValidCombo([0, 1, 2, 1.5])).toBe(false);
    expect(isValidCombo('0123')).toBe(false);
  });
});
