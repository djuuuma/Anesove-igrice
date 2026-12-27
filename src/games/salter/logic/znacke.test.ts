import { describe, expect, it } from 'vitest';
import { MJESTA, type PecatiMandata } from '../ugovor';
import { ZNACKE } from '../znacke';
import { praznaKarijera } from './stanje';
import { mjereZnacki } from './znacke';

const sve = (): PecatiMandata => Object.fromEntries(MJESTA.map((m) => [m, ['zeleni', 'plavi', 'crveni']]));

describe('vrijednosti znački', () => {
  it('prazna karijera ne javlja ništa', () => {
    expect(mjereZnacki(praznaKarijera())).toEqual({});
  });

  it('srednja: isto mjesto u dva mandata se broji jednom, a pečati oba puta', () => {
    const k = {
      ...praznaKarijera(),
      prosli: [{ vares: ['zeleni', 'crveni'], visoko: ['zeleni'], neum: ['zeleni'] }] as PecatiMandata[],
      pecati: { vares: ['zeleni'], trebinje: ['zeleni', 'plavi'] } as PecatiMandata,
      stranke: { milan: 309 },
    };
    // Saglasnost iz prvog mandata važi i kad je polje u drugom opet false; Milanu fali jedan dolazak.
    expect(mjereZnacki(k)).toEqual({ 'salter.mjesta': 4, 'salter.pecati': 7, 'salter.konsenzus': 1 });
    expect(mjereZnacki({ ...praznaKarijera(), saglasnost: true })).toEqual({ 'salter.konsenzus': 1 });
  });

  it('završena: sve značke igre i tajna, na najvećoj vrijednosti', () => {
    const m = mjereZnacki({ ...praznaKarijera(), prosli: [sve()], pecati: sve(), saglasnost: true, kraj: true, stranke: { milan: 310 } });
    expect(m).toEqual({ 'salter.mjesta': 6, 'salter.pecati': 36, 'salter.konsenzus': 1, 'salter.penzija': 1, 'salter.garaza': 1 });
    expect(Object.keys(m)).toEqual([...ZNACKE.map((z) => z.id), 'salter.garaza']);
  });
});
