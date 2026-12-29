import { describe, expect, it } from 'vitest';
import { doKraja, korak, miruju, type Sudar, type Tijelo } from './fizika';

const t = (x: number, y: number, vx = 0, vy = 0, r = 16): Tijelo => ({ x, y, vx, vy, r, van: false });

describe('fizika', () => {
  it('kliker se zaustavi, i to prije nego što pređe više nego što mu brzina dopušta', () => {
    const m = t(0, 0, 0, -600);
    expect(doKraja([m], {})).toBeLessThan(600);
    expect(miruju([m])).toBe(true);
    expect(m.x).toBe(0);
    expect(m.y).toBeLessThan(-250);
    expect(m.y).toBeGreaterThan(-420);
  });

  it('isti udarac daje do zadnjeg bita isti ishod', () => {
    const niz = () => [t(0, 0), t(33, -8), t(-20, -40), t(4, 200, 20, -760, 18.5)];
    const a = niz(), b = niz();
    doKraja(a, {});
    doKraja(b, {});
    expect(a).toEqual(b);
    expect(a.every((m, i) => i === 3 || Math.hypot(m.x, m.y) > 1)).toBe(true);
  });

  it('teži kliker nastavi, a sudar se javi s brzinom', () => {
    const cilj = t(0, 0), moj = t(0, 60, 0, -500, 18.5), s: Sudar = { staklo: 0, zid: 0 };
    for (let i = 0; i < 60; i++) korak([cilj, moj], {}, s);
    expect(s.staklo).toBeGreaterThan(400);
    expect(cilj.vy).toBeLessThan(moj.vy);
    expect(moj.vy).toBeLessThan(0);
  });

  it('klikeri se nikad ne preklapaju kad stanu', () => {
    const L = [t(0, 0), t(33, 0), t(66, 0), t(33, 30), t(-200, 4, 790, 0, 18.5)];
    doKraja(L, {});
    for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) expect(Math.hypot(L[i]!.x - L[j]!.x, L[i]!.y - L[j]!.y)).toBeGreaterThan(L[i]!.r + L[j]!.r - 0.6);
  });

  it('zid odbije kliker i ne propusti ga ni pri punoj brzini', () => {
    const m = t(0, 0, 0, -790, 18.5), s: Sudar = { staklo: 0, zid: 0 };
    let najdalje = 0;
    for (let i = 0; i < 400; i++) { korak([m], { zidovi: [[-80, -100, 80, -100, 7]] }, s); najdalje = Math.min(najdalje, m.y); }
    expect(najdalje).toBeGreaterThan(-100 + 7 + 18.5 - 3.5);
    expect(s.zid).toBeGreaterThan(500);
    expect(m.y).toBeGreaterThan(-60);
  });

  it('trava zaustavi ranije, nizbrdica skrene, a kliker koji stoji ostaje', () => {
    const ravno = t(0, 0, 0, -500), trava = t(0, 0, 0, -500), koso = t(0, 0, 0, -500), stoji = t(300, 0);
    doKraja([ravno], {});
    doKraja([trava], { trava: [[0, -120, 60]] });
    doKraja([koso, stoji], { nagib: [200, 0] });
    expect(trava.y).toBeGreaterThan(ravno.y + 40);
    expect(koso.x).toBeGreaterThan(20);
    expect(stoji).toEqual(t(300, 0));
  });
});
