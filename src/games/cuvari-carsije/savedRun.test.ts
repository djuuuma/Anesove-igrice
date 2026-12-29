import { afterEach, describe, expect, it, vi } from 'vitest';
import { novaIgra, sacuvaj } from './logic/igra';
import { ucitajSveMape } from './maps';
import { hasSavedRun, imaPartiju, kljucPartije, procitajPartiju } from './savedRun';

const [prva, druga] = await ucitajSveMape();
const zapis = (mapa = prva, p: { povratak?: boolean; poraz?: boolean } = {}) =>
  JSON.stringify({ snimak: sacuvaj(novaIgra(mapa, 'srednje')), povratak: false, poraz: false, ...p });
const skladiste = (zapisi: Record<string, string>) => [Object.keys(zapisi), (k: string) => zapisi[k] ?? null] as const;

afterEach(() => { vi.unstubAllGlobals(); });

describe('„Nastavi“ (hasSavedRun)', () => {
  it('sačuvana partija na bilo kojoj mapi; gost ima svoj ključ', () => {
    expect(kljucPartije(null, prva.id)).toBe(`cuvari-carsije.partija.${prva.id}.gost`);
    expect(imaPartiju(...skladiste({}), 'ana')).toBe(false);
    expect(imaPartiju(...skladiste({ [kljucPartije('ana', druga.id)]: zapis(druga) }), 'ana')).toBe(true);
    expect(imaPartiju(...skladiste({ [kljucPartije('ana', prva.id)]: zapis(prva) }), 'bobo')).toBe(false);
    expect(imaPartiju(...skladiste({ [kljucPartije('ana', prva.id)]: zapis(prva) }), null)).toBe(false);
    expect(imaPartiju(...skladiste({ [kljucPartije(null, prva.id)]: zapis(prva) }), null)).toBe(true);
  });

  it('i partija izgubljena u talasu se nastavlja (jednom), pa se računa', () => {
    expect(imaPartiju(...skladiste({ [kljucPartije('ana', prva.id)]: zapis(prva, { poraz: true }) }), 'ana')).toBe(true);
  });

  it('pokvaren zapis, zapis druge mape pod ovim ključem i drugi zapisi igre se ne računaju', () => {
    expect(imaPartiju(...skladiste({ [kljucPartije('ana', prva.id)]: '{' }), 'ana')).toBe(false);
    expect(imaPartiju(...skladiste({ [kljucPartije('ana', prva.id)]: zapis(druga) }), 'ana')).toBe(false);
    expect(imaPartiju(...skladiste({ 'cuvari-carsije.napredak.ana': '{}', 'cuvari-carsije.grafika': 'niska' }), 'ana')).toBe(false);
    const los = JSON.parse(zapis(prva));
    los.snimak.tornjevi = [{ vrsta: 'tenk' }];
    expect(procitajPartiju(JSON.stringify(los), prva.id)).toBeNull();
    expect(procitajPartiju(zapis(prva), prva.id)?.snimak.mapa).toBe(prva.id);
  });

  it('nikad ne baca grešku, ni bez localStoragea ni kad on baca', () => {
    expect(hasSavedRun('ana')).toBe(false); // Node nema localStorage
    vi.stubGlobal('localStorage', { get length(): number { throw new Error('blokirano'); } });
    expect(hasSavedRun('ana')).toBe(false);
    const zapisi: Record<string, string> = { 'cuvari-carsije.napredak.ana': '{}', [kljucPartije('ana', prva.id)]: zapis(prva) };
    const kljucevi = Object.keys(zapisi);
    vi.stubGlobal('localStorage', { length: kljucevi.length, key: (i: number) => kljucevi[i] ?? null, getItem: (k: string) => zapisi[k] ?? null });
    expect(hasSavedRun('ana')).toBe(true);
    expect(hasSavedRun(null)).toBe(false);
  });
});
