import { describe, expect, it } from 'vitest';
import { LEVEL_IDS } from '../levels';
import { levelLabel } from './leaderboard';

describe('levelLabel', () => {
  it('prikazuje sljedeći nivo poslije najdaljeg riješenog', () => {
    expect(levelLabel(1)).toBe('Nivo 2');
    expect(levelLabel(37)).toBe('Nivo 38');
    expect(levelLabel(LEVEL_IDS.length - 1)).toBe(`Nivo ${LEVEL_IDS.length}`);
  });
  it('poslije zadnjeg nivoa piše da je sve završeno', () => {
    expect(levelLabel(LEVEL_IDS.length)).toBe('Sve završeno');
    expect(levelLabel(3, 3)).toBe('Sve završeno');
  });
  it('redni broj u bazi odgovara redoslijedu nivoa (kW-NN → (W-1)*20 + NN)', () => {
    LEVEL_IDS.forEach((id, i) => {
      const [w, n] = id.slice(1).split('-').map(Number);
      expect((w - 1) * 20 + n).toBe(i + 1);
    });
  });
});
