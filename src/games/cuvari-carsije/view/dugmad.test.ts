import { describe, expect, it } from 'vitest';
import { SPOSOBNOSTI } from '../data/nadogradnje';
import { NAJVISE_DUGMADI, stranicaDugmadi } from './dugmad';

describe('dugmad sposobnosti', () => {
  it('do šest ih se vidi odjednom, bez „+“', () => {
    for (let n = 0; n <= NAJVISE_DUGMADI; n++) expect(stranicaDugmadi(n, 3)).toEqual({ od: 0, do: n, jos: 0 });
  });

  it('kad ih je više, s „+“ ih je opet najviše šest i do svake se dođe', () => {
    for (let n = NAJVISE_DUGMADI + 1; n <= Object.keys(SPOSOBNOSTI).length + 4; n++) {
      const vidjene = new Set<number>();
      for (let d = 0; d < 4; d++) {
        const s = stranicaDugmadi(n, d);
        expect(s.do - s.od + 1).toBeLessThanOrEqual(NAJVISE_DUGMADI);
        expect(s.jos).toBe(n - (s.do - s.od));
        for (let i = s.od; i < s.do; i++) vidjene.add(i);
      }
      expect(vidjene.size).toBe(n);
    }
  });
});
