import { describe, expect, it } from 'vitest';
import { brojTalasaZadatka, mapaZadatka, talasPartije, type Zadatak } from '../logic/zadaci';
import type { Grupa } from '../logic/types';
import { ucitajSveMape } from '../maps';
import { PROTIVNICI } from './protivnici';
import { ZADNJI_TALAS, trajanjeIzlaska } from './talasi';
import { ZADACI, zadaciMape } from './zadaci';

const MAPE = await ucitajSveMape();
const mapa = (z: Zadatak) => mapaZadatka(MAPE.find((m) => m.id === z.mapa)!, z);
const talasi = (z: Zadatak) => Array.from({ length: brojTalasaZadatka(z) }, (_, i) => talasPartije({ mapa: mapa(z), zadatak: z }, i + 1));
const grupe = (z: Zadatak): Grupa[] => talasi(z).flatMap((t) => t.grupe);
const naj = (k: string) => { const [m, id] = k.split('/'); return ZADACI.find((z) => z.mapa === m && z.id === id)!; };

describe('zadaci', () => {
  it('svaka mapa ima tri, s različitim id-om koji baza prima', () => {
    for (const m of MAPE) {
      const ids = zadaciMape(m.id).map((z) => z.id);
      expect(ids).toHaveLength(3);
      expect(new Set(ids).size).toBe(3);
      for (const id of ids) expect(id).toMatch(/^[a-z][a-z0-9-]{1,30}$/);
    }
    expect(ZADACI.every((z) => MAPE.some((m) => m.id === z.mapa))).toBe(true);
  });

  it.each(ZADACI.map((z) => [`${z.mapa}/${z.id}`, z] as const))('%s: kratak je, a početni novac kupuje bar jedan toranj', (_, z) => {
    const n = brojTalasaZadatka(z), t = talasi(z);
    expect(n).toBeGreaterThanOrEqual(5);
    expect(n).toBeLessThanOrEqual(15);
    if (!Array.isArray(z.talasi)) expect((z.talasi as { od: number }).od + n - 1).toBeLessThanOrEqual(ZADNJI_TALAS);
    for (const x of t) expect(x.grupe.length).toBeGreaterThan(0);
    // samo izlazak; s hodom do kraja puta i gradnjom je to na ×2 oko 4–7 minuta
    const min = t.reduce((s, x) => s + trajanjeIzlaska(x), 0) / 60;
    expect(min).toBeGreaterThan(1);
    expect(min).toBeLessThan(9);
    expect(new Set(z.tornjevi).size).toBe(z.tornjevi.length);
    expect(z.opis.length).toBeLessThan(110);
  });

  it('talasi su onakvi kako opis kaže', () => {
    expect(grupe(naj('bascarsija/roj')).every((g) => PROTIVNICI[g.vrsta].leti)).toBe(true);
    // nana ne stiže leteće, ne vidi civile i ne može ništa štitu
    expect(grupe(naj('bascarsija/nane')).every((g) => { const p = PROTIVNICI[g.vrsta]; return !p.leti && !p.nevidljiv && !g.civil && p.steta?.udarac !== 0; })).toBe(true);
    // golub je udarac od 1, pa ne može ništa ni štitu ni oklopu
    expect(grupe(naj('bezistan/golubari')).every((g) => { const p = PROTIVNICI[g.vrsta]; return !p.oklop && p.steta?.udarac !== 0; })).toBe(true);
    expect(grupe(naj('drvenija/tajna')).every((g) => g.civil || PROTIVNICI[g.vrsta].nevidljiv)).toBe(true);
    const boss = (k: string) => talasi(naj(k)).map((t) => t.grupe.filter((g) => PROTIVNICI[g.vrsta].boss).map((g) => `${g.vrsta} ${g.broj}`).join());
    expect(boss('obala/komandiri')).toEqual(['', '', '', '', 'komandir 2']);
    expect(boss('vijecnica/ministar')).toEqual(['', '', '', '', 'kolona 1']);
  });
});
