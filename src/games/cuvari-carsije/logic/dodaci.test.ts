import { describe, expect, it } from 'vitest';
import { OBNOVA_TERMOSICE, PROTIVNICI, zdravljeSloja } from '../data/protivnici';
import { talas } from '../data/talasi';
import { ucitajMapu } from '../maps';
import { DT, PREKID_OBNOVE, dodajProtivnika, korak, nanesiStetu, novaIgra, pustiTalas } from './igra';
import { izaberiMete, nevidljiv } from './mete';
import { polozaj, stazeMape } from './put';
import type { Dodaci, Stanje, Toranj, VrstaProtivnika, VrstaTornja } from './types';

/** Dodaci „U civilu“ i „S termosicom“ (prošireni plan §5). */
const M = await ucitajMapu('bascarsija');
const J0 = M.putevi[0].jezgro[0];

/** Usred talasa 1 u kojem su svi već izašli, pa su na putu samo protivnici iz testa. */
function uTalasu(): Stanje {
  const st = novaIgra(M, 'srednje', { seed: 7 });
  pustiTalas(st);
  st.izaslo = talas(M.cetvrt, 1).grupe.map((g) => g.broj);
  return st;
}
const stani = (st: Stanje, vrsta: VrstaProtivnika, d: Dodaci, s = 60) => {
  const p = dodajProtivnika(st, vrsta, 0, J0 + s, d);
  p.brzina = 0;
  return p;
};
function toranj(st: Stanje, vrsta: VrstaTornja, grane: [number, number] = [0, 0], s = 60): Toranj {
  const q = polozaj(stazeMape(M)[0], J0 + s);
  const t: Toranj = {
    id: st.sljedeciId++, vrsta, x: q.x + 10, z: q.z, meta: 'prvi', punjenje: 0, omamljen: 0,
    ugao: 0, ulozeno: 0, pobijedio: 0, grane, dodatni: {}, ciklus: 0, sposobnost: 0, kasa: 0,
  };
  st.tornjevi.push(t);
  return t;
}
const sekundi = (st: Stanje, s: number) => { for (let i = 0; i < Math.round(s / DT); i++) korak(st); };

describe('dodatak „U civilu“', () => {
  it('ne vidi ga običan toranj, dok ga Golubije oko ne otkrije', () => {
    const st = uTalasu(), t = toranj(st, 'cevabdzija'), p = stani(st, 'marica', { civil: true });
    expect(nevidljiv(p)).toBe(true);
    expect(izaberiMete(st, t)).toEqual([]);
    sekundi(st, 2);
    expect(p.hp).toBe(p.maxHp);
    // „Golubije oko“ (grana A, 2. korak) ga otkrije i ostalima
    toranj(st, 'golubar', [2, 0]);
    sekundi(st, 2);
    expect(p.otkriven).toBe(true);
    expect(izaberiMete(st, t)).toContain(p);
    expect(p.hp).toBeLessThan(p.maxHp);
  });

  it('otkriju ga i Harmonikaševi „Rasplakani“', () => {
    const st = uTalasu(), t = toranj(st, 'cevabdzija'), p = stani(st, 'marica', { civil: true });
    toranj(st, 'harmonikas', [3, 0]);
    sekundi(st, 0.1);
    expect(p.otkriven).toBe(true);
    expect(izaberiMete(st, t)).toContain(p);
  });

  it('ko nije u civilu, vidi se kao i prije, a SIPA je nevidljiva i bez dodatka', () => {
    const st = uTalasu();
    expect(nevidljiv(stani(st, 'patrola', {}))).toBe(false);
    expect(nevidljiv(stani(st, 'sipa', {}))).toBe(true);
  });
});

describe('dodatak „S termosicom“', () => {
  it('obnavlja 5 % svog zdravlja u sekundi, najviše do punog', () => {
    const st = uTalasu(), p = stani(st, 'marica', { termosica: true });
    p.hp = p.maxHp / 2;
    sekundi(st, 2);
    expect(p.hp).toBeCloseTo(p.maxHp * (0.5 + 2 * OBNOVA_TERMOSICE), 5);
    sekundi(st, 20);
    expect(p.hp).toBe(p.maxHp);
  });

  it('vatra je prekine na 3 s, kao i Dežurnom', () => {
    const st = uTalasu(), p = stani(st, 'marica', { termosica: true });
    nanesiStetu(st, p, 30, 'vatra');
    sekundi(st, PREKID_OBNOVE - 0.1);
    expect(p.hp).toBe(p.maxHp - 30);
    sekundi(st, 1);
    expect(p.hp).toBeGreaterThan(p.maxHp - 30);
  });

  it('u krugu „Rasplakanih“ se niko ne obnavlja', () => {
    const st = uTalasu(), p = stani(st, 'marica', { termosica: true });
    toranj(st, 'harmonikas', [3, 0]);
    p.hp = 20;
    sekundi(st, 4);
    expect(p.hp).toBeLessThan(20);
  });

  it('Dežurni bez dodatka se obnavlja isto kao i prije', () => {
    const st = uTalasu(), p = stani(st, 'dezurni', {});
    p.hp = 1;
    sekundi(st, 2);
    expect(p.hp).toBeCloseTo(1 + 2 * PROTIVNICI.dezurni.obnova!, 5);
  });
});

describe('spajanje dodataka', () => {
  const SVE: Dodaci = { oprema: true, civil: true, termosica: true };

  it('svi zajedno na jednom protivniku', () => {
    const p = stani(uTalasu(), 'patrola', SVE);
    expect(p).toMatchObject(SVE);
    expect(p.maxHp).toBe(zdravljeSloja('patrola'));
  });

  it('prelaze do kraja lanca (Pauk) i na one koje usput izbaci (Marica), a oprema spadne prva', () => {
    const st = uTalasu();
    stani(st, 'pauk', SVE);
    const sloj = () => { for (const p of st.protivnici.slice()) nanesiStetu(st, p, p.hp + (PROTIVNICI[p.vrsta].oklop ?? 0), 'udarac'); return st.protivnici.map((p) => p.vrsta); };
    for (const vrste of [['pauk'], ['saobracajac', 'saobracajac'], ['patrola', 'patrola'], ['parking', 'parking']]) {
      expect(sloj()).toEqual(vrste);
      for (const p of st.protivnici) expect(p).toMatchObject({ civil: true, termosica: true, oprema: false });
    }
    expect(sloj()).toEqual([]);

    stani(st, 'marica', { civil: true });
    sekundi(st, PROTIVNICI.marica.izbacuje!.svakih + 0.1);
    const izbacena = st.protivnici.find((p) => p.vrsta === 'patrola')!;
    expect(izbacena.civil).toBe(true);
    expect(izbacena.termosica).toBeUndefined();
    expect(izbacena.oprema).toBe(false);
  });
});
