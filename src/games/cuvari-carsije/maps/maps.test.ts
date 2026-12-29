import { describe, expect, it } from 'vitest';
import { CETVRTI } from './cetvrti';
import { POPIS, opisMape, ucitajMapu, ucitajSveMape } from './index';
import { TORANJ_R, doPuta, duzina, mozeToranj, naEkranu } from './tlo';
import type { Mapa, Tacka } from './types';

const inPoly = (x: number, z: number, p: Tacka[]) => {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, zi] = p[i], [xj, zj] = p[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
};

/** Mjesta za toranj uz put (do 28 m od puta), bez preklapanja, kao u skripti za mape. */
function mjestaZaToranj(m: Mapa): number {
  const s = m.slobodno, mjesta: Tacka[] = [];
  for (let j = 0; j < s.visina; j++) {
    for (let i = 0; i < s.sirina; i++) {
      const x = s.x0 + (i + 0.5) * s.korak, z = s.z0 + (j + 0.5) * s.korak;
      if (doPuta(m, x, z) > 28 || !mozeToranj(m, x, z)) continue;
      if (mjesta.every(([a, b]) => Math.hypot(a - x, b - z) >= TORANJ_R * 2)) mjesta.push([x, z]);
    }
  }
  return mjesta.length;
}

const MAPE = await ucitajSveMape();

describe('mape Čuvara čaršije', () => {
  it('svaka četvrt ima tri mape, redom otključavanja', () => {
    expect(POPIS.map((m) => m.id)).toEqual(['bascarsija', 'ferhadija', 'obala', 'bezistan', 'vijecnica', 'drvenija']);
    for (const c of CETVRTI) expect(POPIS.filter((m) => m.cetvrt === c.id)).toHaveLength(3);
    expect(opisMape('obala')?.naziv).toBe('Obala Miljacke');
    expect(opisMape('nema')).toBeUndefined();
  });

  it('popis za meni se slaže s mapama, a mapa se učita jednom', async () => {
    for (const { ucitaj: _, ...o } of POPIS) expect(await ucitajMapu(o.id)).toMatchObject(o);
    expect(ucitajMapu('obala')).toBe(ucitajMapu('obala'));
    await expect(ucitajMapu('nema')).rejects.toThrow('nema mape');
  });

  for (const m of MAPE) {
    describe(m.naziv, () => {
      it('navodi OpenStreetMap kao izvor (ODbL)', () => {
        expect(m.izvor).toMatch(/OpenStreetMap/);
        expect(m.izvor).toMatch(/ODbL/);
      });

      it('vidljivi dio stane na uspravan ekran', () => {
        const w = m.vidljivo.maxx - m.vidljivo.minx, h = m.vidljivo.maxz - m.vidljivo.minz;
        expect(w).toBeLessThanOrEqual(130);
        expect(h).toBeLessThanOrEqual(175);
        expect(w).toBeLessThan(h);
        expect(Math.hypot(...m.sjever)).toBeCloseTo(1, 1);
      });

      it('svaki put je neprekinut, počinje i završava van ekrana', () => {
        for (const p of m.putevi) {
          for (let i = 1; i < p.tacke.length; i++) {
            expect(Math.hypot(p.tacke[i][0] - p.tacke[i - 1][0], p.tacke[i][1] - p.tacke[i - 1][1])).toBeLessThanOrEqual(6);
          }
          expect(naEkranu(m, ...p.tacke[0])).toBe(false);
          expect(naEkranu(m, ...p.tacke[p.tacke.length - 1])).toBe(false);
          const [od, doo] = p.jezgro;
          expect(od).toBeGreaterThan(0);
          expect(doo).toBeLessThan(duzina(p.tacke));
          expect(doo - od).toBeGreaterThan(100);
        }
        const vidljivo = m.putevi.reduce((s, p) => s + p.jezgro[1] - p.jezgro[0], 0);
        expect(vidljivo).toBeGreaterThan(300);
      });

      it('nijedna zgrada ne stoji na putu', () => {
        for (const p of m.putevi) {
          for (const [x, z] of p.tacke) if (naEkranu(m, x, z)) expect(m.zgrade.some((b) => inPoly(x, z, b.p))).toBe(false);
        }
      });

      it('mreža slobodnog tla je cijela i put nije slobodno tlo', () => {
        const s = m.slobodno;
        expect(s.redovi).toHaveLength(s.visina);
        for (const r of s.redovi) expect(r).toMatch(new RegExp(`^[.#]{${s.sirina}}$`));
        for (const p of m.putevi) {
          for (const [x, z] of p.tacke) {
            if (!naEkranu(m, x, z)) continue;
            const i = Math.floor((x - s.x0) / s.korak), j = Math.floor((z - s.z0) / s.korak);
            if (j >= 0 && j < s.visina && i >= 0 && i < s.sirina) expect(s.redovi[j][i]).toBe('#');
          }
        }
      });

      it('ima bar 14 mjesta za toranj uz put', () => {
        expect(mjestaZaToranj(m)).toBeGreaterThanOrEqual(14);
      });
    });
  }

  it('Ferhadija: dva ulaza, isti izlaz', async () => {
    const m = await ucitajMapu('ferhadija');
    expect(m.pravila).toEqual(['dva-ulaza']);
    expect(m.putevi).toHaveLength(2);
    const [a, b] = m.putevi.map((p) => p.tacke[p.tacke.length - 1]);
    expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(1);
    expect(Math.hypot(m.putevi[0].tacke[0][0] - m.putevi[1].tacke[0][0], m.putevi[0].tacke[0][1] - m.putevi[1].tacke[0][1])).toBeGreaterThan(30);
  });

  it('Obala Miljacke: put dvaput prelazi rijeku, oba puta mostom', async () => {
    const m = await ucitajMapu('obala');
    expect(m.pravila).toEqual(['rijeka']);
    expect(m.rijeka.length).toBeGreaterThan(0);
    const mostovi = m.putevi.flatMap((p) => p.mostovi);
    expect(mostovi.length).toBeGreaterThanOrEqual(2);
    for (const [od, doo] of mostovi) {
      expect(doo - od).toBeGreaterThan(m.sirinaRijeke * 0.8);
      expect(doo - od).toBeLessThan(60);
    }
  });

  it('Baščaršija: Sebilj stoji na svom mjestu, van puta', async () => {
    const m = await ucitajMapu('bascarsija');
    const s = m.znamenitosti.find((z) => z.k === 'sebilj')!;
    expect(doPuta(m, s.x, s.z)).toBeGreaterThan(m.sirinaPuta / 2 + s.r - 0.1);
    expect(mozeToranj(m, s.x, s.z, 2)).toBe(false);
  });
});
