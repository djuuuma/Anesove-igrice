import { describe, expect, it } from 'vitest';
import { CIJENA_PARKINGA, PROTIVNICI } from '../data/protivnici';
import { talas } from '../data/talasi';
import { ucitajMapu } from '../maps';
import {
  DT, dodajProtivnika, korak, nadogradi, nanesiStetu, novaIgra, platiParking, prodajToranj, pustiTalas, sacuvaj, slobodnoMjesto, sposobnosti,
  ucitaj, upotrijebi,
} from './igra';
import { polozaj, stazeMape } from './put';
import type { Dogadjaj, Protivnik, Stanje, Toranj, VrstaTornja } from './types';

/** Boss Starog grada (prošireni plan §5): odnosi tornjeve na parking. */
const M = await ucitajMapu('bezistan');
const J0 = M.putevi[0].jezgro[0];
const { svakih, r, najvise } = PROTIVNICI['veliki-pauk'].odnosi!;

/** Usred talasa 1 u kojem su svi već izašli, pa se test vrti oko bossa. */
function uTalasu(): Stanje {
  const st = novaIgra(M, 'srednje', { seed: 3 });
  pustiTalas(st);
  st.izaslo = talas(M.cetvrt, 1).grupe.map((g) => g.broj);
  return st;
}
/** Boss koji stoji na `s` metara od početka jezgra i ne može pasti. */
function boss(st: Stanje, s = 60): Protivnik {
  const p = dodajProtivnika(st, 'veliki-pauk', 0, J0 + s);
  p.brzina = 0; p.hp = p.maxHp = 1e6;
  return p;
}
/** Toranj `od` metara pored puta (nije važno je li tlo slobodno). */
function toranj(st: Stanje, od: number, vrsta: VrstaTornja = 'cevabdzija', grane: [number, number] = [0, 0], s = 60): Toranj {
  const q = polozaj(stazeMape(M)[0], J0 + s);
  const t: Toranj = {
    id: st.sljedeciId++, vrsta, x: q.x + Math.cos(q.ugao) * od, z: q.z - Math.sin(q.ugao) * od, meta: 'prvi', punjenje: 0, omamljen: 0,
    ugao: 0, ulozeno: 200, pobijedio: 0, grane, dodatni: {}, ciklus: 0, sposobnost: 0, kasa: 0,
  };
  st.tornjevi.push(t);
  return t;
}
const sekundi = (st: Stanje, s: number): Dogadjaj[] => {
  const ev: Dogadjaj[] = [];
  for (let i = 0; i < Math.round(s / DT); i++) ev.push(...korak(st));
  return ev;
};
const odneseni = (st: Stanje) => st.tornjevi.filter((t) => t.odnesen).map((t) => t.id);

describe('Veliki pauk odnosi tornjeve', () => {
  it('svakih 15 s podigne najbliži toranj', () => {
    const st = uTalasu(), daleki = toranj(st, 20), blizu = toranj(st, 8), jos = toranj(st, 14), cetvrti = toranj(st, 26), b = boss(st);
    sekundi(st, svakih - 0.1);
    expect(odneseni(st)).toEqual([]);
    expect(sekundi(st, 0.2)).toContainEqual({ t: 'odnio', od: b.id, toranj: blizu.id });
    expect(odneseni(st)).toEqual([blizu.id]);
    sekundi(st, svakih);
    expect(odneseni(st)).toEqual([blizu.id, jos.id]);
    // pola od četiri: dalje ne dira
    sekundi(st, svakih * 3);
    expect(daleki.odnesen || cetvrti.odnesen).toBeFalsy();
  });

  it('nikad ne odnese više od pola tornjeva, ni više od tri', () => {
    const jedan = uTalasu();
    toranj(jedan, 8); boss(jedan);
    sekundi(jedan, svakih * 4);
    expect(odneseni(jedan)).toEqual([]);

    const mnogo = uTalasu();
    for (let i = 0; i < 10; i++) toranj(mnogo, 8 + i * 3);
    boss(mnogo);
    sekundi(mnogo, svakih * 6);
    expect(odneseni(mnogo)).toHaveLength(najvise);
  });

  it('dohvati samo toranj u blizini, a dok ga nema čeka spreman', () => {
    const st = uTalasu();
    toranj(st, r + 5); toranj(st, r + 8); boss(st);
    sekundi(st, svakih * 2);
    expect(odneseni(st)).toEqual([]);
    const blizu = toranj(st, 10);
    sekundi(st, 0.1);
    expect(odneseni(st)).toEqual([blizu.id]);
  });
});

