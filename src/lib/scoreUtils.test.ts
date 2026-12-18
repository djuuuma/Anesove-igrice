import { describe, expect, it } from 'vitest';
import { isNewRecord, sanitizeResult, scoreQueuedMessage, scoreSaveErrorMessage } from './scoreUtils';

describe('sanitizeResult', () => {
  it('zaokružuje i ograničava trajanje', () => {
    expect(sanitizeResult({ score: 12.6, durationMs: 1000.4 })).toEqual({ score: 13, durationMs: 1000 });
    expect(sanitizeResult({ score: 5, durationMs: -3 })).toEqual({ score: 5, durationMs: 0 });
    expect(sanitizeResult({ score: 5, durationMs: 1e12 })).toEqual({ score: 5, durationMs: 86_400_000 });
  });

  it('odbacuje besmislene rezultate', () => {
    expect(sanitizeResult({ score: -1, durationMs: 0 })).toBeNull();
    expect(sanitizeResult({ score: NaN, durationMs: 0 })).toBeNull();
    expect(sanitizeResult({ score: 1, durationMs: Infinity })).toBeNull();
    expect(sanitizeResult({ score: 10_000_001, durationMs: 0 })).toBeNull();
  });
});

describe('isNewRecord', () => {
  it('prvi rezultat veći od nule je rekord', () => {
    expect(isNewRecord(10, null)).toBe(true);
    expect(isNewRecord(0, null)).toBe(false);
  });
  it('mora biti strogo veći od starog', () => {
    expect(isNewRecord(10, 10)).toBe(false);
    expect(isNewRecord(11, 10)).toBe(true);
    expect(isNewRecord(9, 10)).toBe(false);
  });
});

describe('scoreSaveErrorMessage', () => {
  it('prepoznaje rate limit i mrežu', () => {
    expect(scoreSaveErrorMessage({ message: 'rate_limited: previše' })).toMatch(/Previše/);
    expect(scoreSaveErrorMessage({ message: 'TypeError: Failed to fetch' })).toMatch(/veze/);
    expect(scoreSaveErrorMessage({ message: 'timeout' })).toMatch(/veze/);
    expect(scoreSaveErrorMessage({ message: 'TypeError: Load failed' })).toMatch(/veze/); // Safari
    expect(scoreSaveErrorMessage(null)).toBe('Rezultat nije sačuvan.');
  });
});

describe('scoreQueuedMessage', () => {
  it('kaže da će se rezultat poslati kasnije', () => {
    expect(scoreQueuedMessage({ message: 'timeout' })).toBe(
      'Nema veze sa serverom — rezultat će se poslati kad se veza vrati.',
    );
    expect(scoreQueuedMessage({ message: 'rate_limited: previše' })).toMatch(/malo kasnije/);
  });
});
