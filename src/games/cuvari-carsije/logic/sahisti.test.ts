import { describe, expect, it } from 'vitest';
import { SPOSOBNOSTI } from '../data/nadogradnje';
import { PROTIVNICI, ukupno, zdravljeSloja } from '../data/protivnici';
import { talas } from '../data/talasi';
import { TORNJEVI } from '../data/tornjevi';
import { ucitajMapu } from '../maps';
import { DT, SAVJETNICI_R, brzinaSada, dodajProtivnika, doKrajaTalasa, korak, novaIgra, polozajDame, prodajToranj, pustiTalas, sacuvaj, sposobnosti, ucitaj, upotrijebi } from './igra';
import { POD_KROVOM_R } from './mete';
import { dostupniTornjevi, noviNapredak, upisiPobjedu } from './napredak';
import { podKrovom, polozaj, stazeMape } from './put';
import { statistika } from './statistika';
import type { Dogadjaj, Protivnik, Stanje, Toranj, VrstaProtivnika } from './types';

const M = await ucitajMapu('bascarsija');
const J0 = M.putevi[0].jezgro[0];
const OSNOVNI = TORNJEVI.sahisti;

/** Stanje usred talasa 1 u kojem su svi već izašli, pa su na putu samo protivnici iz testa. */
function uTalasu(mapa = M): Stanje {
  const st = novaIgra(mapa, 'srednje', { seed: 7 });
  pustiTalas(st);
  st.izaslo = talas(mapa.cetvrt, 1).grupe.map((g) => g.broj);
  return st;
}

/** Šahisti 9 m bočno od puta, `s` metara od početka mape. */
function sahisti(st: Stanje, grane: [number, number] = [0, 0], s = 80, d = 9): Toranj {
  const q = polozaj(stazeMape(st.mapa)[0], st.mapa.putevi[0].jezgro[0] + s);
  const t: Toranj = {
    id: st.sljedeciId++, vrsta: 'sahisti', x: q.x + Math.cos(q.ugao) * d, z: q.z - Math.sin(q.ugao) * d, meta: 'prvi', punjenje: 0, omamljen: 0,
    ugao: 0, ulozeno: 0, pobijedio: 0, grane, dodatni: {}, ciklus: 0, sposobnost: 0, kasa: 0,
  };
  st.tornjevi.push(t);
  return t;
}

/** Izdržljiv protivnik koji stoji na putu (ili hoda, ako je `hoda`). */
function meta(st: Stanje, vrsta: VrstaProtivnika = 'patrola', s = 80, o: { hp?: number; hoda?: boolean } = {}): Protivnik {
  const p = dodajProtivnika(st, vrsta, 0, J0 + s);
  p.hp = p.maxHp = o.hp ?? 500;
  if (!o.hoda) p.brzina = 0;
  return p;
}

function tikovi(st: Stanje, n: number): Dogadjaj[] {
  const ev: Dogadjaj[] = [];
  for (let i = 0; i < Math.round(n); i++) ev.push(...korak(st));
  return ev;
}
/** Protivnik koji drži talas, a figure ga ne diraju. */
const drzi = (st: Stanje) => meta(st, 'dron', 0);
const pogodaka = (ev: Dogadjaj[], p: Protivnik) => ev.filter((e) => e.t === 'pogodak' && e.cilj === p.id).length;
const steta = (p: Protivnik) => p.maxHp - p.hp;
/** Figura na putu, `s` metara od početka mape. */
function figura(st: Stanje, tw: Toranj, s = 80, ostalo = statistika('sahisti', tw.grane).probija) {
  const q = polozaj(stazeMape(st.mapa)[0], J0 + s);
  st.figure.push({ id: st.sljedeciId++, toranj: tw.id, put: 0, s: J0 + s, x: q.x, z: q.z, ostalo, pogodjeni: [] });
  tw.punjenje = 99;
}