describe('Kazandžija protiv Velikog pauka', () => {
  it('čekić mu skida oklop, a zakivanje ga zaustavi samo nakratko', () => {
    const st = uTalasu();
    toranj(st, 8, 'kazandzija', [0, 3]);
    const b = boss(st);
    b.tajmer = 1e6;
    let stoji = 0;
    for (let i = 0; i < 10 / DT; i++) { korak(st); if (b.omamljen > 0) stoji++; }
    expect(b.bezOklopa).toBe(true);
    expect(stoji).toBeGreaterThan(0);
    expect(stoji * DT).toBeLessThan(2); // 0,4 s, pa najmanje 3 s predaha
  });
});

describe('toranj na parkingu', () => {
  /** Dva tornja, a prvi je odnesen. */
  function odnesen(vrsta: VrstaTornja, grane: [number, number] = [0, 0]) {
    const st = uTalasu(), t = toranj(st, 8, vrsta, grane), drugi = toranj(st, 60);
    const b = boss(st);
    b.tajmer = 0;
    korak(st);
    expect(t.odnesen).toBe(true);
    return { st, t, drugi, b };
  }

  it('ne napada i ne otkriva nevidljive', () => {
    const { st, t, b } = odnesen('golubar', [2, 0]);
    const sipa = dodajProtivnika(st, 'sipa', 0, J0 + 60); sipa.brzina = 0;
    st.projektili = [];
    b.tajmer = 1e6;
    const ev = sekundi(st, 3);
    expect(ev.some((e) => e.t === 'napad' && e.toranj === t.id)).toBe(false);
    expect(sipa.otkriven).toBe(false);
    platiParking(st, t.id);
    sekundi(st, 3);
    expect(sipa.hp).toBeLessThan(4);
  });

  it('sposobnost se ne puni i ne može se upotrijebiti, a mjesto mu ostaje', () => {
    const { st, t, b } = odnesen('cevabdzija', [4, 0]);
    b.tajmer = 1e6;
    t.sposobnost = 10;
    sekundi(st, 5);
    expect(t.sposobnost).toBe(10);
    expect(sposobnosti(st)).toEqual([]);
    expect(upotrijebi(st, 'kisa-cevapa')).toEqual({ ok: false, razlog: 'nema' });
    expect(slobodnoMjesto(st, t.x, t.z)).toBe(false);
  });

  it.each([['kazandzija', [0, 4], 'kazan'], ['harmonikas', [4, 0], 'sevdalinka'], ['harmonikas', [0, 4], 'koncert']] as const)('dugme ne radi ni za novi toranj: %s %s', (vrsta, grane, kod) => {
    const { st, t } = odnesen(vrsta, [grane[0], grane[1]]);
    expect(upotrijebi(st, kod)).toEqual({ ok: false, razlog: 'nema' });
    st.novac = 500;
    platiParking(st, t.id);
    expect(upotrijebi(st, kod).ok).toBe(true);
  });

  it('ne može se prodati, ali se može nadograditi za poslije', () => {
    const { st, t } = odnesen('cevabdzija');
    st.novac = 5000;
    expect(prodajToranj(st, t.id)).toBeNull();
    expect(nadogradi(st, t.id, 0).ok).toBe(true);
    expect(t.grane).toEqual([1, 0]);
  });

  it('ljuta nana prestane kad majstoricu odnesu', () => {
    const st = uTalasu(), nana = toranj(st, 8, 'nana', [4, 0]);
    toranj(st, 60);
    const b = boss(st);
    b.tajmer = 1;
    const kod = sposobnosti(st)[0].kod;
    expect(upotrijebi(st, kod).ok).toBe(true);
    expect(st.zone).toHaveLength(1);
    sekundi(st, 1.1);
    expect(nana.odnesen).toBe(true);
    expect(st.zone).toEqual([]);
  });

  it('za 150 KM se vrati odmah, i do kraja talasa ga više ne dira', () => {
    const { st, t, b } = odnesen('cevabdzija');
    st.novac = CIJENA_PARKINGA - 1;
    expect(platiParking(st, t.id)).toBeNull();
    st.novac = 400;
    expect(platiParking(st, t.id)).toBe(CIJENA_PARKINGA);
    expect(st.novac).toBe(250);
    expect(t.odnesen).toBeFalsy();
    expect(platiParking(st, t.id)).toBeNull();
    b.tajmer = 0;
    sekundi(st, svakih);
    expect(t.odnesen).toBeFalsy();
    expect(prodajToranj(st, t.id)).toBe(140);
  });
});

