import { describe, expect, it } from 'vitest';
import { bezKoda, ispravan, izAdrese, link, sredi } from './poziv';

describe('poziv u sobu', () => {
  it('link i nazad', () => {
    const u = new URL(link('https://igrice.example', 'AB2Z'));
    expect(u.pathname).toBe('/ne-ljuti-se');
    expect(izAdrese(u.search)).toBe('AB2Z');
    expect(bezKoda(`${u.href}&x=1#y`)).toBe('/ne-ljuti-se?x=1#y');
  });
  it('kod se sredi dok se kuca', () => {
    expect(sredi(' ab-2zq')).toBe('AB2Z');
    expect(['AB2Z', 'AB2', 'AB0Z', 'ABIZ'].map(ispravan)).toEqual([true, false, false, false]);
  });
  it('bez koda u adresi', () => expect([izAdrese(''), izAdrese('?kod=%20'), izAdrese('?x=1')]).toEqual([null, null, null]));
});
