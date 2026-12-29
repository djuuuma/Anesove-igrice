import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { spoji, upisiRezultat, type Napredak } from './napredak';
import { Uskladjivanje } from './uskladjivanje';

const r = (zvjezdice: 1 | 2 | 3, ms = 1000) => ({ zvjezdice, ms });

/** Uređaj i nalog u memoriji; svaki zahtjev čeka da ga test pusti (`odgovori`) ili obori (`pukni`). */
function postavi(uredjaj: Napredak, naNalogu: Napredak = {}) {
  const t = { uredjaj, naNalogu, poslano: [] as Napredak[], upisa: 0 };
  const cekaju: { odgovori(): void; pukni(): void }[] = [];
  const u = new Uskladjivanje({
    posalji: (n) => {
      t.poslano.push(n);
      return new Promise((ok, greska) => cekaju.push({
        odgovori: () => { t.naNalogu = spoji(t.naNalogu, n); ok(t.naNalogu); },
        pukni: () => greska(new Error('nema mreže')),
      }));
    },
    procitaj: () => t.uredjaj,
    upisi: (n) => { t.uredjaj = n; t.upisa++; },
  });
  const korak = async (sta: 'odgovori' | 'pukni') => {
    cekaju.shift()![sta]();
    await new Promise((ok) => setTimeout(ok));
  };
  return { t, u, korak };
}

beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => { vi.restoreAllMocks(); });

describe('usklađivanje s nalogom', () => {
  it('spoji napredak s uređaja i s naloga', async () => {
    const { t, u, korak } = postavi({ 1: r(3, 9000) }, { 1: r(1, 5000), 2: r(2) });
    void u.pokreni();
    await korak('odgovori');
    expect(t.uredjaj).toEqual({ 1: r(3, 5000), 2: r(2) });
    expect(t.naNalogu).toEqual(t.uredjaj);
    expect([t.poslano.length, t.upisa]).toEqual([1, 1]);
  });

  it('nivo riješen dok zahtjev traje ostaje na uređaju i bude poslan', async () => {
    const { t, u, korak } = postavi({ 1: r(3) }, { 5: r(2) });
    void u.pokreni();
    t.uredjaj = upisiRezultat(t.uredjaj, 2, r(1));
    void u.pokreni();
    t.uredjaj = upisiRezultat(t.uredjaj, 3, r(2));
    void u.pokreni();
    expect(t.poslano).toEqual([{ 1: r(3) }]); // jedan zahtjev u isto vrijeme
    await korak('odgovori');
    expect(t.uredjaj).toEqual({ 1: r(3), 2: r(1), 3: r(2), 5: r(2) });
    expect(t.poslano).toHaveLength(2); // dva poziva usput = jedan novi krug
    await korak('odgovori');
    expect(t.naNalogu).toEqual({ 1: r(3), 2: r(1), 3: r(2), 5: r(2) });
    expect(t.poslano).toHaveLength(2);
  });

  it('greška ne mijenja ništa, a sljedeći poziv šalje opet', async () => {
    const { t, u, korak } = postavi({ 1: r(3) });
    void u.pokreni();
    await korak('pukni');
    expect([t.uredjaj, t.upisa, t.poslano.length]).toEqual([{ 1: r(3) }, 0, 1]); // ne ponavlja se samo od sebe
    void u.pokreni();
    await korak('odgovori');
    expect([t.naNalogu, t.upisa]).toEqual([{ 1: r(3) }, 1]);
  });

  it('nivo riješen tokom zahtjeva koji pukne bude poslan u sljedećem krugu', async () => {
    const { t, u, korak } = postavi({});
    void u.pokreni();
    t.uredjaj = { 1: r(2) };
    void u.pokreni();
    await korak('pukni');
    await korak('odgovori');
    expect(t.naNalogu).toEqual({ 1: r(2) });
  });

  it('poslije gašenja se ništa ne upisuje, ne šalje i ne javlja', async () => {
    for (const kraj of ['odgovori', 'pukni'] as const) {
      const { t, u, korak } = postavi({ 1: r(3) }, { 2: r(1) });
      void u.pokreni();
      void u.pokreni();
      u.ugasi();
      await korak(kraj);
      void u.pokreni();
      expect([t.uredjaj, t.upisa, t.poslano.length]).toEqual([{ 1: r(3) }, 0, 1]);
    }
    expect(console.warn).not.toHaveBeenCalled();
  });
});
