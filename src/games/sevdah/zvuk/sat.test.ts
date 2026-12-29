import { expect, it } from 'vitest';
import { Sat } from './sat';

it('sat zvuka koji skače daje ravnomjerno vrijeme', () => {
  let p = 100;
  const sat = new Sat(() => Math.floor(p / 0.02) * 0.02 - 40, () => p);
  sat.postavi(61);
  sat.vrijeme();
  let proslo = sat.vrijeme(), najvece = 0;
  for (let i = 0; i < 600; i++) {
    p += 1 / 60;
    const t = sat.vrijeme();
    if (i > 60) najvece = Math.max(najvece, Math.abs(t - proslo - 1 / 60));
    proslo = t;
  }
  expect(najvece).toBeLessThan(0.001);
  expect(Math.abs(proslo - (p - 40 - 61))).toBeLessThan(0.021);
});

it('poslije prekida se odmah poravna, a bez zvuka teče po pregledniku', () => {
  let p = 0, stoji = 0;
  const sat = new Sat(() => p - stoji, () => p);
  sat.postavi(0);
  p = 5; sat.vrijeme();
  p = 9; stoji = 4;
  expect(sat.vrijeme()).toBeCloseTo(5, 6);
  const bez = new Sat(() => null, () => p);
  bez.postavi(8);
  expect(bez.vrijeme()).toBeCloseTo(1, 6);
});
