import { describe, expect, it } from 'vitest';
import { talas } from '../data/talasi';
import { OBICAN_TEMPO, procitajTempo, sljedecaBrzina, zastoStaje } from './tempo';

describe('tempo partije', () => {
  it('brzina ide 1 → 2 → 3 → 1', () => {
    expect([1, 2, 3].map((b) => sljedecaBrzina(b as 1 | 2 | 3))).toEqual([2, 3, 1]);
  });

  it('sam pusti talase: stane pred bossom i kad se izgubi fildžan', () => {
    expect(zastoStaje(talas('carsija', 12), 0)).toBeNull();
    expect(zastoStaje(talas('carsija', 12), 1)).toBe('prosao');
    for (const n of [20, 30, 40, 45, 50]) expect(zastoStaje(talas('carsija', n), 0), `talas ${n}`).toBe('boss');
    // u Slobodnoj igri se bossovi ponavljaju: 55. je kao 45., a 60. kao 50.
    expect([54, 55, 56, 60].map((n) => zastoStaje(talas('carsija', n), 0))).toEqual([null, 'boss', null, 'boss']);
  });

  it('sačuvani tempo: loše vrijednosti postaju obične', () => {
    expect(procitajTempo({ brzina: 3, sam: true })).toEqual({ brzina: 3, sam: true });
    for (const x of [null, 'x', 7, {}, { brzina: 9, sam: 'da' }]) expect(procitajTempo(x)).toEqual(OBICAN_TEMPO);
  });
});
