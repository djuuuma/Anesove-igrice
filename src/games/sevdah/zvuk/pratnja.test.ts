import { describe, expect, it } from 'vitest';
import { razvij, type Pjesma } from '../logic/pjesma';
import { PJESME } from '../pjesme';
import { samoglasnik } from './izvodjac';
import { pratnja, uTaktu, uvodDoba, zice } from './pratnja';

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
    const p: Pjesma = { id: 'x', ime: '', zanr: 'svijet', vrsta: '', prica: '', izvor: '', bpm: 60, takt: 3, predtakt: 1, stihovi: [[['a', 1, 'A4'], ['b', 3, 'B4'], ['c', 3, 'A4']]], akordi: 'Am:7' };
    const basovi = pratnja(razvij(p)).filter((x) => x.p === -24 && x.t < 7).map((x) => x.t);
    expect(basovi).toEqual([-5, -2, 1, 4]);
  });
  it('prati promjenu takta', () => {
    const p = { takt: 3, predtakt: 1, taktovi: [3, 2] };
    expect([-2, -1, 0, 1, 2, 3, 4, 5, 6].map((b) => uTaktu(p, b).join('/'))).toEqual(['3/0', '3/1', '3/2', '3/0', '3/1', '3/2', '2/0', '2/1', '3/0']);
  });
  it('uvod traje bar dvije sekunde, a ne pola strofe', () => {
    for (const p of PJESME) { const iz = razvij(p), s = uvodDoba(iz) * iz.doba; expect(s).toBeGreaterThan(2); expect(s).toBeLessThan(4.5); }
  });
});

it('drži se samoglasnik na kojem slog završava', () => {
  expect(['cvije-', 'đi-', 'l\'mo-', 'Tud\'', 'crn', 'U', 'schö-', 'ly', 'Frè-'].map(samoglasnik)).toEqual(['e', 'i', 'o', 'u', 'r', 'u', 'o', 'i', 'e']);
});
