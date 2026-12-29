import { describe, expect, it } from 'vitest';
import { talas } from '../data/talasi';
import { TEZINE_PODACI } from '../data/tornjevi';
import { ucitajMapu } from '../maps';
import type { Mapa } from '../maps/types';
import { DT, dodajProtivnika, korak, novaIgra, pustiTalas, upotrijebi } from './igra';
import { POD_KROVOM_R, izaberiMete, zaklonjen } from './mete';
import { doKrova, podKrovom, polozaj, stazeMape } from './put';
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

  it('udaljenost od krova: za krug od 18 m koji se pokaže uz toranj', () => {
    const q = polozaj(stazeMape(M)[0], KROV[0] + 20);
    expect(doKrova(stazeMape(M), q.x, q.z)).toBeLessThan(3);
    expect(doKrova(stazeMape(M), q.x + 200, q.z)).toBeGreaterThan(POD_KROVOM_R);
    expect(doKrova(stazeMape(B), q.x, q.z)).toBe(Infinity);
  });
});

describe('pravilo „Račvanje“', () => {
  const uDrveniji = async () => ucitajMapu('drvenija');

  it('protivnici idu naizmjenično jednim pa drugim krakom, a boss dužim', async () => {
    const m = await uDrveniji(), st = novaIgra(m, 'lako', { seed: 3 }), putevi = new Map<number, number>();
    const staze = stazeMape(m), duzi = staze[0].kraj - staze[0].pocetak >= staze[1].kraj - staze[1].pocetak ? 0 : 1;
    st.zivoti = TEZINE_PODACI.lako.zivoti * 100;
    st.talas = 19; // sljedeći, 20. talas ima bossa
    pustiTalas(st);
    let boss = -1;
    for (let i = 0; i < 60 * 15; i++) for (const e of korak(st)) if (e.t === 'pojavio') {
      const p = st.protivnici.find((q) => q.id === e.id)!;
      putevi.set(p.put, (putevi.get(p.put) ?? 0) + 1);
      if (p.vrsta === 'komandir') boss = p.put;
    }
    expect(boss).toBe(duzi);
    expect(Math.abs(putevi.get(0)! - putevi.get(1)!)).toBeLessThanOrEqual(3);
  });

  it('van račve su oba puta na istom mjestu, a u njoj su razmaknuti', async () => {
    const m = await uDrveniji(), [a, b] = stazeMape(m), [ra, rb] = m.putevi.map((p) => p.racva!);
    const razmak = (sa: number, sb: number) => { const p = polozaj(a, sa), q = polozaj(b, sb); return Math.hypot(p.x - q.x, p.z - q.z); };
    for (const s of [a.pocetak, ra[0] - 5]) expect(razmak(s, s)).toBeLessThan(1);
    for (const doKraja of [0, a.kraj - ra[1] - 5]) expect(razmak(a.kraj - doKraja, b.kraj - doKraja)).toBeLessThan(1);
    expect(razmak((ra[0] + ra[1]) / 2, (rb[0] + rb[1]) / 2)).toBeGreaterThan(40);
  });

  it('sofra na zajedničkom dijelu hrani one s oba puta', async () => {
    const m = await uDrveniji(), st = uTalasu(m), s = m.putevi[0].jezgro[0] + 40;
    const q = polozaj(stazeMape(m)[0], s), par = [0, 1].map((put) => dodajProtivnika(st, 'patrola', put, s));
    Object.assign(toranj(st, 'nana', 0, [2, 4]), { x: q.x, z: q.z });
    expect(upotrijebi(st, 'sofra').ok).toBe(true);
    korak(st);
    expect(par.map((p) => p.jede > 0)).toEqual([true, true]);
  });
});
