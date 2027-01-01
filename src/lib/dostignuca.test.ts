import migracija from '../../supabase/migrations/0047_dostignuca.sql?raw';
import migracijaSalter from '../../supabase/migrations/0051_salter.sql?raw';
import migracijaSudoku from '../../supabase/migrations/0052_sudoku.sql?raw';
import migracijaKlikeri from '../../supabase/migrations/0054_klikeri.sql?raw';
import migracijaSevdah from '../../supabase/migrations/0055_sevdah.sql?raw';
import migracijaCuvari from '../../supabase/migrations/0056_cuvari_zadaci.sql?raw';
import migracijaNlj from '../../supabase/migrations/0057_ne_ljuti_se_uzivo.sql?raw';
import { describe, expect, it } from 'vitest';
import type { GameAchievement } from '../games/types';
import { games } from '../games/registry';
import { isIconName } from './icons';
import {
  AVATARI,
  BOJE_ID,
  MJERA_U_POZIVU,
  OKVIRI,
  TAJNE,
  ZAJEDNICKE,
  bodoviNovih,
  bodoviStepena,
  bodoviZaNivo,
  bojaIzId,
  bojeIzAccenta,
  dodajMjeru,
  grupeZnacki,
  imeNivoa,
  napredakNivoa,
  napredakPrema,
  nivoIzBodova,
  novihZnackiTekst,
  okvirZaNivo,
  parseMjere,
  poslijeSlanja,
  stanjeZnacke,
  uslovTekst,
  vrijemeTekst,
  zaSlanje,
} from './dostignuca';

/** Redovi `dostignuca_spisak` iz svih migracija: id → pragovi, tajna. */
const SPISAK = new Map(
  [...(migracija + migracijaSalter + migracijaSudoku + migracijaKlikeri + migracijaSevdah + migracijaCuvari + migracijaNlj).matchAll(/\('([a-z0-9-]+\.[a-z0-9-]+)',\s*\d+,\s*'(?:baza|igra)',\s*'\{([\d,]+)\}',\s*(?:true|false),\s*(?:\d+|null),\s*(true|false)\)/g)].map(
    (m) => [m[1], { pragovi: m[2].split(',').map(Number), tajna: m[3] === 'true' }],
  ),
);

