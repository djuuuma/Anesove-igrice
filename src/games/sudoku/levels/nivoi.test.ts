import { describe, expect, it } from 'vitest';
import { nadjiRjesenja, rijesi, type Tehnika } from '../logic/rjesavac';
import { nadjiSavjet } from '../logic/savjet';
import { BROJ_NIVOA } from '../logic/napredak';
import { NIVOI } from './nivoi';

const rjesenja = NIVOI.map((n) => rijesi(n.zadato));
const TEZINA: Record<Tehnika, number> = { kutija: 0, red: 1, jedini: 1, blok: 2, par: 2, skriveniPar: 2, trojka: 2, xkrilo: 3, ykrilo: 3, sabljarka: 3 };

describe('nivoi', () => {
  it('ima ih 20 i svi su različiti', () => {
    expect(NIVOI).toHaveLength(BROJ_NIVOA);
    expect(new Set(NIVOI.map((n) => n.rjesenje.join(''))).size).toBe(BROJ_NIVOA);
  });

  it.each(NIVOI.map((n) => [n.broj, n] as const))('nivo %i ima tačno jedno rješenje i rješava se logikom', (_, n) => {
    expect(nadjiRjesenja(n.zadato)).toEqual([[...n.rjesenje]]);
    expect(rjesenja[n.broj - 1]?.polja).toEqual([...n.rjesenje]);
  });

  it('težina raste sa svakim nivoom, a svakih pet nivoa traži teže tehnike', () => {
    const ocjene = rjesenja.map((r) => r!.ocjena);
    expect(ocjene).toEqual([...ocjene].sort((a, b) => a - b));
    expect(new Set(ocjene).size).toBe(BROJ_NIVOA);
    rjesenja.forEach((r, k) => {
      const najteza = Math.max(...Object.keys(r!.tehnike).map((t) => TEZINA[t as Tehnika]));
      expect(najteza, `nivo ${k + 1}`).toBe(Math.floor(k / 5));
    });
  });

  it.each(NIVOI.map((n) => [n.broj, n] as const))('nivo %i se može riješiti samo savjetima', (_, n) => {
    const polja = [...n.zadato];
    while (polja.includes(0)) {
      const s = nadjiSavjet(polja, n.rjesenje, polja.lastIndexOf(0))!;
      expect(polja[s.polje]).toBe(0);
      expect(s.broj).toBe(n.rjesenje[s.polje]);
      expect(s.tekst).toMatch(/^[A-ZČĆŠŽĐ].*\.$/);
      expect(s.tekst).not.toMatch(/undefined|NaN/);
      expect(s.obrazac).toBe(/označen/.test(s.tekst));
      polja[s.polje] = s.broj;
    }
    expect(polja).toEqual([...n.rjesenje]);
  });
});
