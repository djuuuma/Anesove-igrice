import { describe, expect, it } from 'vitest';
import {
  bolje, izRedova, napisiNapredak, otvoren, procitajNapredak, prviNerijesen, spoji, ukupnoZvjezdica, upisiRezultat, uRedove, zvjezdicaTekst,
  type Napredak,
} from './napredak';

const r = (zvjezdice: 1 | 2 | 3, ms = 1000) => ({ zvjezdice, ms });

describe('napredak', () => {
  it('čuva više zvjezdica i kraće vrijeme, svako posebno', () => {
    expect(bolje(r(3, 9000), r(1, 5000))).toEqual(r(3, 5000));
    expect(upisiRezultat({}, 4, r(2))).toEqual({ 4: r(2) });
  });

  it('otvorena su prva tri neriješena nivoa i svi riješeni', () => {
    const n: Napredak = { 1: r(3), 3: r(1) };
    expect([1, 2, 3, 4, 5, 6].map((k) => otvoren(n, k))).toEqual([true, true, true, true, true, false]);
    expect(prviNerijesen(n)).toBe(2);
  });

  it('zbir zvjezdica i kraj igre', () => {
    const sve = Object.fromEntries(Array.from({ length: 20 }, (_, k) => [k + 1, r(3)])) as Napredak;
    expect([ukupnoZvjezdica(sve), ukupnoZvjezdica(sve, 6, 10), prviNerijesen(sve)]).toEqual([60, 15, null]);
  });

  it('zapis se vrati isti, a loši redovi se preskaču', () => {
    const n: Napredak = { 1: r(3), 20: r(1, 5) };
    expect(procitajNapredak(napisiNapredak(n))).toEqual(n);
    expect(procitajNapredak('{"v":1,"nivoi":{"1":{"zvjezdice":4,"ms":5},"2":{"zvjezdice":2,"ms":0},"3":null,"21":{"zvjezdice":3,"ms":9}}}')).toEqual({});
    for (const los of [null, '', '{', '[]', '{"v":2}', '{"v":1}']) expect(procitajNapredak(los)).toEqual({});
  });

  it('broj zvjezdica s pravim oblikom riječi', () => {
    expect([1, 3, 5, 12, 21, 34, 60].map(zvjezdicaTekst)).toEqual([
      '1 zvjezdica', '3 zvjezdice', '5 zvjezdica', '12 zvjezdica', '21 zvjezdica', '34 zvjezdice', '60 zvjezdica',
    ]);
  });
});

describe('napredak na nalogu', () => {
  const a: Napredak = { 1: r(3, 9000), 2: r(1, 4000) }, b: Napredak = { 1: r(2, 5000), 7: r(2, 7000) };

  it('spajanje uzima bolje od oba, bez obzira na redoslijed i ponavljanje', () => {
    const oba: Napredak = { 1: r(3, 5000), 2: r(1, 4000), 7: r(2, 7000) };
    expect(spoji(a, b)).toEqual(oba);
    expect(spoji(b, a)).toEqual(oba);
    expect(spoji(oba, b)).toEqual(oba);
    expect(a).toEqual({ 1: r(3, 9000), 2: r(1, 4000) }); // ulaz se ne mijenja
  });

  it('šalju se samo ispravni redovi', () => {
    expect(uRedove(a)).toEqual([{ nivo: 1, zvjezdice: 3, ms: 9000 }, { nivo: 2, zvjezdice: 1, ms: 4000 }]);
    expect(uRedove({})).toEqual([]);
    expect(uRedove({ 1: r(2, 1.5), 2: r(2, 86_400_001), 3: r(3, 0), 21: r(3), 4: r(1, 86_400_000) })).toEqual([{ nivo: 4, zvjezdice: 1, ms: 86_400_000 }]);
  });

  it('iz odgovora baze se loši redovi preskaču', () => {
    expect(izRedova(uRedove(b))).toEqual(b);
    const losi = [
      null, 5, {}, { nivo: 0, ...r(3) }, { nivo: 21, ...r(3) }, { nivo: '3', ...r(3) }, { nivo: 1.5, ...r(3) },
      { nivo: 3, zvjezdice: 4, ms: 5 }, { nivo: 3, zvjezdice: 2, ms: -1 }, { nivo: 3, zvjezdice: 2, ms: null }, { nivo: 3, zvjezdice: 2, ms: 86_400_001 },
    ];
    expect(izRedova([...losi, { nivo: 6, ...r(2, 800) }])).toEqual({ 6: r(2, 800) });
    for (const x of [null, undefined, 'x', {}]) expect(izRedova(x)).toEqual({});
  });
});
