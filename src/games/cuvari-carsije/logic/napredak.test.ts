import { describe, expect, it } from 'vitest';
import { POPIS } from '../maps';
import {
  bodovi, brava, brojMedalja, brojPecata, dostupniTornjevi, imaPecat, izRedova, mapaOtkljucana, medaljeCetvrti, noviNapredak, pecatiCetvrti, procitajNapredak,
  spojiNapredak, tornjeviPrviPut, uRedove, upisiPecat, upisiPobjedu, upisiTalas, zadaciOtkljucani,
} from './napredak';
import { opisBodova, trofejRijec } from './bodovi';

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
    expect(novo).toEqual({ medalja: true, mape: ['ferhadija'], tornjevi: ['sebilj'], zadaci: true });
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
    expect(r.novo).toEqual({ medalja: false, mape: [], tornjevi: [], zadaci: false });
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
      pecati: { bascarsija: ['fildzan', 'nema-ga', 'nane', 'nane'], nepostoji: ['nane'], obala: 'nocna', ferhadija: ['nane'] },
    });
    expect(n).toEqual({ verzija: 1, medalje: { bascarsija: ['lako', 'tesko'] }, najvisiTalas: { bascarsija: 14 }, pecati: { bascarsija: ['nane', 'fildzan'] } });
    // zapis iz verzije prije zadataka nema pečata
    expect(procitajNapredak({ verzija: 1, medalje: { obala: ['lako'] }, najvisiTalas: {} })).toEqual({ ...noviNapredak(), medalje: { obala: ['lako'] } });
  });

  it('spajanje s nalogom: sve medalje iz oba, veći talas', () => {
    const a = { verzija: 1 as const, medalje: { bascarsija: ['lako' as const] }, najvisiTalas: { bascarsija: 30, obala: 4 }, pecati: { bascarsija: ['roj'] } };
    const b = { verzija: 1 as const, medalje: { bascarsija: ['tesko' as const], ferhadija: ['srednje' as const] }, najvisiTalas: { bascarsija: 12 }, pecati: { bascarsija: ['nane', 'roj'], obala: ['nocna'] } };
    const n = spojiNapredak(a, b);
    expect(n.medalje).toEqual({ bascarsija: ['lako', 'tesko'], ferhadija: ['srednje'] });
    expect(n.najvisiTalas).toEqual({ bascarsija: 30, obala: 4 });
    expect(n.pecati).toEqual({ bascarsija: ['nane', 'roj'], obala: ['nocna'] });
    expect(spojiNapredak(n, noviNapredak())).toEqual(n);
    expect(a.medalje.bascarsija).toEqual(['lako']);
  });

  it('redovi za bazu i nazad', () => {
    const n = { verzija: 1 as const, medalje: { bascarsija: ['lako' as const, 'tesko' as const] }, najvisiTalas: { bascarsija: 31, obala: 5000 }, pecati: { bascarsija: ['nane'] } };
    const r = uRedove(n);
    expect(r).toEqual([
      { map_id: 'bascarsija', lako: true, srednje: false, tesko: true, talas: 31, zadaci: ['nane'] },
      { map_id: 'obala', lako: false, srednje: false, tesko: false, talas: 999, zadaci: [] },
    ]);
    expect(uRedove(noviNapredak())).toEqual([]);
    const nazad = izRedova([...r, { map_id: 'mapa-iz-buducnosti', lako: true, srednje: false, tesko: false, talas: 3 }, null, 7]);
    expect(nazad).toEqual({ verzija: 1, medalje: { bascarsija: ['lako', 'tesko'] }, najvisiTalas: { bascarsija: 31, obala: 999 }, pecati: { bascarsija: ['nane'] } });
    // baza prije migracije ne vraća pečate
    expect(izRedova(r.map(({ zadaci: _, ...red }) => red)).pecati).toEqual({});
    expect(izRedova('x')).toEqual(noviNapredak());
  });

  it('bodovi i njihov opis', () => {
    expect(bodovi({ ...noviNapredak(), najvisiTalas: { obala: 5000 } })).toBe(999);
    expect([0, 1, 2, 5, 11, 21, 22, 111].map(trofejRijec)).toEqual([
      '0 trofeja', '1 trofej', '2 trofeja', '5 trofeja', '11 trofeja', '21 trofej', '22 trofeja', '111 trofeja',
    ]);
    expect(opisBodova(21062)).toBe('21 trofej · talas 62');
    expect(opisBodova(3000)).toBe('3 trofeja');
    expect(opisBodova(17)).toBe('0 trofeja · talas 17');
  });

  it('pečati: zadaci se otvore prvom pobjedom, a svaki pečat vrijedi kao medalja', () => {
    const n0 = noviNapredak();
    expect(zadaciOtkljucani(n0, 'bascarsija')).toBe(false);
    const prva = upisiPobjedu(n0, 'bascarsija', 'lako'), druga = upisiPobjedu(prva.napredak, 'bascarsija', 'tesko');
    expect([prva.novo.zadaci, druga.novo.zadaci]).toEqual([true, false]);
    expect(zadaciOtkljucani(prva.napredak, 'bascarsija')).toBe(true);
    const a = upisiPecat(druga.napredak, 'bascarsija', 'roj'), b = upisiPecat(a.napredak, 'bascarsija', 'nane');
    expect([a.nov, b.nov]).toEqual([true, true]);
    expect(b.napredak.pecati).toEqual({ bascarsija: ['nane', 'roj'] });
    expect(druga.napredak.pecati).toEqual({});
    expect(upisiPecat(b.napredak, 'bascarsija', 'roj')).toEqual({ napredak: b.napredak, nov: false });
    expect([imaPecat(b.napredak, 'bascarsija', 'roj'), imaPecat(b.napredak, 'ferhadija', 'suprotno')]).toEqual([true, false]);
    expect([brojMedalja(b.napredak), brojPecata(b.napredak), bodovi(b.napredak)]).toEqual([2, 2, 4000]);
    expect([pecatiCetvrti(b.napredak, 'carsija'), pecatiCetvrti(b.napredak, 'stari-grad')]).toEqual([{ ima: 2, ukupno: 9 }, { ima: 0, ukupno: 9 }]);
  });
});
