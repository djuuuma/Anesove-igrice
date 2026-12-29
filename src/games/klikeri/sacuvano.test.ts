import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PRAZAN, upisiNivo, upisiPobjedu } from './logic/napredak';
import { novaPartija } from './logic/partija';
import { hasSavedRun, sacuvajNapredak, sacuvajPartiju, sacuvajPostavke, ucitajNapredak, ucitajPartiju, ucitajPostavke } from './sacuvano';

const mapa = new Map<string, string>();
beforeEach(() => {
  mapa.clear();
  vi.stubGlobal('localStorage', { getItem: (k: string) => mapa.get(k) ?? null, setItem: (k: string, v: string) => mapa.set(k, v), removeItem: (k: string) => mapa.delete(k) });
});
afterEach(() => vi.unstubAllGlobals());

describe('čuvanje na uređaju', () => {
  it('svaki igrač ima svoje, a gost svoje', () => {
    const p = novaPartija([0], 1, 2);
    sacuvajPartiju('a', { partija: p, tezina: 'tesko', ms: 1234.6 });
    expect(ucitajPartiju('a')).toEqual({ partija: p, tezina: 'tesko', ms: 1235 });
    expect(hasSavedRun('a')).toBe(true);
    expect(hasSavedRun(null)).toBe(false);
    sacuvajPartiju('a', null);
    expect(hasSavedRun('a')).toBe(false);
  });

  it('napredak se spaja sa zapisom iz drugog prozora', () => {
    sacuvajNapredak(null, upisiNivo(PRAZAN, 1, { zvjezdice: 3, udarci: 1 }));
    sacuvajNapredak(null, upisiPobjedu(upisiNivo(PRAZAN, 2, { zvjezdice: 1, udarci: 3 })));
    expect(Object.keys(ucitajNapredak(null).nivoi)).toEqual(['1', '2']);
    expect(ucitajNapredak(null).pobjede).toBe(1);
  });

  it('postavke imaju razumne početne vrijednosti', () => {
    expect(ucitajPostavke(null)).toEqual({ tezina: 'lako', izabran: 0, serija: { pobjeda: 0, bodovi: 0 } });
    sacuvajPostavke(null, { tezina: 'srednje', izabran: 5, serija: { pobjeda: 2, bodovi: 3000 } });
    expect(ucitajPostavke(null)).toEqual({ tezina: 'srednje', izabran: 5, serija: { pobjeda: 2, bodovi: 3000 } });
  });

  it('pokvaren zapis i zabranjen localStorage ne bacaju grešku', () => {
    for (const k of ['partija', 'postavke', 'napredak']) mapa.set(`klikeri.${k}.gost`, '{"v":1,"partija":3,"tezina":"x","serija":7');
    expect(ucitajPartiju(null)).toBeNull();
    expect(ucitajPostavke(null).tezina).toBe('lako');
    vi.stubGlobal('localStorage', { getItem() { throw new Error('ne'); }, setItem() { throw new Error('ne'); }, removeItem() { throw new Error('ne'); } });
    expect(hasSavedRun(null)).toBe(false);
    expect(() => sacuvajNapredak(null, PRAZAN)).not.toThrow();
  });
});
