import { describe, expect, it } from 'vitest';
import { PJESME } from '../pjesme';
import { razvij, visina } from './pjesma';
import { Glas, odstupa, pomakZaGlas, Slusalac, tacnostGlasa, visinaIzUzorka } from './sluh';

/** Glas: osnovni ton s jačim harmonicima (kao samoglasnik), uz šum. `p` su polutonovi od A4. */
function pjevaj(p: number, sr: number, { n = 2048, jacina = 0.1, sum = 0.02, osnovni = 0.4 } = {}) {
  const f = 440 * 2 ** (p / 12), d = new Float32Array(n), h = [osnovni, 1, 0.7, 0.35, 0.2];
  let z = 7;
  for (let i = 0; i < n; i++) {
    z = Math.imul(z, 1103515245) + 12345;
    let v = ((z >>> 16) / 65536 - 0.5) * sum;
    h.forEach((a, k) => { if (f * (k + 1) < 1800) v += (a * Math.sin((2 * Math.PI * f * (k + 1) * i) / sr + k)) / 2.65; });
    d[i] = v * jacina;
  }
  return d;
}

describe('visina glasa', () => {
  it('od dubokog muškog do visokog ženskog glasa griješi manje od desetine polutona', () => {
    for (const sr of [44100, 48000]) for (let p = -29; p <= 9; p += 0.7) {
      const c = visinaIzUzorka(pjevaj(p, sr), sr);
      expect(c.p, `${sr} Hz, ton ${p}`).not.toBeNull();
      expect(Math.abs(c.p! - p), `${sr} Hz, ton ${p}`).toBeLessThan(0.1);
    }
  });
  it('kad je osnovni ton slab (mali zvučnik, telefon), nije promašena oktava', () => {
    for (let p = -26; p <= 4; p += 3) expect(Math.abs(visinaIzUzorka(pjevaj(p, 48000, { osnovni: 0.08 }), 48000).p! - p)).toBeLessThan(0.2);
  });
  it('tišina i šum nisu ton', () => {
    expect(visinaIzUzorka(new Float32Array(2048), 48000).p).toBeNull();
    expect(visinaIzUzorka(pjevaj(-60, 48000, { sum: 2, osnovni: 0, n: 2048 }).map((_, i) => Math.sin(i * i * 12.9898) * 0.1), 48000).p).toBeNull();
  });
});

describe('poređenje s pjesmom', () => {
  it('oktava se ne računa', () => {
    expect(odstupa(-12, 0)).toBe(0);
    expect(odstupa(13, 0)).toBe(1);
    expect(odstupa(-13.5, 0)).toBe(-1.5);
    expect([0, 0.7, 2.2, -6].map(tacnostGlasa)).toEqual([1, 1, 0, 0]);
  });
  it('pjesma dođe u ugodnu visinu, najviše pola oktave od zapisa', () => {
    for (let u = -30; u < 6; u++) {
      const o = { najnize: -9, najvise: 3 }, p = pomakZaGlas(o, u);
      expect(p).toBeGreaterThanOrEqual(-6);
      expect(p).toBeLessThanOrEqual(5);
      expect(Math.abs(odstupa(u + 3, (o.najnize + o.najvise) / 2 + p))).toBeLessThanOrEqual(0.5);
    }
  });

  /** Otpjevaj cijelu pjesmu glasom koji kasni `kasni` sekundi, pomjeren za `ton` i još `fals` polutonova. */
  function ocjena(kasni: number, ton: number, fals = 0, oktava = -12) {
    const iz = razvij({ ...PJESME[0]!, ton }), s = new Slusalac(iz.fraze);
    let z = 0, n = 0;
    for (let t = 0; t < iz.traje + 0.4; t += 1 / 60) {
      const g = t - kasni, f = iz.fraze.find((x) => g >= x.od && g < x.do);
      const o = f ? s.uporedi(visina(f, g) + fals + oktava, t, 1 / 60) : null;
      if (iz.fraze.some((x) => t - s.kasni >= x.od && t - s.kasni < x.do)) { n++; z += o === null ? 0 : tacnostGlasa(o); }
    }
    return z / n;
  }
  it('tačan glas je tačan bez obzira na kašnjenje, oktavu i visinu pjesme', () => {
    for (const kasni of [0.05, 0.15, 0.3]) for (const ton of [-5, 0, 4]) expect(ocjena(kasni, ton)).toBeGreaterThan(0.93);
  });
  it('mala greška se oprašta, pogrešan ton ne', () => {
    expect(ocjena(0.12, 0, 0.5)).toBeGreaterThan(0.88);
    expect(ocjena(0.12, 0, 5)).toBeLessThan(0.4);
  });
  it('ko drži jedan ton cijelu pjesmu ne može daleko', () => {
    const iz = razvij(PJESME[0]!), s = new Slusalac(iz.fraze);
    let z = 0, n = 0;
    for (let t = 0; t < iz.traje; t += 1 / 60) if (iz.fraze.some((x) => t >= x.od && t < x.do)) { n++; const o = s.uporedi((iz.najnize + iz.najvise) / 2, t, 1 / 60); if (o !== null) z += tacnostGlasa(o); }
    expect(z / n).toBeLessThan(0.65);
  });
});

describe('smirivanje', () => {
  it('suglasnik ne prekida ton, a tišina ga ugasi', () => {
    const g = new Glas();
    for (let i = 0; i < 5; i++) expect(g.primi({ p: -10, jacina: 0.05 }, i / 60)).toBe(-10);
    expect(g.primi({ p: null, jacina: 0.01 }, 0.2)).toBe(-10);
    expect(g.primi({ p: null, jacina: 0 }, 0.6)).toBeNull();
  });
  it('oktavna greška mjerenja ne baca glas gore-dolje', () => {
    const g = new Glas();
    [-10, -10, 2, -10, -22].forEach((p, i) => expect(g.primi({ p, jacina: 0.05 }, i / 60)).toBeCloseTo(-10));
  });
  it('prag se digne u bučnoj sobi, ali ne previše', () => {
    const g = new Glas();
    for (let i = 0; i < 40; i++) g.slusajTisinu(0.005);
    g.postaviPrag();
    expect(g.prag).toBeCloseTo(0.01);
    for (let i = 0; i < 40; i++) g.slusajTisinu(0.3);
    g.postaviPrag();
    expect(g.prag).toBe(0.02);
  });
});
