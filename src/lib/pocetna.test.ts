import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseZapis, PRAZAN_ZAPIS, zaboraviPocetnu, zapamcenaPocetna, zapamtiPocetnu } from './pocetna';

const ja = { userId: 'u1', avatar: 'macka', boja: 'plava', okvir: 1, bodovi: 140, najnovija: '2026-12-20T10:00:00Z' };

describe('zapis početne', () => {
  beforeEach(() => {
    const m = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('bez zapisa i s pokvarenim zapisom je prazno', () => {
    expect(zapamcenaPocetna('u1')).toEqual(PRAZAN_ZAPIS);
    for (const raw of [null, '', '{', '5', '[]', 'null']) expect(parseZapis(raw, 'u1')).toEqual(PRAZAN_ZAPIS);
  });

  it('dijelovi se dopisuju, a rang i modovi spajaju', () => {
    zapamtiPocetnu('u1', { ja });
    zapamtiPocetnu('u1', { rekordi: { slozi: 100 }, rang: { sestoboj: '8 pobjeda' }, modovi: { soliter: 'soliter-spider' } });
    zapamtiPocetnu('u1', { rekordi: { slozi: 200 }, rang: { 'block-escape': null } });
    expect(zapamcenaPocetna('u1')).toEqual({
      ja,
      rekordi: { slozi: 200 },
      rang: { sestoboj: '8 pobjeda', 'block-escape': null },
      modovi: { soliter: 'soliter-spider' },
    });
  });

  it('svaki igrač ima svoj zapis, a odjava briše samo njegov', () => {
    zapamtiPocetnu('u1', { rekordi: { slozi: 1 } });
    zapamtiPocetnu('u2', { rekordi: { slozi: 2 } });
    zaboraviPocetnu('u1');
    expect(zapamcenaPocetna('u1')).toEqual(PRAZAN_ZAPIS);
    expect(zapamcenaPocetna('u2').rekordi).toEqual({ slozi: 2 });
  });

  it('neispravna polja se preskoče', () => {
    const z = parseZapis(JSON.stringify({ ja: { bodovi: 'x' }, rekordi: { a: 1, b: 'x', c: null }, rang: { s: 5, t: null }, modovi: { m: 1 } }), 'u1');
    expect(z).toEqual({ ja: null, rekordi: { a: 1 }, rang: { t: null }, modovi: {} });
  });

  it('bez localStorage ne puca', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); }, removeItem: () => { throw new Error('x'); } });
    expect(zapamcenaPocetna('u1')).toEqual(PRAZAN_ZAPIS);
    zapamtiPocetnu('u1', { ja });
    zaboraviPocetnu('u1');
  });
});
