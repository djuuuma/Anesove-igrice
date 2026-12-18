import { describe, expect, it } from 'vitest';
import { hasSavedRun } from './savedRun';

describe('hasSavedRun', () => {
  it('igra bez funkcije nema započetu partiju', () => {
    expect(hasSavedRun({}, 'igrac')).toBe(false);
    expect(hasSavedRun({}, null)).toBe(false);
  });

  it('pita igru za tog igrača (null = gost)', () => {
    const seen: (string | null)[] = [];
    const game = {
      hasSavedRun: (id: string | null) => {
        seen.push(id);
        return id === 'igrac';
      },
    };
    expect(hasSavedRun(game, 'igrac')).toBe(true);
    expect(hasSavedRun(game, 'drugi')).toBe(false);
    expect(hasSavedRun(game, null)).toBe(false);
    expect(seen).toEqual(['igrac', 'drugi', null]);
  });

  it('greška ili čudna vrijednost znači da partije nema', () => {
    const throws = {
      hasSavedRun: (): boolean => {
        throw new Error('localStorage');
      },
    };
    expect(hasSavedRun(throws, 'igrac')).toBe(false);
    expect(hasSavedRun({ hasSavedRun: () => 1 as unknown as boolean }, 'igrac')).toBe(false);
  });
});
