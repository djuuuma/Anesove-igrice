import { describe, expect, it } from 'vitest';
import { razvij } from '../logic/pjesma';
import { PJESME } from '../pjesme';
import { smjena } from './smjena';

const izvedba = (id: string) => razvij(PJESME.find((p) => p.id === id)!);

describe('glas i violina naizmjenično', () => {
  it('stih po stih, a dah usred stiha ništa ne mijenja', () => {
    expect(smjena(izvedba('niz-miljacku'), 'oboje')).toEqual(['glas', 'violina', 'glas', 'violina']);
    expect(smjena(izvedba('kolika-je-jahorina'), 'oboje')).toEqual(['glas', 'glas', 'violina', 'violina', 'glas', 'glas', 'violina', 'violina']);
  });

  it('u svakoj pjesmi se čuju oba, počinje glas, a smjena je uvijek na dahu', () => {
    for (const p of PJESME) {
      const iz = razvij(p), b = smjena(iz, 'oboje');
      expect(b[0], p.id).toBe('glas');
      expect(b, p.id).toContain('violina');
      b.forEach((x, i) => { if (i && x !== b[i - 1]) expect(iz.fraze[i]!.od - iz.fraze[i - 1]!.do, `${p.id}, fraza ${i + 1}`).toBeGreaterThan(0.3); });
    }
  });

  it('ko izabere jedno, dobije samo to', () => {
    const iz = izvedba('dva-cvijeta');
    expect(new Set(smjena(iz, 'glas'))).toEqual(new Set(['glas']));
    expect(new Set(smjena(iz, 'violina'))).toEqual(new Set(['violina']));
  });
});
