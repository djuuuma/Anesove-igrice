import { describe, expect, it } from 'vitest';
import { isti, izOdgovora, napisi, PRAZAN, procitaj, spoji, ukupno, upisi, uRedove } from './napredak';

describe('napredak', () => {
  it('pamti samo bolji merak, s vezom te izvedbe', () => {
    const a = upisi(PRAZAN, 'pjesma', 700, 'ff');
    expect(upisi(a, 'pjesma', 650, '0f')).toBe(a);
    expect(upisi(a, 'pjesma', 700)).toBe(a);
    expect(upisi(a, 'pjesma', 800, '0f')).toEqual({ pjesma: { merak: 800, vez: '0f' } });
    expect(upisi(a, 'pjesma', 0)).toBe(a);
    expect(upisi(a, 'pjesma', 1001)).toBe(a);
  });
  it('spaja uređaj i nalog, a vez istog meraka ostaje', () => {
    const uredjaj = upisi(upisi(PRAZAN, 'a', 700, 'ff'), 'b', 300, '1'), nalog = izOdgovora([{ pjesma: 'a', merak: 700 }, { pjesma: 'b', merak: 900 }, { pjesma: 'c', merak: 10 }]);
    const s = spoji(uredjaj, nalog);
    expect(s).toEqual({ a: { merak: 700, vez: 'ff' }, b: { merak: 900 }, c: { merak: 10 } });
    expect(isti(s, spoji(nalog, uredjaj))).toBe(true);
    expect(ukupno(s, [{ id: 'a' }, { id: 'b' }, { id: 'nema' }])).toBe(1600);
  });
  it('zapis se vrati isti, a pokvaren se odbaci', () => {
    const n = upisi(PRAZAN, 'niz-miljacku', 940, 'ab');
    expect(procitaj(napisi(n))).toEqual(n);
    for (const t of [null, '', '{', '{"v":2}', '{"v":1,"pjesme":{"X y":{"merak":5}}}', '{"v":1,"pjesme":{"a":{"merak":5000}}}', '{"v":1,"pjesme":{"a":null}}']) expect(procitaj(t)).toEqual(PRAZAN);
    expect(uRedove(n)).toEqual([{ pjesma: 'niz-miljacku', merak: 940 }]);
    expect(izOdgovora('greška')).toEqual(PRAZAN);
  });
});