describe('Šahisti: figure na putu', () => {
  it('iznose jednu po jednu, najviše 6, na put u svom dometu i razmaknute', () => {
    const st = uTalasu(), tw = sahisti(st);
    drzi(st);
    tikovi(st, 1);
    expect(st.figure).toHaveLength(1);
    expect(Math.hypot(st.figure[0].x - tw.x, st.figure[0].z - tw.z)).toBeLessThan(10); // prva je odmah ispred njih
    tikovi(st, OSNOVNI.interval / DT + 2);
    expect(st.figure).toHaveLength(2);
    tikovi(st, 60 / DT);
    expect(st.figure).toHaveLength(6);
    for (const g of st.figure) {
      expect(Math.hypot(g.x - tw.x, g.z - tw.z)).toBeLessThanOrEqual(OSNOVNI.domet);
      for (const h of st.figure) if (h !== g) expect(Math.hypot(g.x - h.x, g.z - h.z)).toBeGreaterThanOrEqual(2.5);
    }
  });

  it('ko naleti, primi udarac, a figura padne; nova dođe tek poslije cijelog punjenja', () => {
    const st = uTalasu(), tw = sahisti(st);
    for (let k = 0; k < 6; k++) figura(st, tw, 70 + k * 4);
    const p = meta(st, 'patrola', 82);
    const ev = tikovi(st, 1);
    expect(steta(p)).toBe(OSNOVNI.steta);
    expect(ev.some((e) => e.t === 'figura-pala')).toBe(true);
    expect(st.figure).toHaveLength(5);
    tw.punjenje = OSNOVNI.interval;
    tikovi(st, OSNOVNI.interval / DT - 5);
    expect(st.figure).toHaveLength(5);
    tikovi(st, 10);
    expect(st.figure).toHaveLength(6);
  });

  it('nevidljivi nalete kao i svi, a leteći prelete; Specijalci figuru pregaze štitom', () => {
    const st = uTalasu(), tw = sahisti(st);
    for (const s of [40, 80, 120]) figura(st, tw, s);
    const sipa = meta(st, 'sipa', 40), dron = meta(st, 'dron', 80), spec = meta(st, 'specijalci', 120);
    tikovi(st, 2);
    expect([steta(sipa), steta(dron), steta(spec)]).toEqual([OSNOVNI.steta, 0, 0]);
    expect(st.figure).toHaveLength(1);
  });

  it('višak štete skida i slojeve ispod', () => {
    const st = uTalasu(), tw = sahisti(st);
    figura(st, tw);
    dodajProtivnika(st, 'patrola', 0, J0 + 80); // Patrola i Parking kontrolor u njoj nemaju više od 5 zdravlja
    expect(ukupno('patrola').hp).toBeLessThanOrEqual(OSNOVNI.steta);
    tikovi(st, 1);
    expect(st.protivnici).toHaveLength(0);
    expect(tw.pobijedio).toBe(1);
  });

  it('neiskorištene figure ostaju za sljedeći talas, i u sačuvanoj partiji koja se nastavi istim tokom', () => {
    const st = novaIgra(M, 'lako', { seed: 3 });
    sahisti(st, [1, 0], 90); sahisti(st, [0, 2], 150);
    for (let n = 0; n < 3; n++) { pustiTalas(st); doKrajaTalasa(st); }
    expect(st.faza).toBe('priprema');
    expect(st.figure.length).toBeGreaterThan(3);
    const s2 = ucitaj(M, JSON.parse(JSON.stringify(sacuvaj(st))));
    const gole = (x: Stanje) => x.figure.map(({ put, s, x: a, z, ostalo }) => [put, s, a, z, ostalo]);
    expect(gole(s2)).toEqual(gole(st));
    for (const x of [st, s2]) { pustiTalas(x); doKrajaTalasa(x); pustiTalas(x); doKrajaTalasa(x); }
    expect([s2.novac, s2.zivoti, gole(s2)]).toEqual([st.novac, st.zivoti, gole(st)]);
  });

  it('snimak bez figura izgleda kao prije', () => {
    const st = novaIgra(M, 'lako');
    expect(sacuvaj(st)).not.toHaveProperty('figure');
    expect(ucitaj(M, sacuvaj(st)!).figure).toEqual([]);
  });

  it('prodani Šahisti pokupe svoje figure, a omamljeni ne iznose nove', () => {
    const st = uTalasu(), a = sahisti(st), b = sahisti(st, [0, 0], 140);
    drzi(st);
    tikovi(st, 200);
    const broj = (t: Toranj) => st.figure.filter((g) => g.toranj === t.id).length;
    expect([broj(a), broj(b)]).toEqual([2, 2]);
    b.omamljen = 99;
    prodajToranj(st, a.id);
    tikovi(st, 400);
    expect([broj(a), broj(b)]).toEqual([0, 2]);
  });

  it('dva Šahista dijele put: ne stavljaju figuru na figuru', () => {
    const st = uTalasu();
    sahisti(st); sahisti(st, [0, 0], 80, -9);
    drzi(st);
    tikovi(st, 30 / DT);
    expect(st.figure).toHaveLength(12);
    for (const g of st.figure) for (const h of st.figure) if (h !== g) expect(Math.hypot(g.x - h.x, g.z - h.z)).toBeGreaterThanOrEqual(2.5);
  });

  it('ispod krova iznose figure samo izbliza', async () => {
    const B = await ucitajMapu('bezistan');
    for (let s = 10; s < 300; s += 20) {
      const st = uTalasu(B), tw = sahisti(st, [0, 0], s, 14);
      meta(st, 'dron', 0);
      tikovi(st, 20 / DT);
      for (const g of st.figure) if (podKrovom(stazeMape(B)[g.put], g.s)) expect(Math.hypot(g.x - tw.x, g.z - tw.z)).toBeLessThanOrEqual(POD_KROVOM_R);
    }
  });

  it('dobiju se pobjedom na Drveniji', () => {
    expect(dostupniTornjevi(noviNapredak())).not.toContain('sahisti');
    expect(dostupniTornjevi(upisiPobjedu(noviNapredak(), 'drvenija', 'lako').napredak)).toContain('sahisti');
  });
});