describe('kraj talasa i partije', () => {
  it('kad padne pusti dva Pauka, a toranj se vrati tek na kraju talasa i radi od početka', () => {
    const st = uTalasu(), t = toranj(st, 8, 'nana'), b = boss(st);
    toranj(st, 60, 'suvenirnica');
    b.tajmer = 0;
    korak(st);
    expect(t.odnesen).toBe(true);
    nanesiStetu(st, b, b.hp + PROTIVNICI['veliki-pauk'].oklop!, 'udarac');
    const pauci = st.protivnici.filter((p) => p.vrsta === 'pauk');
    expect(pauci).toHaveLength(2);
    korak(st);
    expect(t.odnesen).toBe(true);
    for (const p of pauci) nanesiStetu(st, p, 999, 'udarac');
    for (const p of st.protivnici.slice()) nanesiStetu(st, p, 999, 'udarac');
    const ev = korak(st);
    expect(st.faza).toBe('priprema');
    expect(t.odnesen).toBeFalsy();
    expect(ev).toContainEqual({ t: 'vracen', toranj: t.id });
  });

  it('poslije plaćenog talasa ga u sljedećem može opet odnijeti', () => {
    const st = uTalasu(), t = toranj(st, 8), b = boss(st);
    toranj(st, 60);
    b.tajmer = 0;
    korak(st);
    st.novac = 400;
    platiParking(st, t.id);
    st.protivnici = [];
    korak(st);
    expect(st.faza).toBe('priprema');
    expect(t.placen).toBeFalsy();
  });

  it('i kad se partija izgubi, tornjevi su opet na mjestu', () => {
    const st = uTalasu(), t = toranj(st, 8), b = boss(st);
    toranj(st, 60);
    b.tajmer = 0;
    korak(st);
    expect(t.odnesen).toBe(true);
    st.zivoti = 1;
    b.s = stazeMape(M)[0].kraj; b.brzina = 3;
    korak(st);
    expect(st.faza).toBe('poraz');
    expect(odneseni(st)).toEqual([]);
  });

  it('sačuvana partija nikad nema toranj na parkingu', () => {
    const st = uTalasu();
    toranj(st, 8); toranj(st, 60);
    const b = boss(st);
    b.tajmer = 0;
    korak(st);
    expect(sacuvaj(st)).toBeNull(); // za vrijeme talasa se ne čuva: vrijedi snimak od prije talasa
    st.protivnici = [];
    korak(st);
    const s = JSON.parse(JSON.stringify(sacuvaj(st)));
    expect(JSON.stringify(s)).not.toMatch(/odnesen|placen/);
    expect(ucitaj(M, s).tornjevi.every((t) => !t.odnesen)).toBe(true);
  });
});
