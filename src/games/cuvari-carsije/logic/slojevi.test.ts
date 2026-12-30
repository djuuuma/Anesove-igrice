import { describe, expect, it } from 'vitest';
import { SPOSOBNOSTI } from '../data/nadogradnje';
import { PROTIVNICI } from '../data/protivnici';
import { talas } from '../data/talasi';
import { ucitajMapu } from '../maps';
import { DT, LED_IMUN, RAZMAK_SLOJEVA, dodajProtivnika, korak, nanesiStetu, novaIgra, pustiTalas, upotrijebi } from './igra';
import { polozaj, stazeMape } from './put';
import type { Dodaci, Dogadjaj, Protivnik, Stanje, Toranj, VrstaProtivnika, VrstaTornja } from './types';

// Pravila skidanja sloja (docs/plan-cuvari-carsije-slojevi.md §6): šta pređe na onoga ko izađe, a šta ne.

const M = await ucitajMapu('bascarsija');
const J0 = M.putevi[0].jezgro[0];

/** Stanje usred talasa 1 u kojem su svi već izašli, pa su na putu samo protivnici iz testa. */
function uTalasu(): Stanje {
  const st = novaIgra(M, 'srednje', { seed: 7 });
  pustiTalas(st);
  st.izaslo = talas('carsija', 1).grupe.map((g) => g.broj);
  return st;
}

function toranj(st: Stanje, vrsta: VrstaTornja, grane: [number, number] = [0, 0], s = 80, d = 9): Toranj {
  const q = polozaj(stazeMape(M)[0], J0 + s);
  const t: Toranj = {
    id: st.sljedeciId++, vrsta, x: q.x + Math.cos(q.ugao) * d, z: q.z - Math.sin(q.ugao) * d, meta: 'prvi', punjenje: 0, omamljen: 0,
    ugao: 0, ulozeno: 0, pobijedio: 0, grane, dodatni: {}, ciklus: 0, sposobnost: 0, kasa: 0,
  };
  st.tornjevi.push(t);
  return t;
}

const na = (st: Stanje, vrsta: VrstaProtivnika, d: Dodaci = {}, s = 80) => dodajProtivnika(st, vrsta, 0, J0 + s, d);
const oklop = (p: Protivnik) => PROTIVNICI[p.vrsta].oklop ?? 0;
/** Skine tačno ovaj sloj, bez viška. */
const skini = (st: Stanje, p: Protivnik) => nanesiStetu(st, p, p.hp / (PROTIVNICI[p.vrsta].steta?.voda ?? 1) + oklop(p), 'voda');
function tikovi(st: Stanje, n: number): Dogadjaj[] {
  const ev: Dogadjaj[] = [];
  for (let i = 0; i < n; i++) ev.push(...korak(st));
  return ev;
}
const vrste = (st: Stanje) => st.protivnici.map((p) => p.vrsta);

describe('sljedeći sloj', () => {
  it('izađe na mjestu gdje je pao onaj iznad, ostali iza njega, i nikad ispred', () => {
    const st = uTalasu(), p = na(st, 'dzip');
    const ev = skini(st, p);
    expect(vrste(st)).toEqual(['specijalci', 'specijalci']);
    expect(st.protivnici.map((q) => q.s)).toEqual([p.s, p.s - RAZMAK_SLOJEVA]);
    expect(ev).toContainEqual(expect.objectContaining({ t: 'pao', id: p.id, sloj: true }));
    expect(ev.filter((e) => e.t === 'pojavio')).toEqual(st.protivnici.map((q) => ({ t: 'pojavio', id: q.id, iz: p.id })));
  });

  it('na samom početku puta se ne pojavi prije početka', () => {
    const st = uTalasu(), pocetak = stazeMape(M)[0].pocetak;
    skini(st, dodajProtivnika(st, 'dzip', 0, pocetak));
    expect(st.protivnici.map((q) => q.s)).toEqual([pocetak, pocetak]);
  });

  it('ko nema nikoga ispod, padne bez sloja', () => {
    const st = uTalasu();
    expect(skini(st, na(st, 'parking'))).toContainEqual(expect.objectContaining({ t: 'pao', sloj: false }));
    expect(st.protivnici).toEqual([]);
  });

  it('talas traje dok ima ijednog sloja', () => {
    const st = uTalasu();
    skini(st, na(st, 'pauk'));
    korak(st);
    expect(st.faza).toBe('talas');
    while (st.protivnici.length) skini(st, st.protivnici[0]);
    korak(st);
    expect(st.faza).toBe('priprema');
  });
});

