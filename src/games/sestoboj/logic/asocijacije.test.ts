import setsRaw from '../../../../scripts/data/asocijacije.json?raw';
import { describe, expect, it } from 'vitest';
import { answerStem, matchesAnswer, normalizeAnswer } from './asocijacije';

/** Asocijacija kako je pišemo u scripts/data/asocijacije.json. */
interface Kolona {
  polja: string[];
  rjesenje: string;
  prihvata: string[];
}
interface AsocSet {
  id: string;
  tema: string;
  konacno: string;
  prihvata: string[];
  kolone: Kolona[];
}

/** Najduži tekst polja / rješenja koji još stane u kolonu na telefonu. */
const MAX_POLJE = 17;
const MAX_RJESENJE = 18;

const sets = JSON.parse(setsRaw) as AsocSet[];

describe('provjera odgovora', () => {
  it('normalizuje kukice, velika slova i razmake', () => {
    expect(normalizeAnswer('  Kuća ')).toBe('kuca');
    expect(normalizeAnswer('ĐAK')).toBe('djak');
    expect(normalizeAnswer('Džezva')).toBe('dzezva');
    expect(normalizeAnswer('Šećer')).toBe('secer');
    expect(normalizeAnswer('Djed Mraz')).toBe('djedmraz');
    expect(normalizeAnswer('Wi-Fi!')).toBe('wifi');
  });

  it('prihvata oblike iste riječi', () => {
    const kuca = ['Kuća', 'kuće', 'kućni', 'kućica'];
    for (const g of ['kuca', 'KUĆA', 'kuce', 'kucni', 'Kućica']) expect(matchesAnswer(g, kuca)).toBe(true);
    for (const g of ['kuc', 'krava', '', 'kucanje']) expect(matchesAnswer(g, kuca)).toBe(false);

    const kralj = ['Kralj'];
    for (const g of ['kralja', 'kralju', 'kraljevi']) expect(matchesAnswer(g, kralj)).toBe(true);
    expect(matchesAnswer('kral', kralj)).toBe(false);

    const sarajevo = ['Sarajevo'];
    for (const g of ['sarajeva', 'sarajevu', 'sarajevski']) expect(matchesAnswer(g, sarajevo)).toBe(true);
    expect(matchesAnswer('sarajevskog', sarajevo)).toBe(false);
  });

  it('kratke riječi samo tačno ili iz liste', () => {
    expect(answerStem('more')).toBeNull();
    expect(matchesAnswer('mora', ['More', 'mora'])).toBe(true);
    expect(matchesAnswer('morem', ['More', 'mora'])).toBe(false);
  });
});

describe('sadržaj asocijacija (scripts/data/asocijacije.json)', () => {
  it('ima barem 40 asocijacija s jedinstvenim id-jem', () => {
    expect(sets.length).toBeGreaterThanOrEqual(40);
    const ids = sets.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]{1,40}$/);
    const konacna = sets.map((s) => normalizeAnswer(s.konacno));
    expect(new Set(konacna).size, 'dva puta isto konačno rješenje').toBe(konacna.length);
  });

  it.each(sets.map((s) => [s.id, s] as const))('%s je ispravna asocijacija', (_id, s) => {
    expect(s.tema.trim()).not.toBe('');
    expect(s.kolone).toHaveLength(4);
    const tekst = (t: string, max: number) => {
      expect(t).toBe(t.trim());
      expect(t.length).toBeGreaterThan(0);
      expect(t.length, `predugo: ${t}`).toBeLessThanOrEqual(max);
    };
    tekst(s.konacno, MAX_RJESENJE);

    const konacno = [s.konacno, ...s.prihvata];
    const polja: string[] = [];
    for (const k of s.kolone) {
      expect(k.polja).toHaveLength(4);
      tekst(k.rjesenje, MAX_RJESENJE);
      for (const p of k.polja) tekst(p, MAX_POLJE);
      polja.push(...k.polja);

      const kolona = [k.rjesenje, ...k.prihvata];
      // Polje ne smije odati rješenje svoje kolone ni konačno rješenje.
      for (const p of k.polja) {
        expect(matchesAnswer(p, kolona), `polje „${p}“ je rješenje kolone`).toBe(false);
        expect(matchesAnswer(p, konacno), `polje „${p}“ je konačno rješenje`).toBe(false);
        for (const r of [k.rjesenje, s.konacno]) {
          const n = normalizeAnswer(r);
          const osnova = answerStem(n) ?? n;
          if (osnova.length >= 4) {
            expect(normalizeAnswer(p).includes(osnova), `polje „${p}“ sadrži „${r}“`).toBe(false);
          }
        }
      }
      // Rješenje kolone nije isto što i konačno rješenje.
      expect(matchesAnswer(k.rjesenje, konacno), `kolona ${k.rjesenje} = konačno`).toBe(false);
      expect(matchesAnswer(s.konacno, kolona), `konačno = kolona ${k.rjesenje}`).toBe(false);
    }
    // Rješenja kolona se ne preklapaju (jedan odgovor ne smije otvoriti dvije kolone).
    for (const a of s.kolone) {
      for (const b of s.kolone) {
        if (a === b) continue;
        expect(matchesAnswer(a.rjesenje, [b.rjesenje, ...b.prihvata]), `${a.rjesenje} ~ ${b.rjesenje}`).toBe(false);
      }
    }
    // Svih 16 polja različito.
    expect(new Set(polja.map(normalizeAnswer)).size, 'dupli pojam u asocijaciji').toBe(16);
  });
});
