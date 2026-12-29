import { describe, expect, it } from 'vitest';
import { SPOSOBNOSTI } from '../data/nadogradnje';
import { PROTIVNICI } from '../data/protivnici';
import { talas } from '../data/talasi';
import { POPIS, ucitajMapu } from '../maps';
import { DT, PREDAH, brzinaSada, dodajProtivnika, korak, novaIgra, pustiTalas, sacuvaj, sposobnosti, ucitaj, upotrijebi } from './igra';
import { dostupniTornjevi, noviNapredak, upisiPobjedu } from './napredak';
import { polozaj, stazeMape } from './put';
import type { Dogadjaj, Protivnik, Stanje, Toranj, VrstaProtivnika } from './types';

const M = await ucitajMapu('bascarsija');
const J0 = M.putevi[0].jezgro[0];

/** Stanje usred talasa 1 u kojem su svi već izašli, pa su na putu samo protivnici iz testa. */
function uTalasu(): Stanje {
  const st = novaIgra(M, 'srednje', { seed: 7 });
  pustiTalas(st);
  st.izaslo = talas('carsija', 1).grupe.map((g) => g.broj);
  return st;
}

/** Kazandžija `d` metara bočno od puta, `s` metara od početka mape. */
function kazandzija(st: Stanje, grane: [number, number] = [0, 0], s = 80, d = 9): Toranj {
  const q = polozaj(stazeMape(M)[0], J0 + s);
  const t: Toranj = {
    id: st.sljedeciId++, vrsta: 'kazandzija', x: q.x + Math.cos(q.ugao) * d, z: q.z - Math.sin(q.ugao) * d, meta: 'prvi', punjenje: 0, omamljen: 0,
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
  for (let i = 0; i < n; i++) ev.push(...korak(st));
  return ev;
}
const pogodjeni = (ev: Dogadjaj[]) => new Set(ev.flatMap((e) => (e.t === 'pogodak' ? [e.cilj] : [])));
/** Šteta koju je primio od početka. */
const steta = (p: Protivnik) => p.maxHp - p.hp;

describe('Kazandžija', () => {
  it('osnovni baca tacnu kroz 2 protivnika; gađa i zrak', () => {
    const st = uTalasu();
    kazandzija(st);
    const ps = [0, 0, 0].map(() => meta(st));
    expect(pogodjeni(tikovi(st, 30)).size).toBe(2);
    expect(ps.map(steta).sort()).toEqual([0, 2, 2]);
    const st2 = uTalasu();
    kazandzija(st2);
    const d = meta(st2, 'dron');
    expect(pogodjeni(tikovi(st2, 40))).toEqual(new Set([d.id]));
  });

  it('A1 tacna prolazi kroz 6 protivnika', () => {
    const st = uTalasu();
    kazandzija(st, [1, 0]);
    for (let i = 0; i < 8; i++) meta(st);
    expect(pogodjeni(tikovi(st, 30)).size).toBe(6);
  });

  it('A2 tacna se odbija do protivnika koji nisu na njenom putu', () => {
    const broj = (a: number) => {
      const st = uTalasu();
      kazandzija(st, [a, 0]);
      // razmaknuti po putu, pa ih prava linija ne može pogoditi sve
      for (let i = 0; i < 4; i++) meta(st, 'patrola', 80 - i * 9);
      return pogodjeni(tikovi(st, 75)).size;
    };
    expect(broj(1)).toBe(1);
    expect(broj(2)).toBe(4);
  });

  it('A2 odbija se najviše 4 puta i nikad dvaput u istog', () => {
    const st = uTalasu();
    kazandzija(st, [2, 0]);
    for (let i = 0; i < 9; i++) meta(st, 'patrola', 80 - i * 7);
    for (let i = 0; i < 20 && !st.projektili.length; i++) korak(st);
    const prva = st.projektili[0].id;
    for (let i = 0; i < 90 && st.projektili.some((p) => p.id === prva); i++) {
      korak(st);
      const pr = st.projektili.find((p) => p.id === prva);
      if (pr) {
        expect(new Set(pr.pogodjeni).size).toBe(pr.pogodjeni.length);
        expect(pr.pogodjeni.length).toBeLessThanOrEqual(6);
        expect(pr.skokova).toBeGreaterThanOrEqual(0);
      }
    }
    expect(st.projektili.some((p) => p.id === prva)).toBe(false);
  });

  it('A3 baca dvije teže tacne na suprotne strane', () => {
    const st = uTalasu();
    kazandzija(st, [3, 0], 80, 3);
    const naprijed = meta(st, 'patrola', 92), nazad = meta(st, 'patrola', 68);
    tikovi(st, 1);
    expect(st.projektili).toHaveLength(2);
    const [a, b] = st.projektili;
    expect(a.dx * b.dx + a.dz * b.dz).toBeLessThan(0);
    tikovi(st, 25);
    expect(steta(naprijed)).toBeGreaterThanOrEqual(3);
    expect(steta(nazad)).toBeGreaterThanOrEqual(3);
  });

  it('A4 osam tacni kruži i udara sve što priđe, i nevidljive, bez ijednog bacanja', () => {
    const st = uTalasu();
    const t = kazandzija(st, [4, 0]);
    t.punjenje = 1e9;
    const blizu = meta(st), sipa = meta(st, 'sipa'), daleko = meta(st, 'patrola', 130);
    const ev = tikovi(st, 2 / DT);
    expect(st.projektili).toHaveLength(0);
    expect(pogodjeni(ev)).toEqual(new Set([blizu.id, sipa.id]));
    expect(steta(blizu)).toBe(10);
    expect(steta(daleko)).toBe(0);
  });

  it('B1 kovani čekić je jači i svakim pogotkom skida oklop Pauku', () => {
    const st = uTalasu();
    kazandzija(st, [0, 1]);
    const p = meta(st, 'pauk');
    expect(PROTIVNICI.pauk.oklop).toBeGreaterThan(0);
    for (let i = 0; i < 60 && steta(p) === 0; i++) korak(st);
    expect(p.bezOklopa).toBe(true);
    expect(steta(p)).toBe(3);
  });

  it('B2 iskre pale sve oko pogođenog, i Specijalce kojima udarac ne može ništa', () => {
    const st = uTalasu();
    kazandzija(st, [0, 2]);
    const s = meta(st, 'specijalci'), uz = meta(st, 'patrola', 77), dalje = meta(st, 'patrola', 60);
    st.tornjevi[0].meta = 'najjaci';
    s.hp = s.maxHp = 900;
    let ev: Dogadjaj[] = [];
    for (let i = 0; i < 60 && s.gori <= 0; i++) ev = korak(st);
    expect(ev).toContainEqual({ t: 'odbijeno', cilj: s.id });
    expect(uz.gori).toBeGreaterThan(0);
    expect(dalje.gori).toBe(0);
    tikovi(st, 20);
    expect(steta(s)).toBeGreaterThan(0);
  });

  it('B3 prikuje protivnika 1,2 s, a bossa 0,4 s; ne može ga držati bez prestanka', () => {
    const drzi = (v: VrstaProtivnika) => {
      const st = uTalasu();
      kazandzija(st, [0, 3]);
      const p = meta(st, v, 72, { hp: 5000, hoda: true });
      for (let i = 0; i < 90 && p.omamljen <= 0; i++) korak(st);
      expect(brzinaSada(p)).toBe(0);
      let stao = 1;
      while (p.omamljen > 0) { korak(st); stao++; }
      // poslije toga hoda bar `PREDAH` s, iako ga čekić i dalje pogađa
      let hoda = 0;
      while (p.omamljen <= 0 && hoda < PREDAH / DT + 60) { korak(st); hoda++; }
      return { stao: stao * DT, hoda: hoda * DT };
    };
    const obican = drzi('patrola'), boss = drzi('komandir');
    expect(obican.stao).toBeCloseTo(1.2, 1);
    expect(boss.stao).toBeCloseTo(0.4, 1);
    expect(Math.min(obican.hoda, boss.hoda)).toBeGreaterThanOrEqual(PREDAH - DT);
  });

  it('B4 dugme: kazan za manje od sekunde padne na najjačeg i pogodi sve oko njega', () => {
    const st = uTalasu();
    const t = kazandzija(st, [0, 4]);
    t.punjenje = 1e9;
    const jak = meta(st, 'komandir', 150, { hp: 1000 }), uz = meta(st, 'patrola', 147), dalje = meta(st, 'patrola', 100);
    expect(sposobnosti(st)).toMatchObject([{ kod: 'kazan', spremno: 1 }]);
    const r = upotrijebi(st, 'kazan');
    expect(r).toMatchObject({ ok: true });
    expect(upotrijebi(st, 'kazan')).toEqual({ ok: false, razlog: 'puni-se' });
    tikovi(st, 0.9 / DT);
    expect(steta(jak)).toBe(SPOSOBNOSTI.kazan.steta);
    expect(steta(uz)).toBe(SPOSOBNOSTI.kazan.okolo);
    expect(steta(dalje)).toBe(0);
  });

  it('B4 kazan prati metu koja hoda i pogodi je', () => {
    const st = uTalasu();
    kazandzija(st, [0, 4]).punjenje = 1e9;
    const p = meta(st, 'dzip', 120, { hp: 900, hoda: true });
    upotrijebi(st, 'kazan');
    tikovi(st, 0.9 / DT);
    expect(steta(p)).toBeGreaterThanOrEqual(SPOSOBNOSTI.kazan.steta);
  });

  it('sačuvana partija s Kazandžijom se nastavi istim tokom', () => {
    const st = novaIgra(M, 'srednje', { seed: 7 });
    st.talas = 11;
    kazandzija(st, [2, 4]);
    const st2 = ucitaj(M, JSON.parse(JSON.stringify(sacuvaj(st))));
    expect(st2.tornjevi).toMatchObject([{ vrsta: 'kazandzija', grane: [2, 4] }]);
    for (const s of [st, st2]) pustiTalas(s);
    const a = tikovi(st, 20 / DT), b = tikovi(st2, 20 / DT);
    expect(pogodjeni(a).size).toBeGreaterThan(5);
    expect(st2.novac).toBe(st.novac);
    expect(b.map((e) => e.t)).toEqual(a.map((e) => e.t));
  });

  it('otključava ga prva pobjeda na Obali', () => {
    let n = noviNapredak();
    for (const m of ['bascarsija', 'ferhadija']) n = upisiPobjedu(n, m, 'lako').napredak;
    expect(dostupniTornjevi(n)).not.toContain('kazandzija');
    const r = upisiPobjedu(n, 'obala', 'lako');
    expect(r.novo.tornjevi).toEqual(['kazandzija']);
    expect(dostupniTornjevi(r.napredak)).toContain('kazandzija');
    expect(POPIS.some((m) => m.id === 'obala')).toBe(true);
  });
});
