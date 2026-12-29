import { describe, expect, it } from 'vitest';
import { Rng } from '../../../lib/rng';
import { bodoviPobjede, bodoviPoraza, POBJEDA, poslijePartije, PRAZNA } from './bodovi';
import { doKraja } from './fizika';
import { CILJ, CRTA_DO, CRTA_Y, izZapisa, KRUG, novaPartija, TEREN, tijela, udari, uZapis, zavrsiUdarac, type Partija } from './partija';
import { smisli, type Tezina } from './protivnik';
import { odPovlacenja } from './udarac';

const nova = () => novaPartija([0, 1, 2], 3, 4);
/** Premjesti `n` klikera van kruga, kao da ih je udarac izbio. */
const izbij = (p: Partija, n: number) => p.klikeri.filter((m) => !m.van).slice(0, n).forEach((m) => { m.x = KRUG.x + 400; });
const odigraj = (p: Partija, a: Tezina, b: Tezina, rng: Rng) => {
  while (p.pobjednik === null && p.udaraca < 400) {
    const u = smisli(p, p.naRedu ? b : a, rng);
    udari(p, u, u.x);
    doKraja(tijela(p), TEREN);
    zavrsiUdarac(p);
  }
  return p;
};

describe('partija', () => {
  it('počinje s 14 klikera u krugu koji se ne dodiruju', () => {
    const p = nova();
    expect(p.klikeri).toHaveLength(14);
    for (const m of p.klikeri) expect(Math.hypot(m.x - KRUG.x, m.y - KRUG.y) + m.r).toBeLessThan(KRUG.r);
    p.klikeri.forEach((a, i) => p.klikeri.slice(0, i).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.r + b.r)));
  });

  it('ko izbije gađa ponovo, ko promaši prepušta red, i svako gađa s crte', () => {
    const p = nova();
    izbij(p, 2);
    const r = zavrsiUdarac(p);
    expect(r.ponovo).toBe(true);
    expect(r.izbijeni).toHaveLength(2);
    expect(p.rezultat).toEqual([2, 0]);
    p.igraci[0].x = 40; p.igraci[0].y = 100;
    expect(zavrsiUdarac(p).ponovo).toBe(false);
    expect(p.naRedu).toBe(1);
    expect(p.igraci[0].van).toBe(true);
    expect(p.igraci[1]).toMatchObject({ van: false, x: KRUG.x, y: CRTA_Y });
    expect(p).toMatchObject({ niz: 0, najduzi: [2, 0], udaraca: 2 });
  });

  it('sedam je pobjeda, i kad zadnji udarac izbije više', () => {
    const p = nova();
    izbij(p, 6);
    zavrsiUdarac(p);
    expect(p.pobjednik).toBeNull();
    izbij(p, 3);
    expect(zavrsiUdarac(p).ponovo).toBe(false);
    expect(p).toMatchObject({ pobjednik: 0, rezultat: [9, 0], najduzi: [9, 0] });
  });

  it('kliker se ne može pomjeriti izvan crte', () => {
    const p = nova();
    udari(p, { dx: 0, dy: -1, jacina: 1 }, 5000);
    expect(p.igraci[0].x).toBe(CRTA_DO);
  });

  it('zapis se vrati isti, i udarac poslije njega ima isti ishod', () => {
    const p = nova();
    izbij(p, 1);
    zavrsiUdarac(p);
    const q = izZapisa(JSON.parse(JSON.stringify(uZapis(p))))!;
    expect(q).toEqual(p);
    for (const x of [p, q]) { udari(x, { dx: 0.1, dy: -0.99, jacina: 0.9 }, 180); doKraja(tijela(x), TEREN); zavrsiUdarac(x); }
    expect(q).toEqual(p);
  });

  it('pokvaren ili završen zapis se ne nastavlja', () => {
    const z = () => JSON.parse(JSON.stringify(uZapis(nova())));
    expect(izZapisa(z())).not.toBeNull();
    for (const kvar of [null, 5, {}, { ...z(), v: 2 }, { ...z(), k: [] }, { ...z(), red: 2 }, { ...z(), i: [null, null] }, { ...z(), red: 1 }]) expect(izZapisa(kvar)).toBeNull();
    const daleko = z();
    daleko.k[0][0] = 9999;
    expect(izZapisa(daleko)).toBeNull();
    const p = nova();
    izbij(p, 7);
    zavrsiUdarac(p);
    expect(izZapisa(uZapis(p))).toBeNull();
  });
});

describe('udarac', () => {
  it('ide suprotno od povlačenja, a kratko povlačenje je odustajanje', () => {
    expect(odPovlacenja(3, 5)).toBeNull();
    expect(odPovlacenja(0, 142)).toMatchObject({ dy: -1, jacina: 1 });
    expect(odPovlacenja(0, 900)!.jacina).toBe(1);
    const u = odPovlacenja(-30, 40)!;
    expect(u.dx).toBeCloseTo(0.6);
    expect(u.dy).toBeCloseTo(-0.8);
  });
});

describe('protivnik', () => {
  it('uvijek gađa s crte prema krugu i odigra partiju do kraja', () => {
    const p = odigraj(nova(), 'lako', 'lako', new Rng(3));
    expect(p.pobjednik).not.toBeNull();
    expect(p.udaraca).toBeGreaterThan(5);
  });

  it('teži protivnik češće pobjeđuje, a prvi na redu nema veliku prednost', () => {
    let teski = 0, prvi = 0;
    const N = 60;
    for (let i = 0; i < N; i++) {
      const rng = new Rng(i * 7919 + 1), p = odigraj(novaPartija([0], 0, 0, i % 2 ? 1 : 0), 'lako', 'srednje', rng);
      if (p.pobjednik === 1) teski++;
      if (p.pobjednik === i % 2) prvi++;
    }
    expect(teski / N).toBeGreaterThan(0.7);
    expect(prvi / N).toBeGreaterThan(0.35);
    expect(prvi / N).toBeLessThan(0.65);
  });
});

describe('bodovi', () => {
  const kraj = (rez: [number, number], naj = 3): Partija => ({ ...nova(), rezultat: rez, najduzi: [naj, 0], pobjednik: rez[0] >= CILJ ? 0 : 1 });

  it('pobjeda je uvijek iznad granice, poraz uvijek ispod', () => {
    expect(bodoviPobjede(kraj([7, 6], 1), 'lako')).toBeGreaterThanOrEqual(POBJEDA);
    expect(bodoviPoraza(kraj([6, 7]), 'tesko')).toBeLessThan(POBJEDA);
  });

  it('niz sabira pobjede, a poraz ga prekida', () => {
    const p = kraj([7, 4]), prva = poslijePartije(PRAZNA, p, 'lako');
    expect(prva).toEqual({ serija: { pobjeda: 1, bodovi: 1450 }, rezultat: 1450 });
    expect(poslijePartije(prva.serija, p, 'tesko')).toEqual({ serija: { pobjeda: 2, bodovi: 1450 + 2900 }, rezultat: 4350 });
    expect(poslijePartije(prva.serija, kraj([5, 7]), 'srednje')).toEqual({ serija: PRAZNA, rezultat: 375 });
  });
});
