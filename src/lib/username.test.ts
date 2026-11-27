import { describe, expect, it } from 'vitest';
import { usernameToEmail, validatePassword, validateUsername } from './username';

describe('validateUsername', () => {
  it('prihvata ispravna imena', () => {
    for (const u of ['ana', 'Anes_2015', 'abc_DEF_123', 'a'.repeat(20), '  mia  ']) {
      expect(validateUsername(u)).toBeNull();
    }
  });

  it('odbija prazno, prekratko i predugo', () => {
    expect(validateUsername('')).toMatch(/Upiši/);
    expect(validateUsername('   ')).toMatch(/Upiši/);
    expect(validateUsername('ab')).toMatch(/bar 3/);
    expect(validateUsername('a'.repeat(21))).toMatch(/najviše 20/);
  });

  it('odbija nedozvoljene znakove', () => {
    for (const u of ['ćevap', 'ana marija', 'ana-m', 'ana.m', 'ana@x', 'žaba']) {
      expect(validateUsername(u)).toMatch(/samo slova/);
    }
  });
});

describe('validatePassword', () => {
  it('traži bar 6 znakova', () => {
    expect(validatePassword('')).toMatch(/Upiši/);
    expect(validatePassword('12345')).toMatch(/bar 6/);
    expect(validatePassword('123456')).toBeNull();
    expect(validatePassword('x'.repeat(73))).toMatch(/najviše/);
  });
});

describe('usernameToEmail', () => {
  it('pravi email malim slovima na zadanoj domeni', () => {
    expect(usernameToEmail('Anes_1')).toBe('anes_1@anesove-igrice.local');
    expect(usernameToEmail('  MiA ')).toBe('mia@anesove-igrice.local');
  });

  it('isto ime u različitim slovima daje isti email', () => {
    expect(usernameToEmail('ANES')).toBe(usernameToEmail('anes'));
  });

  it('podržava drugu domenu', () => {
    expect(usernameToEmail('ana', 'Igrice.Example.ORG')).toBe('ana@igrice.example.org');
    expect(usernameToEmail('ana', '@moja.ba')).toBe('ana@moja.ba');
  });

  it('baca grešku za neispravno ime ili domenu', () => {
    expect(() => usernameToEmail('a b')).toThrow();
    expect(() => usernameToEmail('ana', 'bez-tacke')).toThrow();
  });
});
