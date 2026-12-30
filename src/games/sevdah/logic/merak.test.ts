import { describe, expect, it } from 'vitest';
import { PJESME } from '../pjesme';
import { citajVez, KORAK, Merak, presuda, uPostotku } from './merak';
import { razvij } from './pjesma';
import { tacnostGlasa } from './sluh';

/** Otpjevaj cijelu pjesmu s istim odstupanjem glasa (polutonovi), u kadrovima od `dt`. */
function otpjevaj(pomak: number | ((t: number) => number), dt = 1 / 60) {
  const iz = razvij(PJESME[0]!), m = new Merak(iz.traje);
  for (const f of iz.fraze) for (let t = f.od + dt; t < f.do; t += dt) m.dodaj(t, tacnostGlasa(typeof pomak === 'number' ? pomak : pomak(t)), dt);
  return { iz, m };
}

describe('merak', () => {
  it('tačan glas je 1000, poluton i po pored ispod 500, daleko 0', () => {
    expect(otpjevaj(0).m.promila()).toBe(1000);
    expect(otpjevaj(0.7).m.promila()).toBe(1000);
    expect(otpjevaj(-1.5).m.promila()).toBe(467);
    expect(otpjevaj(3).m.promila()).toBe(0);
  });
  it('ne zavisi od broja kadrova', () => {
    const pomak = (t: number) => Math.sin(t * 1.7) * 1.8;
    const m = [1 / 30, 1 / 60, 1 / 120].map((dt) => otpjevaj(pomak, dt).m.promila());
    expect(Math.max(...m) - Math.min(...m)).toBeLessThanOrEqual(6);
  });
  it('ni 10 kadrova u sekundi ne ostavlja rupe u vezu', () => {
    const { iz, m } = otpjevaj(0, 0.1);
    for (const f of iz.fraze) for (let t = f.od + KORAK; t < f.do - 0.2; t += KORAK) expect(m.procvjetalo(t)).toBe(true);
  });
  it('povratak na početak fraze briše samo ono poslije', () => {
    const { iz, m } = otpjevaj((t) => (t < 10 ? 0 : 4)), od = iz.fraze[1]!.od;
    expect(m.procvjetalo(1)).toBe(true);
    m.vrati(od);
    expect(m.promila()).toBe(1000);
    expect(m.procvjetalo(od + 0.5)).toBe(false);
  });
  it('vez se sačuva i pročita isti', () => {
    const { iz, m } = otpjevaj((t) => (Math.floor(t) % 3 ? 0 : 4)), citaj = citajVez(m.uVez(), 0);
    for (let t = KORAK / 2; t < iz.traje; t += KORAK) expect(citaj(t)).toBe(m.procvjetalo(t));
  });
  it('bez veza procvjeta otprilike onoliko koliki je merak', () => {
    const c = citajVez(undefined, 700);
    let n = 0;
    for (let i = 0; i < 900; i++) if (c(i)) n++;
    expect(n / 900).toBeGreaterThan(0.6);
    expect(n / 900).toBeLessThan(0.8);
    expect(citajVez(undefined, 0)(3)).toBe(false);
  });
  it('presude i postotak', () => {
    expect([1000, 900, 899, 750, 500, 499].map(presuda).map((s) => s.slice(0, 6))).toEqual(['Cijela', 'Cijela', 'Kafana', 'Kafana', 'Može z', 'Komšij']);
    expect([1000, 998, 944, 0].map(uPostotku)).toEqual(['100 %', '99 %', '94 %', '0 %']);
  });
});
