import { describe, expect, it } from 'vitest';
import { POPIS } from '../maps';
import {
  bodovi, brojMedalja, dostupniTornjevi, izRedova, mapaOtkljucana, noviNapredak, procitajNapredak,
  spojiNapredak, tornjeviPrviPut, trebaZaMapu, uRedove, upisiPobjedu, upisiTalas,
} from './napredak';
import { medaljaRijec, opisBodova } from './bodovi';

describe('napredak (plan §8–9)', () => {
  it('na početku: prva mapa i tri tornja', () => {
    const n = noviNapredak();
    expect(POPIS.map((m) => mapaOtkljucana(n, m.id))).toEqual([true, false, false]);
    expect(dostupniTornjevi(n)).toEqual(['cevabdzija', 'nana', 'golubar']);
    expect(trebaZaMapu('ferhadija')).toBe('bascarsija');
    expect(trebaZaMapu('bascarsija')).toBeNull();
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
