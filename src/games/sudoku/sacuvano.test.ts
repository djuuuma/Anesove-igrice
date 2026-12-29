import { afterEach, describe, expect, it, vi } from 'vitest';
import { NIVOI } from './levels/nivoi';
import { novaPartija, upisi } from './logic/partija';
import { hasSavedRun, napisiPartije, procitajPartije, sacuvajNapredak, sacuvajPartije, ucitajNapredak, type Partije } from './sacuvano';

const N = NIVOI[4], P = N.zadato.indexOf(0);
const partija = upisi(N, novaPartija(N), P, N.rjesenje[P]);
const partije: Partije = { zadnji: 5, nivoi: { 5: partija } };

afterEach(() => vi.unstubAllGlobals());

const lazniUredjaj = () => {
  const zapisi = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => zapisi.get(k) ?? null, setItem: (k: string, v: string) => zapisi.set(k, v) });
};

describe('započete partije', () => {
  it('zapis se vrati isti, a samo otvoren nivo se ne pamti', () => {
    expect(procitajPartije(napisiPartije(partije))).toEqual(partije);
    expect(procitajPartije(napisiPartije({ zadnji: 1, nivoi: { 1: novaPartija(NIVOI[0]) } }))).toEqual({ zadnji: null, nivoi: {} });
  });

  it('pokvaren zapis je prazan', () => {
    for (const los of [null, '{', '[]', '{"v":1}', '{"v":2,"zadnji":5}', '{"v":1,"zadnji":5,"nivoi":{"5":{}}}']) {
      expect(procitajPartije(los)).toEqual({ zadnji: null, nivoi: {} });
    }
  });

  it('„Nastavi“ se nudi samo igraču koji ima partiju i nikad ne puca', () => {
    expect(hasSavedRun('ana')).toBe(false); // Node nema localStorage
    lazniUredjaj();
    sacuvajPartije('ana', partije);
    expect([hasSavedRun('ana'), hasSavedRun(null)]).toEqual([true, false]);
  });
});

describe('napredak na uređaju', () => {
  it('drugi prozor iste igre ne obriše ono što je prvi upisao; svaki igrač ima svoj', () => {
    lazniUredjaj();
    sacuvajNapredak('ana', { 1: { zvjezdice: 3, ms: 9000 } });
    sacuvajNapredak('ana', { 1: { zvjezdice: 1, ms: 5000 }, 2: { zvjezdice: 2, ms: 7000 } });
    expect(ucitajNapredak('ana')).toEqual({ 1: { zvjezdice: 3, ms: 5000 }, 2: { zvjezdice: 2, ms: 7000 } });
    expect(ucitajNapredak(null)).toEqual({});
  });
});
