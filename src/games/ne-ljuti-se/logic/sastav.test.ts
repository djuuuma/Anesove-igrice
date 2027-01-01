import { describe, expect, it } from 'vitest';
import { igraju, ime, jeSam, okrenut, opis, POCETNI, prviTekst, procitajSastav, promijeni, type Sastav } from './sastav';

describe('ko sjedi za stolom', () => {
  it('dodir mijenja računar, prijatelj, prazno', () => {
    const a = promijeni(POCETNI, 0), b = promijeni(a, 0), c = promijeni(b, 0);
    expect([a[0], b[0], c[0]]).toEqual(['prijatelj', 'niko', 'racunar']);
    expect(promijeni(POCETNI, 3)).toBe(POCETNI);
  });
  it('uvijek ostanu bar dva igrača', () => {
    const s: Sastav = ['niko', 'prijatelj', 'niko', 'ja'];
    expect(promijeni(s, 1)[1]).toBe('racunar');
    expect(igraju(s)).toEqual([1, 3]);
  });
  it('sam si „Ti“, a za istim telefonom se svi zovu po bojama', () => {
    expect([ime(POCETNI, 0), ime(POCETNI, 3), prviTekst(POCETNI, 3)]).toEqual(['Amra', 'Ti', 'Pobjeda!']);
    const s: Sastav = ['racunar', 'prijatelj', 'niko', 'ja'];
    expect(jeSam(s)).toBe(false);
    expect([0, 1, 3].map((p) => ime(s, p as 0 | 1 | 3))).toEqual(['Amra', 'Žuta', 'Crvena']);
    expect(prviTekst(s, 3)).toBe('Crvena je prva!');
    expect([opis(s, 1), opis(s, 2), opis(s, 3)]).toEqual(['prijatelj', 'prazno', 'ti']);
  });
  it('kocka se okrene samo prijatelju koji sjedi gore', () => {
    const s: Sastav = ['racunar', 'prijatelj', 'prijatelj', 'ja'];
    expect([0, 1, 2, 3].map((p) => okrenut(s, p as 0))).toEqual([false, true, false, false]);
  });
  it('zapis', () => {
    expect(procitajSastav(JSON.parse(JSON.stringify(POCETNI)))).toEqual(POCETNI);
    for (const z of [null, [], ['niko', 'niko', 'niko', 'ja'], ['racunar', 'x', 'niko', 'ja'], ['racunar', 'racunar', 'racunar', 'racunar']]) expect(procitajSastav(z)).toBeNull();
  });
});