describe('Šahisti: Otvaranje', () => {
  it('Dva pješaka: po dvije odjednom, i dalje najviše 6', () => {
    const st = uTalasu();
    sahisti(st, [1, 0]);
    drzi(st);
    tikovi(st, 1);
    expect(st.figure).toHaveLength(2);
    tikovi(st, 30 / DT);
    expect(st.figure).toHaveLength(6);
  });

  it('Top: izdrži tri protivnika, svakog udari jednom, i ne skine više slojeva istog', () => {
    const st = uTalasu(), tw = sahisti(st, [2, 0]);
    figura(st, tw);
    const ps = [1, 2, 3, 4].map(() => meta(st));
    tikovi(st, 3);
    expect(ps.map(steta).sort()).toEqual([0, 5, 5, 5]);
    expect(st.figure).toHaveLength(0);
    // Šef smjene padne, a oni koji iz njega izađu na istom mjestu ne primaju nov udarac od iste figure
    const st2 = uTalasu(), t2 = sahisti(st2, [2, 0]);
    figura(st2, t2);
    const sef = meta(st2, 'sef', 80, { hp: OSNOVNI.steta });
    tikovi(st2, 3);
    expect(st2.protivnici).toHaveLength(PROTIVNICI.sef.naPadu![0].broj);
    expect(sef.hp).toBeLessThanOrEqual(0);
    expect(st2.figure[0].ostalo).toBe(2);
  });

  it('Lovac: udarac ide u krug 5 m, ali ne na leteće', () => {
    const st = uTalasu(), tw = sahisti(st, [3, 0]);
    figura(st, tw);
    const naFiguri = meta(st), blizu = meta(st, 'patrola', 84), daleko = meta(st, 'patrola', 87), dron = meta(st, 'dron', 81);
    tikovi(st, 1);
    expect([naFiguri, blizu, daleko, dron].map(steta)).toEqual([OSNOVNI.steta, OSNOVNI.steta, 0, 0]);
  });

  it('Dama šeta vidljivim putem tamo i nazad i udara sve na zemlji', () => {
    const st = uTalasu(), tw = sahisti(st, [4, 0]), d = statistika('sahisti', [4, 0]).dama!;
    tw.punjenje = 99;
    drzi(st);
    const staza = stazeMape(M)[0], [od, doo] = M.putevi[0].jezgro, sve: number[] = [];
    let prije = polozajDame(st, tw, d.brzina);
    for (let k = 0; k < (2.1 * (doo - od)) / d.brzina / DT; k++) {
      korak(st);
      const q = polozajDame(st, tw, d.brzina);
      expect(Math.hypot(q.x - prije.x, q.z - prije.z)).toBeLessThan(0.3);
      prije = q; sve.push(k);
    }
    // za cijeli krug stigne do svakog: po jedan protivnik na oba kraja puta
    const st2 = uTalasu(), t2 = sahisti(st2, [4, 0]);
    t2.punjenje = 99;
    const ps = [od + 2, doo - 2].map((s) => { const p = dodajProtivnika(st2, 'patrola', 0, s); p.hp = p.maxHp = 9999; p.brzina = 0; return p; }), dron = meta(st2, 'dron', 100), sipa = meta(st2, 'sipa', 60, { hp: 9999 });
    tikovi(st2, (2 * (doo - od)) / d.brzina / DT);
    for (const p of [...ps, sipa]) expect(steta(p)).toBeGreaterThanOrEqual(d.udar.steta);
    expect(steta(dron)).toBe(0);
    expect(staza.kraj).toBeGreaterThan(doo);
  });

  it('Dama ne šeta dok je toranj omamljen', () => {
    const st = uTalasu(), tw = sahisti(st, [4, 0]), v = statistika('sahisti', [4, 0]).dama!.brzina;
    drzi(st);
    tikovi(st, 30);
    const a = polozajDame(st, tw, v);
    tw.omamljen = 1;
    tikovi(st, 30);
    expect(polozajDame(st, tw, v)).toEqual(a);
  });
});