describe('višak štete', () => {
  it('pređe na prvog koji izađe, pa ostatak na sljedećeg; ne gubi se i ne umnožava', () => {
    const st = uTalasu(), p = na(st, 'dzip');
    // voda: Specijalci od nje gube dvostruko, a višak se računa bez toga
    nanesiStetu(st, p, p.hp + 3, 'voda');
    const [a, b] = st.protivnici.filter((q) => q.vrsta === 'specijalci');
    expect([a.maxHp - a.hp, b.maxHp - b.hp]).toEqual([6, 0]);

    const st2 = uTalasu(), p2 = na(st2, 'dzip'), h = PROTIVNICI.specijalci.hp;
    const ev = nanesiStetu(st2, p2, p2.maxHp + h / 2 + 1, 'voda');
    expect(ev.filter((e) => e.t === 'pao').map((e) => (e as { vrsta: string }).vrsta)).toEqual(['dzip', 'specijalci']);
    const drugi = st2.protivnici.find((q) => q.vrsta === 'specijalci')!;
    expect(drugi.maxHp - drugi.hp).toBe(2);
  });

  it('oklop i oznaka gornjeg sloja se ne računaju dvaput', () => {
    const st = uTalasu(), p = na(st, 'veliki-pauk');
    p.oznacen = 5; p.oznakaMn = 2;
    // (x × 2 − oklop) skine sloj i ostavi 3: sljedeći je i dalje označen, i ima svoj oklop
    nanesiStetu(st, p, (p.hp + 1) / 2 + 3, 'udarac');
    const [a] = st.protivnici;
    expect(a.vrsta).toBe('pauk');
    expect(a.maxHp - a.hp).toBeCloseTo(3 * 2 - 1);
  });

  it('štit sljedećeg sloja ga odbije', () => {
    const st = uTalasu(), p = na(st, 'dzip');
    const ev = nanesiStetu(st, p, 1e6, 'udarac');
    expect(vrste(st)).toEqual(['specijalci', 'specijalci']);
    expect(st.protivnici.every((q) => q.hp === q.maxHp)).toBe(true);
    expect(ev.filter((e) => e.t === 'odbijeno')).toHaveLength(2);
  });
});

describe('šta pređe na sljedeći sloj', () => {
  it('vatra, usporenje i oznaka traju dalje, koliko je ostalo', () => {
    const st = uTalasu(), p = na(st, 'pauk');
    Object.assign(p, { gori: 2, goriDps: 1.5, usporen: 3, uspori: 0.4, oznacen: 4, oznakaMn: 1.5, bezObnove: 2.5 });
    skini(st, p);
    for (const q of st.protivnici) expect(q).toMatchObject({ gori: 2, goriDps: 1.5, usporen: 3, uspori: 0.4, oznacen: 4, oznakaMn: 1.5 });
  });

  it('ko izgori, preda vatru onome ispod', () => {
    const st = uTalasu(), p = na(st, 'pauk');
    Object.assign(p, { hp: 0.5, gori: 5, goriDps: 1 });
    tikovi(st, 32);
    expect(vrste(st).every((v) => v !== 'pauk')).toBe(true);
    expect(st.protivnici.length).toBeGreaterThan(0);
    expect(st.protivnici[0].gori).toBeGreaterThan(4);
  });

  it('„svakog samo jednom“ važi za cijelog protivnika, a ne za svaki sloj', () => {
    const st = uTalasu(), p = na(st, 'pauk');
    Object.assign(p, { vracen: true, odgurnut: true, jeo: 77, slobodanDo: 500 });
    skini(st, p);
    for (const q of st.protivnici) expect(q).toMatchObject({ vracen: true, odgurnut: true, jeo: 77, slobodanDo: 500 });
  });

  it('led, omama, istopljen oklop i skinut štit ostaju na sloju koji je pao', () => {
    const st = uTalasu(), p = na(st, 'veliki-pauk');
    Object.assign(p, { zaledjen: 2, omamljen: 2, bezOklopa: true, bezStitaDo: 9999, prizemljen: 3 });
    skini(st, p);
    expect(vrste(st)).toEqual(['pauk', 'pauk']);
    for (const q of st.protivnici) {
      expect(q).toMatchObject({ zaledjen: 0, omamljen: 0, bezOklopa: false, prizemljen: 0, ledImun: LED_IMUN });
      expect(q.bezStitaDo).toBeUndefined();
    }
  });
});

describe('isti napad skida samo jedan sloj', () => {
  /** Veliki pauk pred padom: jedan pogodak ga obori, a iz njega izađu dva Pauka, koje bi drugi pogodak oštetio. */
  function jedanPogodak(vrsta: VrstaTornja, grane: [number, number]) {
    const st = uTalasu();
    toranj(st, vrsta, grane);
    const p = na(st, 'veliki-pauk');
    p.hp = 0.1; p.bezOklopa = true; p.brzina = 0;
    let ev: Dogadjaj[] = [];
    for (let i = 0; i < 120 && !ev.some((e) => e.t === 'pao'); i++) ev = korak(st);
    expect(vrste(st)).toEqual(['pauk', 'pauk']);
    st.tornjevi[0].punjenje = 99;
    const poslije = st.protivnici.map((q) => q.hp);
    tikovi(st, 40);
    expect(st.projektili).toEqual([]);
    expect(st.protivnici.map((q) => q.hp)).toEqual(poslije);
  }

  it('projektil koji probija', () => jedanPogodak('kazandzija', [1, 0]));
  it('tacna koja se odbija ne skače na onoga ko je upravo izašao', () => jedanPogodak('kazandzija', [2, 0]));
  it('ćevapi iz somuna', () => jedanPogodak('cevabdzija', [0, 3]));

  it('kazan: krug oko mete ne dira one koji su iz nje upravo izašli', () => {
    const st = uTalasu();
    toranj(st, 'kazandzija', [0, 4]).punjenje = 99;
    const p = na(st, 'veliki-pauk');
    p.brzina = 0;
    p.hp = p.maxHp = SPOSOBNOSTI.kazan.steta - SPOSOBNOSTI.kazan.okolo; // padne tačno od udara u sredinu
    expect(upotrijebi(st, 'kazan').ok).toBe(true);
    tikovi(st, Math.round(1.2 / DT));
    expect(vrste(st)).toEqual(['pauk', 'pauk']);
    expect(st.protivnici.every((q) => q.hp === q.maxHp)).toBe(true);
  });
});
