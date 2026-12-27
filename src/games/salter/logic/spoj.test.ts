import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { napraviJezgro } from './jezgro';
import { MALO_MS, odluci, prvaVeza } from './spoj';
import { dodajNeposlano, procitajVezu, procitajZapis, upisiPoslano, upisiVezu, type Veza } from './zapis';

let polica: Record<string, string>;
beforeEach(() => {
  polica = {};
  vi.stubGlobal('localStorage', { getItem: (k: string) => polica[k] ?? null, setItem: (k: string, v: string) => { polica[k] = v; } });
});
afterEach(() => { vi.unstubAllGlobals(); });

const uredjaj = (v: Partial<Veza> = {}): Veza => ({ osnova: 5, neposlanoMs: 0, vazno: 0, kad: 1, ...v });
const nalog = (izdanje: number, n: { verzija?: number; mojUredjaj?: boolean } = {}) => ({ izdanje, verzija: 1, mojUredjaj: false, ...n });

/** Redom kao tabela u docs/plan-salter-nalog.md §2. */
describe('ko pobjeđuje', () => {
  it.each([
    ['nema nigdje', null, null, 'nova'],
    ['samo na nalogu', null, nalog(5), 'uzmi'],
    ['samo na uređaju', uredjaj({ osnova: 0 }), null, 'posalji'],
    ['isto izdanje, i s puno neposlanog', uredjaj({ neposlanoMs: 9 * MALO_MS, vazno: 2 }), nalog(5), 'nastavi'],
    ['zaostaje, a neposlano je malo', uredjaj({ neposlanoMs: MALO_MS }), nalog(6), 'uzmi'],
    ['zaostaje, a neposlano je puno', uredjaj({ neposlanoMs: MALO_MS + 1 }), nalog(6), 'pitaj'],
    ['zaostaje, a neposlano je važno', uredjaj({ vazno: 1 }), nalog(6), 'pitaj'],
    ['noviji je upisao ovaj uređaj (izgubljen odgovor)', uredjaj({ vazno: 1 }), nalog(6, { mojUredjaj: true }), 'nastavi'],
    ['zapis novije igre', uredjaj(), nalog(5, { verzija: 2 }), 'osvjezi'],
    ['zapis novije igre, a uređaj prazan', null, nalog(5, { verzija: 2 }), 'osvjezi'],
  ] as const)('%s', (_, u, n, odluka) => expect(odluci(u, n)).toBe(odluka));

  it('zapis iz 1.0.0: pita se tek kad je odigrano više od 3 minute ili ima štela', () => {
    const j = napraviJezgro({ igrac: null, sada: () => 1 });
    j.izvrsi({ tip: 'pecat' });
    j.korak(MALO_MS);
    j.sacuvaj();
    const zapis = procitajZapis(null)!;
    expect(odluci(prvaVeza(zapis), nalog(1))).toBe('uzmi');
    j.korak(1000);
    j.sacuvaj();
    expect(odluci(prvaVeza(procitajZapis(null)), nalog(1))).toBe('pitaj');
    (zapis.stanje as { karijera: { stele: number } }).karijera.stele = 2;
    expect(odluci(prvaVeza(zapis), nalog(1))).toBe('pitaj');
    expect(prvaVeza(null)).toEqual({ osnova: 0, neposlanoMs: 0, vazno: 0, kad: 0 });
  });
});

describe('neposlano', () => {
  it('odigrano između slanja i odgovora ostaje neposlano; odgovor za stari spis ne važi', () => {
    upisiVezu('ana', uredjaj());
    dodajNeposlano('ana', 60_000, 1);
    const poslano = procitajVezu('ana')!;
    dodajNeposlano('ana', 10_000);
    upisiPoslano('ana', poslano, 6, 77);
    expect(procitajVezu('ana')).toEqual({ osnova: 6, neposlanoMs: 10_000, vazno: 0, kad: 77 });
    upisiPoslano('ana', poslano, 9, 99);
    expect(procitajVezu('ana')!.osnova).toBe(6);
    expect(procitajVezu('meho')).toBe(null);
  });
});
