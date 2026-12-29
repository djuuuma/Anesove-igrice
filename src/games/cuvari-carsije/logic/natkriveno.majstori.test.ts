import { describe, expect, it } from 'vitest';
import { SPOSOBNOSTI } from '../data/nadogradnje';
import { talas } from '../data/talasi';
import { ucitajMapu } from '../maps';
import type { Mapa } from '../maps/types';
import { DT, dodajProtivnika, korak, novaIgra, pustiTalas, upotrijebi } from './igra';
import { POD_KROVOM_R } from './mete';
import { polozaj, stazeMape } from './put';
import type { Protivnik, Stanje, Toranj, VrstaProtivnika, VrstaTornja } from './types';

/** „Natkriveno“ za Kazandžiju i Harmonikaša: Baščaršija kojoj je dio puta stavljen pod krov, pa test ne zavisi od nove mape. */
const B = await ucitajMapu('bascarsija');
const J0 = B.putevi[0].jezgro[0];
const M: Mapa = { ...B, putevi: [{ ...B.putevi[0], natkriveno: [[J0 + 60, J0 + 110]] }] };
const SREDINA = 85, DALEKO = POD_KROVOM_R + 0.9;

function uTalasu(m: Mapa): Stanje {
  const st = novaIgra(m, 'srednje', { seed: 7 });
  pustiTalas(st);
  st.izaslo = talas(m.cetvrt, 1).grupe.map((g) => g.broj);
  return st;
}

function toranj(st: Stanje, vrsta: VrstaTornja, d: number, grane: [number, number], s = SREDINA): Toranj {
  const q = polozaj(stazeMape(M)[0], J0 + s);
  const t: Toranj = {
    id: st.sljedeciId++, vrsta, x: q.x + Math.cos(q.ugao) * d, z: q.z - Math.sin(q.ugao) * d, meta: 'prvi', punjenje: 0, omamljen: 0,
    ugao: 0, ulozeno: 0, pobijedio: 0, grane, dodatni: {}, ciklus: 0, sposobnost: 0, kasa: 0,
  };
  st.tornjevi.push(t);
  return t;
}

function stoji(st: Stanje, vrsta: VrstaProtivnika, s = SREDINA): Protivnik {
  const p = dodajProtivnika(st, vrsta, 0, J0 + s);
  p.hp = p.maxHp = 1000; p.brzina = 0;
  return p;
}
const tikovi = (st: Stanje, sekundi: number) => { for (let i = 0; i < Math.ceil(sekundi / DT); i++) korak(st); };
const pogodjen = (p: Protivnik) => p.hp < p.maxHp;

describe('„Natkriveno“ i novi tornjevi', () => {
  it('Harmonikaševa pjesma se ispod krova čuje samo do 18 m, a letjelice iznad krova je čuju', () => {
    for (const [m, d, cuje] of [[M, POD_KROVOM_R - 1, true], [M, DALEKO, false], [B, DALEKO, true]] as const) {
      const st = uTalasu(m), dron = stoji(st, 'dron'), p = stoji(st, 'patrola');
      toranj(st, 'harmonikas', d, [2, 0]);
      tikovi(st, 6);
      expect(pogodjen(dron)).toBe(true);
      expect(pogodjen(p)).toBe(cuje);
      // ko je ne čuje, ne uspori i ne plače
      expect(p.usporen > 0).toBe(cuje);
    }
  });

  it('Kazandžijina tacna i tacne koje kruže ne pogađaju ispod krova ako je majstor daleko', () => {
    for (const [m, d, stize] of [[M, 6, true], [M, 24, false], [B, 24, true]] as const) {
      const st = uTalasu(m), dron = stoji(st, 'dron'), p = stoji(st, 'patrola');
      toranj(st, 'kazandzija', d, [4, 0]);
      tikovi(st, 6);
      expect(pogodjen(dron)).toBe(true);
      expect(pogodjen(p)).toBe(stize);
    }
  });

  it('tacna se ne odbija ka protivniku kojeg krov zaklanja, nego ka sljedećem', () => {
    // prvi je ispred ulaza pod krov, drugi odmah ispod krova, treći nazad na otvorenom
    const st = uTalasu(M), prvi = stoji(st, 'patrola', 58), ispod = stoji(st, 'patrola', 62), nazad = stoji(st, 'patrola', 50);
    toranj(st, 'kazandzija', 22, [2, 0], 56);
    tikovi(st, 4);
    expect(pogodjen(prvi)).toBe(true);
    expect(pogodjen(nazad)).toBe(true);
    expect(pogodjen(ispod)).toBe(false);
  });

  it('dugmad „Kazan“, „Koncert“ i „Sevdalinka“ rade i ispod krova', () => {
    const jedan = (vrsta: VrstaTornja, grane: [number, number], kod: keyof typeof SPOSOBNOSTI) => {
      const st = uTalasu(M), t = toranj(st, vrsta, 30, grane), p = stoji(st, 'patrola');
      t.punjenje = 1e9;
      expect(upotrijebi(st, kod).ok).toBe(true);
      tikovi(st, 1.5);
      return p;
    };
    expect(jedan('kazandzija', [0, 4], 'kazan').hp).toBe(1000 - SPOSOBNOSTI.kazan.steta);
    expect(jedan('harmonikas', [0, 4], 'koncert').hp).toBe(1000 - SPOSOBNOSTI.koncert.steta);
    expect(jedan('harmonikas', [4, 0], 'sevdalinka').uspori).toBe(SPOSOBNOSTI.sevdalinka.sporije);
  });
});
