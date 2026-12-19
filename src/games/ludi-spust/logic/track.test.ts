import { describe, expect, it } from 'vitest';
import { DS, S_MIN } from './constants';
import { buildTrack, gradeCurvatureAt, piecesLength, profileHeight, trackAt } from './track';

describe('buildTrack', () => {
  it('ravna staza ide prema −z, bez skretanja i bez pada', () => {
    const t = buildTrack([[100, 0, 0]]);
    expect(t.n).toBe(100 / DS + 1);
    expect(t.end).toBe(S_MIN + 100);
    expect(t.x[t.n - 1]).toBeCloseTo(0);
    expect(t.z[t.n - 1]).toBeCloseTo(-100);
    expect(t.y[t.n - 1]).toBeCloseTo(0);
    expect(Math.max(...t.curvature.map(Math.abs))).toBe(0);
  });

  it('strmina spušta stazu za dužina × strmina', () => {
    const t = buildTrack([[100, 0, 0.1]]);
    expect(t.y[t.n - 1]).toBeCloseTo(-10);
    expect(t.grade[10]).toBeCloseTo(0.1);
  });

  it('izglađuje prelaz strmine između komada', () => {
    const t = buildTrack([[40, 0, 0], [40, 0, 0.2]]);
    const i = 40 / DS;
    expect(t.grade[i - 10]).toBeCloseTo(0);
    expect(t.grade[i]).toBeGreaterThan(0.05);
    expect(t.grade[i]).toBeLessThan(0.15);
    expect(t.grade[i + 10]).toBeCloseTo(0.2);
  });

  it('desna krivina: smjer raste do zbira skretanja, krivina je pozitivna, staza ide udesno', () => {
    const t = buildTrack([[60, 90, 0], [20, 0, 0]]);
    expect(t.heading[t.n - 1]).toBeCloseTo(Math.PI / 2);
    expect(t.curvature[15]).toBeGreaterThan(0);
    expect(t.x[t.n - 1]).toBeGreaterThan(30);
  });

  it('lijeva krivina ima negativnu krivinu i ide ulijevo', () => {
    const t = buildTrack([[60, -45, 0]]);
    expect(t.heading[t.n - 1]).toBeCloseTo(-Math.PI / 4);
    expect(t.curvature[15]).toBeLessThan(0);
    expect(t.x[t.n - 1]).toBeLessThan(0);
  });

  it('piecesLength sabira dužine', () => {
    expect(piecesLength([[60, 0, 0], [40, 10, 0.1]])).toBe(100);
  });
});

describe('trackAt', () => {
  const t = buildTrack([[100, 0, 0.1]]);

  it('računa tačku između izračunatih tačaka', () => {
    const p = trackAt(t, S_MIN + 1);
    expect(p.z).toBeCloseTo(-1);
    expect(p.y).toBeCloseTo(-0.1);
    expect(p.rightX).toBeCloseTo(1);
    expect(p.rightZ).toBeCloseTo(0);
  });

  it('s izvan staze svodi na početak ili kraj', () => {
    expect(trackAt(t, S_MIN - 50).z).toBeCloseTo(0);
    expect(trackAt(t, t.end + 50).z).toBeCloseTo(-100, 1);
  });

  it('gradeCurvatureAt daje iste vrijednosti kao trackAt', () => {
    const c = buildTrack([[60, 30, 0.1], [60, -20, 0.2]]);
    for (const s of [-20, 0, 33.3, 71, 85.5]) {
      const a = trackAt(c, s);
      const b = gradeCurvatureAt(c, s);
      expect(b.grade).toBeCloseTo(a.grade);
      expect(b.curvature).toBeCloseTo(a.curvature);
    }
  });
});

describe('profileHeight', () => {
  it('korito je ravno, nasip ima vrh, presjek je simetričan', () => {
    expect(profileHeight(0)).toBe(0);
    expect(profileHeight(3.9)).toBe(0);
    expect(profileHeight(6.7)).toBeCloseTo(1.32);
    expect(profileHeight(-5.3)).toBeCloseTo(profileHeight(5.3));
    expect(profileHeight(20)).toBeCloseTo(0.72);
  });
});
