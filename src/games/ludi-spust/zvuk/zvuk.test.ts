import { describe, expect, it } from 'vitest';
import { GLASNOCA, glasnoca, type Snimak } from './alat';
import { nacrtaj, type Kljuc } from './nacrtaj';
import { PETLJE_IMENA } from './petlje';
import { slojevi, type Trenutak } from './slojevi';
import { IMENA, oblika } from './uzorci';

const vrh = (s: Snimak): number => {
  let m = 0;
  for (const b of [s.l, s.d]) for (let i = 0; i < b.length; i++) m = Number.isFinite(b[i]) ? Math.max(m, Math.abs(b[i])) : NaN;
  return m;
};
/** Najveći skok između dva susjedna uzorka u komadu od `od` do `do_`. */
const skok = (b: Float32Array, od: number, do_: number): number => {
  let m = 0;
  for (let i = Math.max(1, od); i < Math.min(b.length, do_); i++) m = Math.max(m, Math.abs(b[i] - b[i - 1]));
  return m;
};

describe('crtanje zvuka', () => {
  it('svaki jednokratni zvuk je iste glasnoće, bez NaN, i počinje i završava tišinom', { timeout: 60_000 }, () => {
    const lose: string[] = [];
    for (const ime of IMENA) {
      for (let n = 0; n < oblika(ime); n++) {
        const s = nacrtaj(`${ime}:${n}`, 32000), v = vrh(s), g = glasnoca(s), z = s.l.length - 1;
        const kraj = Math.max(...[s.l, s.d].flatMap((b) => [Math.abs(b[0]), Math.abs(b[z])]));
        if (!(v > 0.05 && v < 1) || Math.abs(g - GLASNOCA) > 1.5 || kraj > 0.002) lose.push(`${ime}:${n} vrh ${v} glasnoća ${g} kraj ${kraj}`);
      }
    }
    expect(lose).toEqual([]);
  });

  it('petlje se nastave na svoj početak bez pucanja', { timeout: 60_000 }, () => {
    const lose: string[] = [];
    for (const ime of PETLJE_IMENA) {
      const s = nacrtaj(ime, 48000);
      if (!(vrh(s) < 1)) lose.push(`${ime} vrh ${vrh(s)}`);
      for (const b of [s.l, s.d]) {
        const sav = Math.abs(b[0] - b[b.length - 1]), okolo = Math.max(skok(b, 0, 2000), skok(b, b.length - 2000, b.length));
        if (sav > okolo * 1.2 + 0.005) lose.push(`${ime} šav ${sav}, okolo ${okolo}`);
      }
    }
    expect(lose).toEqual([]);
  });

  it('isti zvuk je uvijek isti', () => {
    const k: Kljuc = 'kovanica:3';
    expect(nacrtaj(k, 32000).l).toEqual(nacrtaj(k, 32000).l);
  });
});

describe('miješanje vožnje', () => {
  const o: Trenutak = { faza: 'voznja', v: 25, strmina: 0, zrak: false, rez: 0, nasip: 0, ubrzanje: false, raketa: false, magnet: false, cilim: false, pracka: 0 };
  const zbir = (t: Partial<Trenutak>) => slojevi({ ...o, ...t }, 'najlon');

  it('brzina: led šišti jače i više, vjetar raste', () => {
    const a = zbir({ v: 14 }), b = zbir({ v: 34 });
    for (const p of ['led-brzo', 'vjetar'] as const) {
      expect(b[p]!.a).toBeGreaterThan(a[p]!.a);
      expect(b[p]!.v).toBeGreaterThan(a[p]!.v!);
    }
  });

  it('u zraku se led ne čuje, a vjetar je jači', () => {
    const led = zbir({}), zrak = zbir({ zrak: true });
    for (const p of ['led-sporo', 'led-brzo', 'tutanj', 'rez', 'sanke-najlon'] as const) expect(zrak[p]!.a).toBe(0);
    expect(zrak.vjetar!.a).toBeGreaterThan(led.vjetar!.a);
  });

  it('strmina pojača vjetar, skretanje reže led na suprotnu stranu', () => {
    expect(zbir({ strmina: 1 }).zvizduk!.a).toBeGreaterThan(zbir({}).zvizduk!.a);
    expect(zbir({ rez: 1 }).rez!.a).toBeGreaterThan(zbir({ rez: 0.3 }).rez!.a);
    expect(zbir({ rez: 1 }).rez!.s).toBeLessThan(0);
  });

  it('u praćki i poslije pada sanke ćute', () => {
    for (const faza of ['start', 'pad'] as const) {
      const s = slojevi({ ...o, faza }, 'bob');
      for (const [ime, sloj] of Object.entries(s)) if (ime !== 'zategnuto') expect(sloj.a, ime).toBe(0);
    }
  });

  it('nijedna petlja sama ne probije granicu', () => {
    for (let v = 0; v <= 44; v += 4) {
      for (const sloj of Object.values(zbir({ v, strmina: 1, rez: 1.3, nasip: 1, ubrzanje: true, raketa: true }))) {
        expect(sloj.a).toBeGreaterThanOrEqual(0);
        expect(sloj.a).toBeLessThanOrEqual(1.1);
        expect(sloj.v ?? 1).toBeGreaterThan(0.5);
        expect(sloj.v ?? 1).toBeLessThan(2);
      }
    }
  });
});