describe('bodovi i nivoi (isto kao 0047)', () => {
  it('bodovi stepena', () => {
    expect([1, 2, 3].map((s) => bodoviStepena(3, s))).toEqual([10, 25, 50]);
    expect(bodoviStepena(1, 1)).toBe(25);
  });

  it('nivo n traži 5·(n−1)·(n+2) bodova', () => {
    expect([1, 2, 3, 5, 8, 11, 14, 18].map(bodoviZaNivo)).toEqual([0, 20, 50, 140, 350, 650, 1040, 1700]);
    expect(nivoIzBodova(0)).toBe(1);
    expect(nivoIzBodova(19)).toBe(1);
    expect(nivoIzBodova(20)).toBe(2);
    expect(nivoIzBodova(349)).toBe(7);
    expect(nivoIzBodova(350)).toBe(8);
    expect(nivoIzBodova(2270)).toBe(20);
  });

  it('imena nivoa', () => {
    expect([1, 2, 3, 4, 5, 7, 8, 10, 11, 13, 14, 18].map(imeNivoa)).toEqual([
      'Novajlija',
      'Novajlija',
      'Komšija',
      'Komšija',
      'Stalni gost',
      'Stalni gost',
      'Domaćin',
      'Domaćin',
      'Gazda',
      'Gazda',
      'Legenda mahale',
      'Legenda mahale',
    ]);
  });

  it('okvir avatara po nivou', () => {
    expect([1, 4, 5, 7, 8, 10, 11, 13, 14, 20].map(okvirZaNivo)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
    expect(OKVIRI.map((o) => o.id)).toEqual([0, 1, 2, 3, 4]);
  });

  it('napredak nivoa', () => {
    expect(napredakNivoa(60)).toEqual({ nivo: 3, od: 50, do: 90 });
  });

  it('migracija ima iste formule', () => {
    expect(migracija).toContain('5 * (n - 1) * (n + 2)');
  });
});

describe('avatar', () => {
  it('boja iz ID-a je uvijek ista i postoji', () => {
    const id = '7f1c2a90-0000-4000-8000-000000000001';
    expect(bojaIzId(id)).toBe(bojaIzId(id));
    expect(BOJE_ID).toContain(bojaIzId(id));
    expect(BOJE_ID).toContain(bojaIzId(''));
  });

  it('ikonice i boje avatara su iste kao u bazi', () => {
    for (const a of AVATARI) {
      expect(isIconName(a), a).toBe(true);
      expect(migracija).toContain(`'${a}'`);
    }
    for (const b of BOJE_ID) expect(migracija).toContain(`'${b}'`);
  });
});

describe('spisak znački', () => {
  const grupe = grupeZnacki(games);
  const sve: GameAchievement[] = grupe.flatMap((g) => [...g.znacke]);

  it('svaka značka iz aplikacije postoji u bazi, s ispravnom ikonicom', () => {
    const ids = sve.map((z) => z.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const z of sve) {
      expect(SPISAK.has(z.id), z.id).toBe(true);
      expect(isIconName(z.icon), z.id).toBe(true);
      expect(z.name.length).toBeGreaterThan(0);
      if (z.goal.includes('{w}')) expect(z.words, z.id).toBeDefined();
    }
  });

  it('baza ima 49 znački, tajne su tajne', () => {
    expect(SPISAK.size).toBe(49);
    for (const t of TAJNE) expect(SPISAK.get(t.id)?.tajna).toBe(true);
    for (const z of ZAJEDNICKE) expect(SPISAK.get(z.id)?.tajna).toBe(false);
    const bodovi = [...SPISAK.values()].reduce(
      (s, p) => s + p.pragovi.reduce((t, _, i) => t + bodoviStepena(p.pragovi.length, i + 1), 0),
      0,
    );
    expect(bodovi).toBe(3025);
  });

  it('grupe: igre redom, pa „Sve igre“ i „Tajne“', () => {
    expect(grupe.slice(-2).map((g) => g.id)).toEqual(['zajednicko', 'tajno']);
  });

  it('boje emajla iz accenta igre', () => {
    expect(bojeIzAccenta('linear-gradient(135deg, #000000, #ff0000)')).toEqual(['#2e2e2e', '#ff0000']);
    expect(bojeIzAccenta('#ffffff')).toEqual(['#ffffff', '#ffffff']);
    expect(bojeIzAccenta('var(--x)')).toHaveLength(2);
  });
});

describe('tekst', () => {
  const z: GameAchievement = {
    id: 'x.y',
    name: 'X',
    icon: 'trofej',
    description: '',
    goal: '{n} {w}',
    words: ['pobjeda', 'pobjede', 'pobjeda'],
  };

  it('uslov s pravim oblikom riječi', () => {
    expect(uslovTekst(z, 1)).toBe('1 pobjeda');
    expect(uslovTekst(z, 3)).toBe('3 pobjede');
    expect(uslovTekst(z, 10)).toBe('10 pobjeda');
    expect(uslovTekst({ ...z, goal: 'pobjeda za manje od {n}', words: undefined, format: vrijemeTekst }, 180000)).toBe(
      'Pobjeda za manje od 3:00',
    );
  });

  it('vrijeme', () => {
    expect(vrijemeTekst(90000)).toBe('1:30');
    expect(vrijemeTekst(5000)).toBe('0:05');
  });

  it('nove značke', () => {
    expect(novihZnackiTekst(2)).toBe('2 nove značke');
    expect(novihZnackiTekst(5)).toBe('5 novih znački');
    expect(bodoviNovih([{ id: 'a', stepen: 1 }, { id: 'a', stepen: 2 }, { id: 'b', stepen: 1 }], (id) => (id === 'b' ? 1 : 3))).toBe(
      60,
    );
  });
});

describe('stanje značke', () => {
  const pravilo = { id: 'a.b', pragovi: [10, 50, 200], manje: false, tajna: false };

  it('ništa otključano: napredak prema bronzi', () => {
    const s = stanjeZnacke(pravilo, [], 5);
    expect(s.stepen).toBe(0);
    expect(s.napredak).toBeCloseTo(0.5);
  });

  it('srebro otključano: napredak prema zlatu, datumi po stepenu', () => {
    const s = stanjeZnacke(
      pravilo,
      [
        { id: 'a.b', stepen: 1, at: '2026-12-01' },
        { id: 'a.b', stepen: 2, at: '2026-12-05' },
        { id: 'c.d', stepen: 3, at: '2026-12-06' },
      ],
      100,
    );
    expect(s.stepen).toBe(2);
    expect(s.datumi).toEqual(['2026-12-01', '2026-12-05', null]);
    expect(s.napredak).toBeCloseTo(0.5);
  });

  it('sve otključano → napredak 1', () => {
    const s = stanjeZnacke({ ...pravilo, pragovi: [1] }, [{ id: 'a.b', stepen: 1, at: 'x' }], undefined);
    expect(s).toMatchObject({ stepen: 1, brojStepena: 1, napredak: 1, vrijednost: null });
  });

  it('manje je bolje (vrijeme)', () => {
    expect(napredakPrema(180, 360, true)).toBeCloseTo(0.5);
    expect(napredakPrema(180, 100, true)).toBe(1);
    expect(napredakPrema(180, null, true)).toBe(0);
  });
});

describe('red vrijednosti iz igara', () => {
  it('čita samo ispravno', () => {
    expect(parseMjere(null)).toEqual({});
    expect(parseMjere('nije json')).toEqual({});
    expect(parseMjere('[1]')).toEqual({});
    expect(parseMjere('{"a.b":3,"zlo":4,"c.d":-1,"e.f":1.5,"g.h":"2","i.j":0}')).toEqual({ 'a.b': 3, 'i.j': 0 });
  });

  it('dodaje samo veće od već poslanog i čekajućeg', () => {
    expect(dodajMjeru({}, {}, 'a.b', 3)).toEqual({ 'a.b': 3 });
    expect(dodajMjeru({ 'a.b': 3 }, {}, 'a.b', 3)).toBeNull();
    expect(dodajMjeru({}, { 'a.b': 5 }, 'a.b', 4)).toBeNull();
    expect(dodajMjeru({ 'a.b': 3 }, { 'a.b': 1 }, 'a.b', 7.9)).toEqual({ 'a.b': 7 });
    expect(dodajMjeru({}, {}, 'A B', 1)).toBeNull();
    expect(dodajMjeru({}, {}, 'a.b', -1)).toBeNull();
    expect(dodajMjeru({}, {}, 'a.b', Number.NaN)).toBeNull();
  });

  it('šalje najviše MJERA_U_POZIVU', () => {
    const red = Object.fromEntries(Array.from({ length: 25 }, (_, i) => [`a.m${i}`, i]));
    expect(Object.keys(zaSlanje(red))).toHaveLength(MJERA_U_POZIVU);
  });

  it('poslije slanja: poslano izlazi iz reda, veće stiglo u međuvremenu ostaje', () => {
    const r = poslijeSlanja({ 'a.b': 9, 'c.d': 2, 'e.f': 1 }, { 'a.b': 1 }, { 'a.b': 5, 'c.d': 2 });
    expect(r.red).toEqual({ 'a.b': 9, 'e.f': 1 });
    expect(r.poslano).toEqual({ 'a.b': 5, 'c.d': 2 });
  });
});
