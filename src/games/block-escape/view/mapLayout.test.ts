import { describe, expect, it } from 'vitest';
import { bottomOf, GAP, MAP_W, mapHeight, stopPoints, trail } from './mapLayout';

describe('raspored mape', () => {
  const pts = stopPoints(100, 5);

  it('stanice se ne preklapaju i cijele su na mapi (stanica je 54 tačke)', () => {
    let min = Infinity;
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) min = Math.min(min, Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]));
    expect(min).toBeGreaterThanOrEqual(79); // stanica je 54, pa ostaje bar 25 tačaka razmaka
    for (const [x, y] of pts) {
      expect(x - 27).toBeGreaterThanOrEqual(0);
      expect(x + 27).toBeLessThanOrEqual(MAP_W);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(mapHeight(5));
    }
  });

  it('svaki svijet ima svojih 20 stanica i prostor za natpis ispod prve', () => {
    for (let w = 0; w < 5; w++) {
      const first = pts[w * 20], last = pts[w * 20 + 19];
      expect(first[1]).toBe(bottomOf(w, 5) - GAP);
      expect(last[1]).toBeGreaterThan(bottomOf(w + 1, 5));
    }
  });

  it('staza ide od stanice do stanice', () => {
    expect(trail(pts, 0, 0)).toMatch(/^M[\d.]+ [\d.]+$/);
    expect(trail(pts, 3, 5).match(/C/g)).toHaveLength(2);
    expect(trail(pts, 3, 5).endsWith(`${pts[5][0].toFixed(1)} ${pts[5][1].toFixed(1)}`)).toBe(true);
  });
});
