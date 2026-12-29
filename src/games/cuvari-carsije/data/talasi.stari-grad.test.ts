import { describe, expect, it } from 'vitest';
import { zastoStaje } from '../logic/tempo';
import type { Cetvrt } from '../maps/cetvrti';
import type { Dodaci, VrstaProtivnika } from '../logic/types';
import { PROTIVNICI } from './protivnici';
import { ZADNJI_TALAS, prviDodaci, prviTalasi, sastavTalasa, talas, talasSBossom } from './talasi';
import { TEZINE_PODACI } from './tornjevi';

const SVI = Array.from({ length: ZADNJI_TALAS }, (_, i) => i + 1);

/** Zdravlje i KM jednog protivnika, zajedno s onima koje pusti kad padne; `izbacuje` računa po 5 izbačenih. */
function vrijedi(vrsta: VrstaProtivnika, d: Dodaci = {}): { hp: number; km: number } {
  const p = PROTIVNICI[vrsta], k = d.oprema ? 2 : 1, z = { hp: p.hp * k, km: p.km * k };
  for (const x of [...(p.naPadu ?? []), ...(p.izbacuje ? [{ vrsta: p.izbacuje.vrsta, broj: 5 }] : [])]) {
    const y = vrijedi(x.vrsta, d);
    z.hp += y.hp * x.broj;
    z.km += y.km * x.broj;
  }
  return z;
}
const zbir = (c: Cetvrt, n: number) => talas(c, n).grupe.reduce((z, x) => {
  const y = vrijedi(x.vrsta, x);
  return { hp: z.hp + y.hp * x.broj, km: z.km + y.km * x.broj };
}, { hp: 0, km: 0 });

describe('talasi Starog grada', () => {
  it('ima svoj spisak, a grupe su ispravne', () => {
    for (const n of SVI) {
      const t = talas('stari-grad', n);
      expect(t.grupe.length).toBeGreaterThan(0);
      for (const x of t.grupe) {
        expect(x.broj).toBeGreaterThan(0);
        expect(Number.isInteger(x.broj)).toBe(true);
        expect(x.razmak).toBeGreaterThan(0);
        expect(x.od).toBeGreaterThanOrEqual(0);
      }
      if (n > 3) expect(t.grupe).not.toEqual(talas('carsija', n).grupe);
    }
  });

  it('zadnji talas svake težine ima Velikog pauka, i pred njim „Sam pusti talase“ stane', () => {
    for (const { talasa } of Object.values(TEZINE_PODACI)) {
      expect(sastavTalasa('stari-grad', talasa)[0].vrsta).toBe('veliki-pauk');
      expect(zastoStaje('stari-grad', talasa, 0)).toBe('boss');
    }
    expect(SVI.filter((n) => talasSBossom(talas('stari-grad', n)))).toEqual([20, 30, 40, 50]);
  });

  it('nov protivnik ili dodatak dođe bar svakih 5 talasa do 30., i to ne oboje u istom', () => {
    const vrste = Object.values(prviTalasi('stari-grad')), dodaci = Object.values(prviDodaci('stari-grad'));
    const novo = [...new Set([...vrste, ...dodaci])].filter((n) => n <= 30).sort((a, b) => a - b);
    expect(novo[0]).toBe(1);
    expect(novo.at(-1)).toBe(30);
    for (let i = 1; i < novo.length; i++) expect(novo[i] - novo[i - 1], `poslije talasa ${novo[i - 1]}`).toBeLessThanOrEqual(5);
    for (const n of dodaci) expect(vrste).not.toContain(n);
  });

  it('tematski talasi imaju ime, i od 5 uzastopnih talasa je bar jedan poseban', () => {
    const imena = SVI.map((n) => talas('stari-grad', n).naziv);
    expect(new Set(imena.filter(Boolean))).toEqual(new Set(['Smjena', 'Roj', 'Tajna služba', 'Parada']));
    for (let n = 1; n + 4 <= ZADNJI_TALAS; n++) {
      expect(SVI.slice(n - 1, n + 4).some((k) => imena[k - 1] || talasSBossom(talas('stari-grad', k))), `od ${n}`).toBe(true);
    }
    expect(SVI.some((n) => talas('carsija', n).naziv)).toBe(false);
  });

  it('teme su ono što im ime kaže', () => {
    for (const n of SVI) {
      const { naziv, grupe } = talas('stari-grad', n), vrste = new Set(grupe.map((x) => x.vrsta));
      if (naziv === 'Smjena') expect([...vrste]).toEqual(['patrola']);
      if (naziv === 'Roj') expect(grupe.every((x) => PROTIVNICI[x.vrsta].leti)).toBe(true);
      if (naziv === 'Tajna služba') expect(grupe.every((x) => x.civil || PROTIVNICI[x.vrsta].nevidljiv)).toBe(true);
      if (naziv === 'Parada') expect(vrste.size).toBeGreaterThanOrEqual(7);
    }
  });

  it('nijedan talas nema više zdravlja od Čaršijinog, a zarada ostaje blizu', () => {
    const km = { c: 0, s: 0 };
    for (const n of SVI) {
      const c = zbir('carsija', n), s = zbir('stari-grad', n);
      expect(s.hp, `talas ${n}`).toBeLessThanOrEqual(c.hp);
      km.c += c.km;
      km.s += s.km;
      // ko manje obori, manje i zaradi: ni previše (nove mape bi bile lakše) ni premalo
      expect(km.s / km.c, `zarada do talasa ${n}`).toBeLessThanOrEqual(1.05);
      expect(km.s / km.c, `zarada do talasa ${n}`).toBeGreaterThanOrEqual(n <= 30 ? 0.83 : 0.7);
    }
  });

  it('Slobodna igra ponavlja zadnjih 10 talasa ove četvrti, sve jače, zajedno s imenom', () => {
    const t = talas('stari-grad', 53);
    expect(t).toEqual({ grupe: talas('stari-grad', 43).grupe, hpMnozilac: 1 + 0.12 * 3, naziv: 'Parada' });
    expect(sastavTalasa('stari-grad', 60)[0]).toMatchObject({ vrsta: 'veliki-pauk', broj: 2, oprema: true });
  });
});
