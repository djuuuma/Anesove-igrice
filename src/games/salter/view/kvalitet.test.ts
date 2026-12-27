import { afterEach, describe, expect, it, vi } from 'vitest';
import { Mjerac, POCETAK, STEPENICE, izZapisa, odluci, type Mjerenje, type Odluka } from './kvalitet';

const niz = (s: Odluka, ...m: readonly (readonly [number, number])[]) => m.reduce((q, [fps, rasip]) => odluci(q, { fps, rasip } satisfies Mjerenje), s);
const DAN = 86_400_000;

describe('izbor kvaliteta', () => {
  it('stabilnih 30 je ograničenje uređaja, pa kvalitet ostaje', () => {
    expect(niz(POCETAK, [30, 0.04], [30, 0.05], [29, 0.04], [30, 0.03])).toMatchObject({ stepen: 0, granica: 30 });
  });

  it('prvo pada oštrina, a sjenke tek kad to nije dovoljno', () => {
    const s = niz(POCETAK, [40, 0.3], [40, 0.3]);
    expect(s).toMatchObject({ stepen: 1, proba: { iz: 0, fps: 40 } });
    expect(STEPENICE[1]).toMatchObject({ nivo: 2 });
    expect(niz(s, [45, 0.3])).toMatchObject({ stepen: 1, proba: null, granica: null });
    expect(niz(s, [45, 0.3], [45, 0.3], [45, 0.3])).toMatchObject({ stepen: 2 });
  });

  it('vrlo spor telefon silazi dvije stepenice odjednom', () => {
    expect(niz(POCETAK, [24, 0.3], [25, 0.3])).toMatchObject({ stepen: 2, proba: { iz: 0, fps: 25 } });
  });

  it('preskače stepenice koje na tom ekranu ništa ne mijenjaju', () => {
    let s = odluci(POCETAK, { fps: 40, rasip: 0.3 }, 1);
    s = odluci(s, { fps: 40, rasip: 0.3 }, 1);
    expect(STEPENICE[s.stepen]).toEqual(STEPENICE.find((x) => x.nivo === 1));
  });

  it('na dnu nema kuda niže', () => {
    const dno: Odluka = { ...POCETAK, stepen: STEPENICE.length - 1 };
    expect(niz(dno, [15, 0.3], [15, 0.3], [15, 0.3])).toMatchObject({ stepen: STEPENICE.length - 1, proba: null });
  });

  it('spuštanje bez dobitka vrati sliku i više je ne kvari', () => {
    const s = niz(POCETAK, [35, 0.3], [35, 0.3], [36, 0.3]);
    expect(s).toEqual({ stepen: 0, losih: 0, proba: null, granica: 36 });
    expect(niz(s, [34, 0.3], [35, 0.3], [33, 0.3]).stepen).toBe(0);
    // Kad stvarno uspori ispod te granice, opet se proba niže.
    expect(niz(s, [20, 0.3], [20, 0.3]).stepen).toBeGreaterThan(0);
  });

  it('jedno loše mjerenje nije dovoljno', () => {
    expect(niz(POCETAK, [20, 0.4], [58, 0.1], [20, 0.4]).stepen).toBe(0);
  });

  it('zapamćena stepenica važi nekoliko dana, a stari zapis ne važi', () => {
    const z = JSON.stringify({ stepen: 5, granica: null, kad: 10 * DAN });
    expect(izZapisa(z, 11 * DAN).stepen).toBe(5);
    expect(izZapisa(z, 14 * DAN).stepen).toBe(3);
    for (const los of ['0', '1', null, '{', '{"stepen":99,"kad":1}', '{"nivo":1,"granica":null,"kad":1}']) expect(izZapisa(los, 11 * DAN)).toEqual(POCETAK);
  });
});

describe('mjerač i tempo scene', () => {
  afterEach(() => vi.restoreAllMocks());

  /** Pusti kadrove s datim razmacima (ms) i vrati koliko se puta kvalitet promijenio. */
  const pusti = (razmaci: (n: number) => [ms: number, tempo: number], koliko: number) => {
    let sat = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => sat);
    let promjena = 0;
    const m = new Mjerac(() => promjena++);
    for (let n = 0; n < koliko; n++) {
      const [ms, tempo] = razmaci(n);
      m.kadar(tempo);
      sat += ms;
    }
    return { promjena, nivo: m.nivo, ostrina: m.ostrina };
  };
  const najbolje = { promjena: 0, nivo: STEPENICE[0]!.nivo, ostrina: STEPENICE[0]!.ostrina };

  it('mirna scena na 30 kadrova nije spor telefon', () => {
    expect(pusti(() => [33.3, 30], 3000)).toEqual(najbolje);
  });

  it('prelazi između 30 i 60 ne mijenjaju kvalitet', () => {
    // Dva pečata u sekundi: pola sekunde brzo, pola mirno, uz malo neravne kadrove.
    expect(pusti((n) => (n % 45 < 30 ? [n % 7 ? 16.7 : 22, 60] : [33.3, 30]), 6000)).toEqual(najbolje);
  });

  it('kad se traži 60, a telefon stiže 35, kvalitet pada', () => {
    expect(pusti((n) => [n % 2 ? 22 : 35, 60], 600).promjena).toBeGreaterThan(0);
  });
});
