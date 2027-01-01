import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POCETNI, type Sastav } from './logic/sastav';
import { novaPartija } from './logic/stanje';
import { hasSavedRun, sacuvajPartiju, sacuvajPostavke, ucitajPartiju, ucitajPostavke } from './sacuvano';

const mapa = new Map<string, string>();
beforeEach(() => {
  mapa.clear();
  vi.stubGlobal('localStorage', { getItem: (k: string) => mapa.get(k) ?? null, setItem: (k: string, v: string) => mapa.set(k, v), removeItem: (k: string) => mapa.delete(k) });
});
afterEach(() => vi.unstubAllGlobals());

const sastav: Sastav = ['niko', 'prijatelj', 'racunar', 'ja'];
const stanje = () => novaPartija({ tabla: 'klasicna', igraju: [1, 2, 3], cilj: 4, kutija: 6, seed: 9 });

describe('čuvanje na uređaju', () => {
  it('svaki igrač ima svoju partiju, a gost svoju', () => {
    sacuvajPartiju('a', { stanje: stanje(), sastav });
    expect(ucitajPartiju('a')).toEqual({ stanje: stanje(), sastav });
    expect([hasSavedRun('a'), hasSavedRun(null)]).toEqual([true, false]);
    sacuvajPartiju('a', null);
    expect(hasSavedRun('a')).toBe(false);
  });
  it('sastav koji ne odgovara figurama se odbija', () => {
    sacuvajPartiju(null, { stanje: stanje(), sastav: POCETNI });
    expect(ucitajPartiju(null)).toBeNull();
  });
  it('postavke imaju razumne početne vrijednosti', () => {
    expect(ucitajPostavke(null)).toEqual({ tabla: 'klasicna', cilj: 2, kutija: 3, sastav: POCETNI, pobjede: 0 });
    sacuvajPostavke(null, { tabla: 'klasicna', cilj: 4, kutija: 0, sastav, pobjede: 3 });
    expect(ucitajPostavke(null)).toEqual({ tabla: 'klasicna', cilj: 4, kutija: 0, sastav, pobjede: 3 });
  });
  it('pokvaren zapis i zabranjen localStorage ne bacaju grešku', () => {
    for (const k of ['partija', 'postavke']) mapa.set(`ne-ljuti-se.${k}.gost`, '{"v":1,"stanje":3,"sastav":[1');
    expect(ucitajPartiju(null)).toBeNull();
    expect(ucitajPostavke(null).cilj).toBe(2);
    const baci = () => { throw new Error('zabranjeno'); };
    vi.stubGlobal('localStorage', { getItem: baci, setItem: baci, removeItem: baci });
    expect(hasSavedRun('a')).toBe(false);
    expect(() => sacuvajPartiju('a', { stanje: stanje(), sastav })).not.toThrow();
  });
});
