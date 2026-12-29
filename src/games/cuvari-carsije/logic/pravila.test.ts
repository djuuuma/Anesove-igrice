import { describe, expect, it } from 'vitest';
import { talas } from '../data/talasi';
import { ucitajMapu } from '../maps';
import type { Mapa } from '../maps/types';
import { DT, dodajProtivnika, korak, novaIgra, pustiTalas } from './igra';
import { POD_KROVOM_R, izaberiMete, zaklonjen } from './mete';
import { podKrovom, polozaj, stazeMape } from './put';
import type { Dogadjaj, Protivnik, Stanje, Toranj, VrstaProtivnika, VrstaTornja } from './types';

/**
 * Pravila mapa (prošireni plan §3). „Natkriveno“ se provjerava na Baščaršiji kojoj je dio puta stavljen
 * pod krov, da test ne zavisi od rute nove mape.
 */
const B = await ucitajMapu('bascarsija');
const J0 = B.putevi[0].jezgro[0];
const KROV: [number, number] = [J0 + 60, J0 + 110];
const M: Mapa = { ...B, putevi: [{ ...B.putevi[0], natkriveno: [KROV] }] };
const SREDINA = 85;

/** Usred talasa 1 u kojem su svi već izašli, pa su na putu samo protivnici iz testa. */
function uTalasu(m: Mapa): Stanje {
  const st = novaIgra(m, 'srednje', { seed: 7 });
  pustiTalas(st);
  st.izaslo = talas(m.cetvrt, 1).grupe.map((g) => g.broj);
  return st;
}

/** Toranj na `d` metara od tačke puta s (bez provjere mjesta i novca). */
function toranj(st: Stanje, vrsta: VrstaTornja, d: number, grane: [number, number] = [0, 0], s = SREDINA): Toranj {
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

const tikovi = (st: Stanje, n: number): Dogadjaj[] => Array.from({ length: n }, () => korak(st)).flat();

describe('pravilo „Natkriveno“', () => {
  it('krov važi samo na zapisanom dijelu puta', () => {
    const [st] = stazeMape(M);
    expect([KROV[0] - 1, KROV[0], KROV[1], KROV[1] + 1].map((s) => podKrovom(st, s))).toEqual([false, true, true, false]);
    expect(podKrovom(stazeMape(B)[0], KROV[0] + 5)).toBe(false);
  });

  it('protivnika na zemlji ispod krova gađa samo toranj bliži od 18 m', () => {
    for (const [d, gadja] of [[POD_KROVOM_R - 1, true], [POD_KROVOM_R + 1, false]] as const) {
      const st = uTalasu(M), t = toranj(st, 'cevabdzija', d), p = stoji(st, 'patrola');
      expect(zaklonjen(st, p, t.x, t.z)).toBe(!gadja);
      expect(izaberiMete(st, t)).toEqual(gadja ? [p] : []);
      tikovi(st, 120);
      expect(p.hp < 1000).toBe(gadja);
    }
    // isti toranj bez krova dohvati i dalje
    const st = uTalasu(B), t = toranj(st, 'cevabdzija', POD_KROVOM_R + 1), p = stoji(st, 'patrola');
    expect(izaberiMete(st, t)).toEqual([p]);
  });

  it('letjelice idu iznad krova i gađaju se normalno', () => {
    const st = uTalasu(M), t = toranj(st, 'cevabdzija', 24), dron = stoji(st, 'dron');
    stoji(st, 'patrola');
    expect(izaberiMete(st, t, 5)).toEqual([dron]);
  });

  it('izvan krova se i na toj mapi gađa punim dometom', () => {
    const st = uTalasu(M), t = toranj(st, 'cevabdzija', 24, [0, 0], 30), p = stoji(st, 'patrola', 30);
    expect(izaberiMete(st, t)).toEqual([p]);
  });

  it('projektil koji leti pravo ne pogađa ispod krova ako je toranj daleko', () => {
    // Ćevabdžija sa šišem (probija) gađa letjelicu; ko je ispod krova na istoj liniji ostane čitav
    const pogodjen = (m: Mapa) => {
      const st = uTalasu(m), dron = stoji(st, 'dron'), p = stoji(st, 'patrola');
      toranj(st, 'cevabdzija', 24, [2, 0]);
      tikovi(st, Math.ceil(3 / DT));
      expect(dron.hp).toBeLessThan(1000);
      return p.hp < 1000;
    };
    expect(pogodjen(B)).toBe(true);
    expect(pogodjen(M)).toBe(false);
  });
});
