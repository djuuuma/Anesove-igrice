import { describe, expect, it } from 'vitest';
import { nacrtaj, PETLJE_IMENA, UZORCI_IMENA } from './sinteza';

/** Najveći skok između dva susjedna uzorka u 20 ms prije i poslije šava. */
function skokOkoSava(b: Float32Array): number {
  let m = 0;
  for (let i = 1; i < 960; i++) m = Math.max(m, Math.abs(b[i]! - b[i - 1]!), Math.abs(b[b.length - i]! - b[b.length - i - 1]!));
  return m;
}

describe('zvuk', () => {
  it('nijedan zvuk nema NaN, ne prelazi 1 i ne puca na krajevima', () => {
    const pecati = [0, 1, 2, 3, 4].flatMap((v) => ['sto', 'hrpa', 'kalendar'].map((p) => `pecat:${v}:${p}:0`));
    const lose = [...PETLJE_IMENA.map((i) => `petlja:${i}`), ...UZORCI_IMENA.map((i) => `uzorak:${i}:0`), ...pecati].flatMap((kljuc) => {
      const b = nacrtaj(kljuc, 48000);
      let vrh = 0;
      for (const v of b) vrh = Number.isFinite(v) ? Math.max(vrh, Math.abs(v)) : NaN;
      // Petlja se nastavlja na svoj početak: šav ne smije biti veći skok od onih koje zvuk oko njega ionako ima.
      // Ostali zvuci počnu i završe u tišini.
      const skok = kljuc.startsWith('petlja') ? Math.abs(b[0]! - b[b.length - 1]!) - Math.max(0.02, 1.3 * skokOkoSava(b)) : Math.max(Math.abs(b[0]!), Math.abs(b[b.length - 1]!)) - 0.01;
      return vrh > 0.05 && vrh <= 1 && skok <= 0 ? [] : [`${kljuc}: vrh ${vrh}, skok ${skok}`];
    });
    expect(lose).toEqual([]);
  });
});
