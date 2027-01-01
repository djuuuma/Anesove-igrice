import { describe, expect, it, vi } from 'vitest';
import type { CustomLeaderboard } from '../games/types';
import { oznakaPlocice, pozdrav } from './plocica';
import { scenaIgre } from './scene';
import { uvodIgre } from './uvod';

vi.mock('../lib/scores', () => ({ fetchMyWins: vi.fn() }));

const zapis = { rekordi: null, rang: {}, modovi: {} };

describe('oznaka na pločici', () => {
  const blok = { slug: 'slozi', name: 'Block Blast' };
  const soliter = {
    slug: 'soliter',
    name: 'Soliter',
    modes: [
      { id: 'soliter', name: 'Klasični' },
      { id: 'soliter-spider', name: 'Spider' },
    ],
  };
  const board: CustomLeaderboard = { note: '', load: async () => [], loadMine: async () => null, format: String };

  it('rekord, bez rekorda i dok se učitava', () => {
    expect(oznakaPlocice(blok, zapis)).toEqual({ vrsta: 'nepoznato' });
    expect(oznakaPlocice(blok, { ...zapis, rekordi: {} })).toEqual({ vrsta: 'nije-igrao' });
    expect(oznakaPlocice(blok, { ...zapis, rekordi: { slozi: 120 } })).toEqual({ vrsta: 'rekord', id: 'slozi', mod: null, bodovi: 120 });
  });

  it('modovi: zadnji igrani, inače onaj s najviše bodova', () => {
    const rekordi = { soliter: 1200, 'soliter-spider': 12_400 };
    expect(oznakaPlocice(soliter, { ...zapis, rekordi })).toMatchObject({ mod: 'Spider', bodovi: 12_400 });
    expect(oznakaPlocice(soliter, { ...zapis, rekordi, modovi: { soliter: 'soliter' } })).toMatchObject({ mod: 'Klasični', bodovi: 1200 });
    // Zadnji mod bez rekorda, ili mod koji više ne postoji.
    expect(oznakaPlocice(soliter, { ...zapis, rekordi: { soliter: 5 }, modovi: { soliter: 'soliter-spider' } })).toMatchObject({ mod: 'Klasični' });
    expect(oznakaPlocice(soliter, { ...zapis, rekordi, modovi: { soliter: 'stari' } })).toMatchObject({ mod: 'Spider' });
  });

  it('igra bez rang-liste nema oznaku', () => {
    expect(oznakaPlocice({ ...blok, leaderboard: 'nema' }, zapis)).toBeNull();
  });

  it('pobjede i vlastita rang-lista: njihov tekst, i kad igra ima modove', () => {
    const g = { ...soliter, leaderboard: 'wins' as const };
    expect(oznakaPlocice(g, { ...zapis, rekordi: { soliter: 5 } })).toEqual({ vrsta: 'nepoznato' });
    expect(oznakaPlocice(g, { ...zapis, rang: { soliter: '8 pobjeda' } })).toEqual({ vrsta: 'tekst', tekst: '8 pobjeda' });
    expect(oznakaPlocice({ ...blok, leaderboard: board }, { ...zapis, rang: { slozi: null } })).toEqual({ vrsta: 'nije-igrao' });
  });
});

describe('pozdrav', () => {
  it('granice u 5, 10 i 18 h', () => {
    expect([0, 4, 5, 9, 10, 17, 18, 23].map(pozdrav)).toEqual([
      'Dobro veče', 'Dobro veče', 'Dobro jutro', 'Dobro jutro', 'Dobar dan', 'Dobar dan', 'Dobro veče', 'Dobro veče',
    ]);
  });
});

describe('scena igre', () => {
  it('igra bez svoje scene dobije logo na svojim bojama', () => {
    const s = scenaIgre({ slug: 'nova', accent: 'linear-gradient(135deg, #112233 0%, #445566 100%)', logo: '/l.svg?a=1&b="2"' });
    expect(s).toMatchObject({ a: '#112233', b: '#445566' });
    expect(s.junak).toContain('href="/l.svg?a=1&amp;b=&quot;2&quot;"');
    expect(scenaIgre({ slug: 'nova', accent: 'red', logo: '' }).a).toMatch(/^#/);
  });
});

describe('uvod igre', () => {
  const slova = 'SLAGALICA';
  it.each(['slozi', 'sestoboj', 'soliter', 'block-escape', 'cuvari-carsije', 'ludi-spust', 'salter', 'sudoku', 'klikeri', 'sevdah', 'ne-ljuti-se'])('%s ima svoje slike i svako slovo stane na mjesto', (slug) => {
    const u = uvodIgre(slug);
    expect(u.nebo).not.toBe('');
    expect(u.prvi).not.toBe('');
    expect(u.kraj).toBeGreaterThanOrEqual(u.udar);
    [...slova].forEach((_, i) => {
      const zadnji = u.slovo(i, slova.length, 0).at(-1)!;
      expect(zadnji.opacity ?? 1).toBe(1);
      // Najviše mala lepeza (karte u Soliteru), nikad van reda.
      const pomak = [...String(zadnji.transform).matchAll(/translate[XY]?\(([^)]*)\)/g)].flatMap((m) => m[1].split(','));
      expect(pomak.every((x) => Math.abs(parseFloat(x)) <= 12 && !/v[wh]|%/.test(x))).toBe(true);
    });
  });

  it('nova igra bez svog uvoda dobije ime na pločicama', () => {
    expect(uvodIgre('nova')).toMatchObject({ nebo: '', prvi: '', izlaz: 'krug' });
  });
});
