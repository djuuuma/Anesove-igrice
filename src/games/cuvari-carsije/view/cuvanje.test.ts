import { afterEach, describe, expect, it, vi } from 'vitest';
import { citajGrafiku, citajTempo, pisiGrafiku, pisiTempo } from './cuvanje';

/** Mali localStorage za test (Node ga nema). */
function skladiste(pokvareno = false) {
  const m = new Map<string, string>();
  const greska = () => { throw new Error('puna memorija'); };
  return {
    m,
    api: {
      getItem: (k: string) => (pokvareno ? greska() : m.get(k) ?? null),
      setItem: (k: string, v: string) => (pokvareno ? greska() : void m.set(k, v)),
      removeItem: (k: string) => (pokvareno ? greska() : void m.delete(k)),
    },
  };
}

afterEach(() => { vi.unstubAllGlobals(); });

describe('kvalitet grafike', () => {
  it('bez izbora je null (igra sama bira), a čudna vrijednost se ne prihvata', () => {
    const s = skladiste();
    vi.stubGlobal('localStorage', s.api);
    expect(citajGrafiku()).toBeNull();
    s.m.set('cuvari-carsije.grafika', 'ultra');
    expect(citajGrafiku()).toBeNull();
  });

  it('izbor se pamti jednom za cijeli uređaj, ne po igraču', () => {
    const s = skladiste();
    vi.stubGlobal('localStorage', s.api);
    pisiGrafiku('niska');
    expect([...s.m]).toEqual([['cuvari-carsije.grafika', 'niska']]);
    expect(citajGrafiku()).toBe('niska');
    pisiGrafiku('visoka');
    expect(citajGrafiku()).toBe('visoka');
  });

  it('kad zapis ne uspije, izbor vrijedi dok je igra otvorena', () => {
    vi.stubGlobal('localStorage', skladiste(true).api);
    expect(citajGrafiku()).toBeNull();
    pisiGrafiku('niska');
    expect(citajGrafiku()).toBe('niska');
  });
});

describe('tempo', () => {
  it('pamti se na uređaju; oštećen zapis je obično ×1', () => {
    const s = skladiste();
    vi.stubGlobal('localStorage', s.api);
    expect(citajTempo()).toEqual({ brzina: 1, sam: false });
    pisiTempo({ brzina: 3, sam: true });
    expect(citajTempo()).toEqual({ brzina: 3, sam: true });
    s.m.set('cuvari-carsije.tempo', '{');
    expect(citajTempo()).toEqual({ brzina: 1, sam: false });
  });
});