describe('Šahisti: Publika', () => {
  it('Savjetnici: ko je uz figuru, ide 25 % sporije; leteći i udaljeni ne', () => {
    const st = uTalasu(), tw = sahisti(st, [0, 1]);
    figura(st, tw, 80);
    const blizu = meta(st, 'kolona', 80 + SAVJETNICI_R - 1, { hoda: true }), daleko = meta(st, 'kolona', 80 + SAVJETNICI_R + 6, { hoda: true }), dron = meta(st, 'dron', 80, { hoda: true });
    tikovi(st, 2);
    expect(brzinaSada(blizu)).toBeCloseTo(blizu.brzina * 0.75);
    expect([brzinaSada(daleko), brzinaSada(dron)]).toEqual([daleko.brzina, dron.brzina]);
  });

  it('Skakač: kad padne, skoči na još dvojicu, a četvrtog ne dira', () => {
    const st = uTalasu(), tw = sahisti(st, [0, 2]);
    figura(st, tw);
    const ps = [80, 86, 92, 98].map((s) => meta(st, 'patrola', s)), dron = meta(st, 'dron', 83);
    tikovi(st, 90);
    expect(ps.map(steta)).toEqual([5, 5, 5, 0]);
    expect(steta(dron)).toBe(0);
    expect(st.projektili).toHaveLength(0);
  });

  it('Top i Skakač: tek kad primi trećeg, figura skoči', () => {
    const st = uTalasu(), tw = sahisti(st, [2, 2]);
    figura(st, tw);
    const a = [0, 0].map(() => meta(st)), dalje = meta(st, 'patrola', 88);
    tikovi(st, 60);
    expect([...a, dalje].map(steta)).toEqual([5, 5, 0]);
    meta(st);
    tikovi(st, 60);
    expect(steta(dalje)).toBe(5);
  });

  it('Pat: običan stane 1,5 s, a boss samo uspori', () => {
    const st = uTalasu(), tw = sahisti(st, [0, 3]);
    figura(st, tw, 80); figura(st, tw, 120);
    const p = meta(st, 'patrola', 80, { hoda: true }), boss = meta(st, 'kolona', 120, { hoda: true });
    tikovi(st, 2);
    expect(brzinaSada(p)).toBe(0);
    expect(brzinaSada(boss)).toBeCloseTo(boss.brzina * 0.6);
    tikovi(st, 1.6 / DT);
    expect(brzinaSada(p)).toBeGreaterThan(0);
    expect(pogodaka(tikovi(st, 1), p)).toBe(0);
  });

  it('Šah-mat: najjači običan na zemlji padne sa svima u sebi, bossovi gube 15 %, a leteći ništa', () => {
    const st = uTalasu(), tw = sahisti(st, [0, 4], 200);
    tw.punjenje = 99;
    const marica = dodajProtivnika(st, 'marica', 0, J0 + 20), pauk = dodajProtivnika(st, 'pauk', 0, J0 + 40), kolona = dodajProtivnika(st, 'kolona', 0, J0 + 10), heli = dodajProtivnika(st, 'helikopter', 0, J0 + 30);
    const km = st.novac;
    expect(sposobnosti(st).map((s) => s.kod)).toEqual(['sah-mat']);
    const r = upotrijebi(st, 'sah-mat');
    expect(r.ok).toBe(true);
    expect(st.protivnici.map((p) => p.id).sort()).toEqual([pauk.id, kolona.id, heli.id].sort());
    expect(marica.hp).toBe(0);
    expect(kolona.hp).toBeCloseTo(kolona.maxHp * (1 - SPOSOBNOSTI['sah-mat'].boss));
    expect([pauk.hp, heli.hp]).toEqual([pauk.maxHp, heli.maxHp]);
    expect(st.novac - km).toBe(ukupno('marica').km);
    expect(tw.pobijedio).toBe(1);
    expect(upotrijebi(st, 'sah-mat')).toEqual({ ok: false, razlog: 'puni-se' });
  });

  it('Šah-mat ne troši dugme kad su svi u zraku', () => {
    const st = uTalasu(), tw = sahisti(st, [0, 4]);
    dodajProtivnika(st, 'helikopter', 0, J0 + 30);
    expect(upotrijebi(st, 'sah-mat')).toEqual({ ok: false, razlog: 'nema-protivnika' });
    expect(tw.sposobnost).toBe(0);
  });

  it('Šah-mat obori bossa kome je ostalo manje od 15 %, pa iz njega izađu njegovi', () => {
    const st = uTalasu();
    sahisti(st, [0, 4], 200);
    const kolona = dodajProtivnika(st, 'kolona', 0, J0 + 50);
    kolona.hp = zdravljeSloja('kolona') * 0.1;
    upotrijebi(st, 'sah-mat');
    expect(st.protivnici.map((p) => p.vrsta)).toEqual(['dzip', 'dzip']);
  });
});
