import { describe, expect, it } from 'vitest';
import {
  danas,
  dnevniSeed,
  doNovogIzazova,
  ispunjenoTekst,
  juce,
  kratkiDatum,
  napredakIzazova,
  parseIzazov,
  pomakniDan,
  satTekst,
  sedmicaIzazova,
  tekstDoNovog,
} from './dnevni';

const H = 3_600_000;
const at = (iso: string) => new Date(iso);

describe('dan po sarajevskom vremenu', () => {
  it('zimi se mijenja u 23:00 UTC', () => {
    expect(danas(at('2026-12-18T22:59:59Z'))).toBe('2026-12-18');
    expect(danas(at('2026-12-18T23:00:00Z'))).toBe('2026-12-19');
  });
  it('ljeti se mijenja u 22:00 UTC', () => {
    expect(danas(at('2026-07-10T21:59:59Z'))).toBe('2026-07-10');
    expect(danas(at('2026-07-10T22:00:00Z'))).toBe('2026-07-11');
  });
  it('na dane promjene sata', () => {
    expect(danas(at('2026-03-28T22:59:59Z'))).toBe('2026-03-28');
    expect(danas(at('2026-03-28T23:00:00Z'))).toBe('2026-03-29');
    expect(danas(at('2026-03-29T21:59:59Z'))).toBe('2026-03-29');
    expect(danas(at('2026-03-29T22:00:00Z'))).toBe('2026-03-30');
    expect(danas(at('2026-10-24T22:00:00Z'))).toBe('2026-10-25');
    expect(danas(at('2026-10-25T22:59:59Z'))).toBe('2026-10-25');
    expect(danas(at('2026-10-25T23:00:00Z'))).toBe('2026-10-26');
  });
});

describe('vrijeme do novog izazova', () => {
  it('običan dan', () => {
    expect(doNovogIzazova(at('2026-12-19T12:00:00Z'))).toBe(11 * H); // 13:00 u Sarajevu
    expect(doNovogIzazova(at('2026-12-19T22:59:00Z'))).toBe(60_000);
  });
  it('dan od 23 sata (proljeće) i od 25 sati (jesen)', () => {
    expect(doNovogIzazova(at('2026-03-28T23:00:00Z'))).toBe(23 * H);
    expect(doNovogIzazova(at('2026-03-29T00:00:00Z'))).toBe(22 * H);
    expect(doNovogIzazova(at('2026-10-24T22:00:00Z'))).toBe(25 * H);
    expect(doNovogIzazova(at('2026-10-25T12:00:00Z'))).toBe(11 * H);
  });
  it('tekst', () => {
    expect(tekstDoNovog(5 * H + 12 * 60_000)).toBe('Novi izazov za 5 h 12 min');
    expect(tekstDoNovog(2 * H)).toBe('Novi izazov za 2 h');
    expect(tekstDoNovog(45 * 60_000)).toBe('Novi izazov za 45 min');
    expect(tekstDoNovog(30_000)).toBe('Novi izazov za manje od minute');
  });
});

describe('seed i datum', () => {
  it('seed je stalan za dan i igru, a različit po igri i danu', () => {
    const s = dnevniSeed('2026-12-19', 'soliter');
    expect(dnevniSeed('2026-12-19', 'soliter')).toBe(s);
    expect(s).toBe(s | 0);
    expect(dnevniSeed('2026-12-19', 'soliter-spider')).not.toBe(s);
    expect(dnevniSeed('2026-12-19', 'slozi')).not.toBe(s);
    expect(dnevniSeed('2026-12-20', 'soliter')).not.toBe(s);
  });
  it('seed se ne mijenja između verzija (v1)', () => {
    // Promjena ovog broja znači drugu podjelu za isti dan: takva izmjena ide uz `v2`.
    expect(dnevniSeed('2026-12-19', 'soliter')).toBe(dnevniSeed('2026-12-19', 'soliter'));
    expect(dnevniSeed('2026-01-01', 'slozi')).toBe(937405435);
  });
  it('dan, pomak i kratki datum', () => {
    expect(juce('2026-01-01')).toBe('2025-12-31');
    expect(pomakniDan('2026-02-28', 1)).toBe('2026-03-01');
    expect(kratkiDatum('2026-12-09')).toBe('9. 12.');
  });
});

