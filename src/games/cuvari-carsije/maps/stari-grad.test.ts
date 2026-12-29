import { describe, expect, it } from 'vitest';
import { doPuta, mozeToranj, naEkranu } from './tlo';
import { ucitajMapu } from './index';
import type { Mapa, Tacka } from './types';

const sredina = (p: Tacka[]): Tacka => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
const povrsina = (p: Tacka[]) => Math.abs(p.reduce((s, [x, z], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * z; }, 0)) / 2;
const zgrada = (m: Mapa, vrsta: string) => m.zgrade.find((b) => b.vrsta === vrsta)!;

describe('mape Starog grada', () => {
  it('Bezistan: put prolazi cijelim bezistanom, a uz zid ima mjesta za toranj koji doseže unutra', async () => {
    const m = await ucitajMapu('bezistan'), [put] = m.putevi, [[od, doo]] = put.natkriveno!;
    expect(m.pravila).toEqual(['natkriveno']);
    expect(put.natkriveno).toHaveLength(1);
    // pravi Gazi Husrev-begov bezistan je dug oko 109 m
    expect(doo - od).toBeGreaterThan(95);
    expect(doo - od).toBeLessThan(115);
    // toranj ispod krova gađa do 18 m, pa mu treba mjesto odmah uz zid
    let duz = 0, blizu = 0;
    put.tacke.forEach(([x, z], i) => {
      if (i) duz += Math.hypot(x - put.tacke[i - 1][0], z - put.tacke[i - 1][1]);
      if (duz > od && duz < doo && [13, 14, 15].some((d) => mozeToranj(m, x, z + d) || mozeToranj(m, x, z - d))) blizu++;
    });
    expect(blizu).toBeGreaterThan(30);
    expect(povrsina(zgrada(m, 'sahat-kula').p)).toBeGreaterThan(10);
    expect(m.zgrade.some((b) => b.vrsta === 'mosque')).toBe(true);
  });

  it('Vijećnica: zgrada je ostala na mapi, a put je obilazi i prelazi Šeher-ćehajinu ćupriju', async () => {
    const m = await ucitajMapu('vijecnica'), v = zgrada(m, 'vijecnica'), s = sredina(v.p);
    expect(m.pravila).toEqual(['tijesno']);
    expect(naEkranu(m, ...s)).toBe(true);
    expect(povrsina(v.p)).toBeGreaterThan(1200);
    expect(doPuta(m, ...s)).toBeLessThan(45);
    expect(m.putevi[0].mostovi).toHaveLength(1);
  });

  it('Drvenija: put prelazi most, račva se na dva približno jednaka kraka i spoji prije izlaza', async () => {
    const m = await ucitajMapu('drvenija'), [a, b] = m.putevi;
    expect(m.pravila).toEqual(['racvanje']);
    expect(m.putevi).toHaveLength(2);
    expect(a.tacke[0]).toEqual(b.tacke[0]);
    expect(a.tacke.at(-1)).toEqual(b.tacke.at(-1));
    for (const p of m.putevi) {
      expect(p.mostovi).toHaveLength(1);
      expect(p.racva![1] - p.racva![0]).toBeGreaterThan(80);
    }
    const [la, lb] = [a, b].map((p) => p.racva![1] - p.racva![0]);
    expect(Math.abs(la - lb)).toBeLessThan(15);
  });
});
