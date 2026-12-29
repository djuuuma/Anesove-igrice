import { describe, expect, it } from 'vitest';
import { razvij, type Pjesma } from '../logic/pjesma';
import { PJESME } from '../pjesme';
import { pratnja, uvodDoba, zice } from './pratnja';

describe('pratnja', () => {
  it('gradi akorde u dubini saza', () => {
    expect(zice({ ton: 0, mol: true, septima: false })).toEqual([-24, -12, -5, 0, 3]);
    expect(zice({ ton: 7, mol: false, septima: false })).toEqual([-29, -17, -10, -5, -1]);
    expect(zice({ ton: 7, mol: false, septima: true })).toEqual([-29, -17, -10, -7, -1]);
    for (let ton = 0; ton < 12; ton++) expect(zice({ ton, mol: false, septima: false })[0]).toBeGreaterThanOrEqual(-29);
  });
  it.each(PJESME.map((p) => [p.ime, p] as const))('%s: trzaji idu redom i pokriju pjesmu', (_, p) => {
    const iz = razvij(p), l = pratnja(iz);
    for (let i = 1; i < l.length; i++) expect(l[i]!.t).toBeGreaterThanOrEqual(l[i - 1]!.t - 1e-9);
    expect(l[0]!.t).toBeCloseTo(-uvodDoba(iz) * iz.doba, 6);
    expect(l[l.length - 1]!.t).toBeGreaterThan(iz.traje);
  });
  it('bas pada na prvu dobu i kad pjesma počinje predtaktom', () => {
    const p: Pjesma = { id: 'x', ime: '', vrsta: '', prica: '', izvor: '', bpm: 60, takt: 3, predtakt: 1, stihovi: [[['a', 1, 'A4'], ['b', 3, 'B4'], ['c', 3, 'A4']]], akordi: 'Am:7' };
    const basovi = pratnja(razvij(p)).filter((x) => x.p === -24 && x.t < 7).map((x) => x.t);
    expect(basovi).toEqual([-5, -2, 1, 4]);
  });
});