describe('cilj dana', () => {
  const red = {
    dan: '2026-12-25', igra: 'slozi', tekst: 'Ostvari 10.000 bodova', mjera: 'bodovi', cilj: 10_000, xp: 10,
    vrijednost: 7400, ispunjen: false, igraci: [{ id: 'u1', ime: 'ana', at: '2026-12-25T17:42:10Z' }],
    sedmica: ['2026-12-21'], od: '2026-12-24',
  };
  it('čita odgovor baze', () => {
    expect(parseIzazov(red)).toEqual(red);
    expect(parseIzazov({ ...red, vrijednost: null, igraci: null })).toMatchObject({ vrijednost: null, igraci: [] });
  });
  it('zapis bez sedmice (starija verzija) i neispravni dani', () => {
    expect(parseIzazov({ ...red, sedmica: undefined, od: undefined })).toMatchObject({ sedmica: [], od: null });
    expect(parseIzazov({ ...red, sedmica: ['2026-12-21', 5, 'x'], od: 'x' })).toMatchObject({ sedmica: ['2026-12-21'], od: null });
  });
  it('odbija neispravno i dan bez cilja', () => {
    expect(parseIzazov(null)).toBeNull();
    expect(parseIzazov('x')).toBeNull();
    expect(parseIzazov({ ...red, dan: '25.12.2026' })).toBeNull();
    expect(parseIzazov({ ...red, mjera: 'nepoznata' })).toBeNull();
    expect(parseIzazov({ ...red, cilj: 0 })).toBeNull();
  });
  it('napredak: bodovi i partije', () => {
    expect(napredakIzazova({ mjera: 'bodovi', cilj: 10_000, vrijednost: 7400, ispunjen: false })).toEqual({
      udio: 0.74, tekst: '7.400 / 10.000',
    });
    expect(napredakIzazova({ mjera: 'bodovi', cilj: 1_000_000, vrijednost: 950, ispunjen: false }).tekst).toBe('950 / 1.000.000');
    expect(napredakIzazova({ mjera: 'partije', cilj: 3, vrijednost: null, ispunjen: false })).toEqual({ udio: 0, tekst: '0 / 3' });
    expect(napredakIzazova({ mjera: 'partije', cilj: 3, vrijednost: 5, ispunjen: true }).udio).toBe(1);
  });
  it('napredak: vrijeme (manje je bolje)', () => {
    const cilj = 240_000;
    expect(napredakIzazova({ mjera: 'vrijeme', cilj, vrijednost: null, ispunjen: false })).toEqual({
      udio: 0, tekst: 'Još nema pobjede danas',
    });
    expect(napredakIzazova({ mjera: 'vrijeme', cilj, vrijednost: 480_000, ispunjen: false })).toEqual({
      udio: 0.5, tekst: 'Najbrže 8:00',
    });
    // Tačno 4:00 nije dovoljno, pa ni traka nije puna.
    expect(napredakIzazova({ mjera: 'vrijeme', cilj, vrijednost: cilj, ispunjen: false }).udio).toBeLessThan(1);
    expect(napredakIzazova({ mjera: 'vrijeme', cilj, vrijednost: 239_999, ispunjen: true })).toEqual({ udio: 1, tekst: 'Najbrže 3:59' });
  });
  it('naslov ispunjenog', () => {
    expect(ispunjenoTekst({ mjera: 'bodovi', vrijednost: 12_480 })).toBe('Ispunjeno: 12.480');
    expect(ispunjenoTekst({ mjera: 'vrijeme', vrijednost: 221_900 })).toBe('Ispunjeno: 3:41');
    expect(ispunjenoTekst({ mjera: 'partije', vrijednost: 3 })).toBe('Ispunjeno!');
    expect(ispunjenoTekst({ mjera: 'bodovi', vrijednost: null })).toBe('Ispunjeno!');
  });
  it('sat po sarajevskom vremenu', () => {
    expect(satTekst('2026-12-25T17:42:10Z')).toBe('18:42');
    expect(satTekst('2026-12-24T23:05:00Z')).toBe('00:05');
    expect(satTekst('?')).toBe('');
  });
});

describe('sedmica za ćilim', () => {
  const stanja = (dan: string, sedmica: string[], od: string | null) => sedmicaIzazova(dan, sedmica, od).map((d) => d.stanje);

  it('ide od ponedjeljka do nedjelje, i preko granice godine', () => {
    expect(sedmicaIzazova('2027-01-01', [], null).map((d) => d.dan)).toEqual([
      '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03',
    ]);
    expect(sedmicaIzazova('2026-12-21', [], null)[0].dan).toBe('2026-12-21');
    expect(sedmicaIzazova('2026-12-27', [], null)[6].dan).toBe('2026-12-27');
  });
  it('ispunjen, propušten, danas i dani koji tek dolaze', () => {
    expect(stanja('2026-12-24', ['2026-12-21', '2026-12-23'], '2026-12-01')).toEqual([
      'ispunjen', 'propusten', 'ispunjen', 'danas', 'prazan', 'prazan', 'prazan',
    ]);
    expect(stanja('2026-12-24', ['2026-12-24'], '2026-12-01')[3]).toBe('ispunjen');
  });
  it('dan prije početka nije propušten; bez početka ništa nije propušteno', () => {
    expect(stanja('2026-12-25', [], '2026-12-24').slice(0, 5)).toEqual(['prazan', 'prazan', 'prazan', 'propusten', 'danas']);
    expect(stanja('2026-12-25', [], null).slice(0, 5)).toEqual(['prazan', 'prazan', 'prazan', 'prazan', 'danas']);
  });
  it('neispravan dan', () => expect(sedmicaIzazova('x', [], null)).toEqual([]));
});
