import { describe, expect, it } from 'vitest';
import { esc } from './dom';
import { pickByKeyIndex, shuffleOrder } from './rijecPanel';
import { SPIN_FALLBACK_MS, slotStops } from './spin';

describe('slotStops', () => {
  it('raspoređuje zaustavljanja od 35 % do 90 % vrtnje', () => {
    expect(slotStops(0, 10_000, 3)).toEqual([3500, 6250, 9000]);
  });
  it('jedna pločica staje na početku dijela sa zaustavljanjem', () => {
    expect(slotStops(0, 4000, 1)).toEqual([1400]);
  });
  it('nemoguće trajanje vrtnje → pretpostavljeno trajanje', () => {
    const end = 100_000;
    const stops = slotStops(end - 60_000, end, 2);
    expect(SPIN_FALLBACK_MS).toBe(5000);
    expect(stops).toEqual([end - 3250, end - 500]);
  });
});

describe('pickByKeyIndex', () => {
  const letters = ['a', 'nj', 'n', 'a', 'dž'];
  it('prvo slobodno slovo', () => {
    expect(pickByKeyIndex(letters, [], 'a')).toBe(0);
    expect(pickByKeyIndex(letters, [0], 'A')).toBe(3);
  });
  it('jednoslovna pločica ima prednost pred dvoznakom', () => {
    expect(pickByKeyIndex(letters, [], 'n')).toBe(2);
    expect(pickByKeyIndex(letters, [2], 'n')).toBe(1);
  });
  it('dvoznak po prvom slovu, -1 kad nema', () => {
    expect(pickByKeyIndex(letters, [], 'd')).toBe(4);
    expect(pickByKeyIndex(letters, [], 'z')).toBe(-1);
  });
});

describe('shuffleOrder', () => {
  it('zadržava iste indekse i ne mijenja ulaz', () => {
    const order = [0, 1, 2, 3, 4];
    const out = shuffleOrder(order, () => 0);
    expect(order).toEqual([0, 1, 2, 3, 4]);
    expect([...out].sort()).toEqual(order);
    expect(out).toEqual([1, 2, 3, 4, 0]);
  });
});

describe('esc', () => {
  it('escapea HTML znakove', () => {
    expect(esc(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
  });
});
