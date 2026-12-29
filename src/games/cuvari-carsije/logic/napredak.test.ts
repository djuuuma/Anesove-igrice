import { describe, expect, it } from 'vitest';
import { POPIS } from '../maps';
import {
  bodovi, brava, brojMedalja, dostupniTornjevi, izRedova, mapaOtkljucana, medaljeCetvrti, noviNapredak, procitajNapredak,
  spojiNapredak, tornjeviPrviPut, uRedove, upisiPobjedu, upisiTalas,
} from './napredak';
import { medaljaRijec, opisBodova } from './bodovi';

describe('napredak (plan §8–9)', () => {
  it('na početku: prva mapa i tri tornja', () => {
    const n = noviNapredak();
    expect(POPIS.map((m) => mapaOtkljucana(n, m.id))).toEqual([true, ...POPIS.slice(1).map(() => false)]);
    expect(dostupniTornjevi(n)).toEqual(['cevabdzija', 'nana', 'golubar']);
    expect(brava(n, 'ferhadija')).toEqual({ mapa: 'bascarsija' });
    expect(brava(n, 'bascarsija')).toBeNull();
    expect(() => brava(n, 'nema')).toThrow();
  });

  it('nova četvrt se otvori cijela kad se u prethodnoj pobijedi na dvije mape', () => {
    // Čaršija i dvije izmišljene četvrti poslije nje
    const popis = [
      ...POPIS.filter((m) => m.cetvrt === 'carsija'), ...['x1', 'x2', 'x3'].map((id) => ({ id, cetvrt: 'druga' })), ...['y1', 'y2', 'y3'].map((id) => ({ id, cetvrt: 'treca' })),
    ];
    const otvorene = (n: Parameters<typeof brava>[0]) => popis.filter((m) => mapaOtkljucana(n, m.id, popis)).map((m) => m.id);
    let n = upisiPobjedu(noviNapredak(), 'bascarsija', 'lako', popis).napredak;
    expect(brava(n, 'x2', popis)).toEqual({ cetvrt: 'carsija', ima: 1, treba: 2 });
    // druga pobjeda otvara i sljedeću mapu Čaršije i cijelu novu četvrt; Obala se smije preskočiti
    const r = upisiPobjedu(n, 'ferhadija', 'lako', popis);
    expect(r.novo.mape).toEqual(['obala', 'x1', 'x2', 'x3']);
    n = upisiPobjedu(r.napredak, 'x3', 'tesko', popis).napredak;
    // dvije medalje na istoj mapi su i dalje jedna pobijeđena mapa
    n = upisiPobjedu(n, 'x3', 'lako', popis).napredak;
    expect(brava(n, 'y1', popis)).toEqual({ cetvrt: 'druga', ima: 1, treba: 2 });
    n = upisiPobjedu(n, 'x1', 'lako', popis).napredak;
    expect(otvorene(n)).toEqual(popis.map((m) => m.id));
    expect(medaljeCetvrti(n, 'druga', popis)).toEqual({ ima: 3, ukupno: 9 });
    expect(medaljeCetvrti(n, 'carsija')).toEqual({ ima: 2, ukupno: 9 });
    // u novu četvrt se može doći bez pobjede na Obali, a tornjeve daju samo Baščaršija i Ferhadija
    expect(tornjeviPrviPut('x2', popis)).toHaveLength(5);
  });

  it('pobjeda na bilo kojoj težini otvara sljedeću mapu i toranj', () => {
    const { napredak: n1, novo } = upisiPobjedu(noviNapredak(), 'bascarsija', 'tesko');
    expect(novo).toEqual({ medalja: true, mape: ['ferhadija'], tornjevi: ['sebilj'] });
    expect(mapaOtkljucana(n1, 'ferhadija')).toBe(true);
    expect(mapaOtkljucana(n1, 'obala')).toBe(false);
    const { napredak: n2, novo: novo2 } = upisiPobjedu(n1, 'ferhadija', 'lako');
    expect(novo2.tornjevi).toEqual(['suvenirnica']);
    expect(dostupniTornjevi(n2)).toEqual(['cevabdzija', 'nana', 'golubar', 'sebilj', 'suvenirnica']);
  });

  it('svaka težina je jedna medalja; ponovljena pobjeda ne daje novu', () => {
    let n = noviNapredak();
    n = upisiPobjedu(n, 'bascarsija', 'srednje').napredak;
    const r = upisiPobjedu(n, 'bascarsija', 'srednje');
    expect(r.novo).toEqual({ medalja: false, mape: [], tornjevi: [] });
    n = upisiPobjedu(r.napredak, 'bascarsija', 'lako').napredak;
    expect(n.medalje.bascarsija).toEqual(['lako', 'srednje']);
    expect(brojMedalja(n)).toBe(2);
  });

  it('upis ne mijenja stari napredak', () => {
    const n = noviNapredak();
    upisiPobjedu(n, 'bascarsija', 'lako');
    upisiTalas(n, 'bascarsija', 12);
    expect(n).toEqual(noviNapredak());
  });

  it('najveći talas i bodovi (medalje × 1000 + najveći talas)', () => {
    let n = upisiTalas(noviNapredak(), 'bascarsija', 12);
    n = upisiTalas(n, 'bascarsija', 7);
    expect(n.najvisiTalas.bascarsija).toBe(12);
    expect(upisiTalas(n, 'bascarsija', 5)).toBe(n);
    n = upisiPobjedu(n, 'bascarsija', 'lako').napredak;
    n = upisiTalas(n, 'ferhadija', 31);
    expect(bodovi(n)).toBe(1031);
    expect(bodovi(noviNapredak())).toBe(0);
  });

  it('tornjevi s kojima se na mapu dođe prvi put', () => {
    expect(tornjeviPrviPut('bascarsija')).toEqual(['cevabdzija', 'nana', 'golubar']);
    expect(tornjeviPrviPut('ferhadija')).toEqual(['cevabdzija', 'nana', 'golubar', 'sebilj']);
    expect(tornjeviPrviPut('obala')).toHaveLength(5);
  });

  it('sačuvani zapis: loše vrijednosti se odbace', () => {
    expect(procitajNapredak(null)).toEqual(noviNapredak());
    expect(procitajNapredak('x')).toEqual(noviNapredak());
    const n = procitajNapredak({
      medalje: { bascarsija: ['tesko', 'nesto', 'lako'], nepostoji: ['lako'], ferhadija: 'lako' },
      najvisiTalas: { bascarsija: 14, obala: -3, ferhadija: 2.5 },
    });
    expect(n).toEqual({ verzija: 1, medalje: { bascarsija: ['lako', 'tesko'] }, najvisiTalas: { bascarsija: 14 } });
  });

  it('spajanje s nalogom: sve medalje iz oba, veći talas', () => {
    const a = { verzija: 1 as const, medalje: { bascarsija: ['lako' as const] }, najvisiTalas: { bascarsija: 30, obala: 4 } };
    const b = { verzija: 1 as const, medalje: { bascarsija: ['tesko' as const], ferhadija: ['srednje' as const] }, najvisiTalas: { bascarsija: 12 } };
    const n = spojiNapredak(a, b);
    expect(n.medalje).toEqual({ bascarsija: ['lako', 'tesko'], ferhadija: ['srednje'] });
    expect(n.najvisiTalas).toEqual({ bascarsija: 30, obala: 4 });
    expect(spojiNapredak(n, noviNapredak())).toEqual(n);
    expect(a.medalje.bascarsija).toEqual(['lako']);
  });

  it('redovi za bazu i nazad', () => {
    const n = { verzija: 1 as const, medalje: { bascarsija: ['lako' as const, 'tesko' as const] }, najvisiTalas: { bascarsija: 31, obala: 5000 } };
    const r = uRedove(n);
    expect(r).toEqual([
      { map_id: 'bascarsija', lako: true, srednje: false, tesko: true, talas: 31 },
      { map_id: 'obala', lako: false, srednje: false, tesko: false, talas: 999 },
    ]);
    expect(uRedove(noviNapredak())).toEqual([]);
    const nazad = izRedova([...r, { map_id: 'mapa-iz-buducnosti', lako: true, srednje: false, tesko: false, talas: 3 }, null, 7]);
    expect(nazad).toEqual({ verzija: 1, medalje: { bascarsija: ['lako', 'tesko'] }, najvisiTalas: { bascarsija: 31, obala: 999 } });
    expect(izRedova('x')).toEqual(noviNapredak());
  });

  it('bodovi i njihov opis', () => {
    expect(bodovi({ verzija: 1, medalje: {}, najvisiTalas: { obala: 5000 } })).toBe(999);
    expect([1, 2, 4, 5, 11, 12, 21, 22].map(medaljaRijec)).toEqual([
      '1 medalja', '2 medalje', '4 medalje', '5 medalja', '11 medalja', '12 medalja', '21 medalja', '22 medalje',
    ]);
    expect(opisBodova(7042)).toBe('7 medalja · talas 42');
    expect(opisBodova(3000)).toBe('3 medalje');
    expect(opisBodova(17)).toBe('0 medalja · talas 17');
  });
});
