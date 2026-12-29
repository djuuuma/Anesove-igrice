import { describe, expect, it } from 'vitest';
import { SPOSOBNOSTI } from '../data/nadogradnje';
import { PROTIVNICI } from '../data/protivnici';
import { talas } from '../data/talasi';
import { TORNJEVI } from '../data/tornjevi';
import { POPIS, ucitajMapu } from '../maps';
import { DT, PREDAH, brzinaSada, dodajProtivnika, korak, novaIgra, pustiTalas, sacuvaj, sposobnosti, ucitaj, upotrijebi } from './igra';
import { mozeGadjati } from './mete';
import { dostupniTornjevi, noviNapredak, procitajNapredak, tornjeviPrviPut, trebaZaToranj, upisiPobjedu, type Napredak } from './napredak';
import { polozaj, stazeMape } from './put';
import { statistika } from './statistika';
import type { Dogadjaj, Protivnik, Stanje, Toranj, VrstaProtivnika, VrstaTornja } from './types';

const M = await ucitajMapu('bascarsija');
const J0 = M.putevi[0].jezgro[0];
const OSNOVNI = TORNJEVI.harmonikas;

/** Stanje usred talasa 1 u kojem su svi već izašli, pa su na putu samo protivnici iz testa. */
function uTalasu(): Stanje {
  const st = novaIgra(M, 'srednje', { seed: 7 });
  pustiTalas(st);
  st.izaslo = talas('carsija', 1).grupe.map((g) => g.broj);
  return st;
}

/** Toranj 9 m bočno od puta, `s` metara od početka mape. */
function toranj(st: Stanje, vrsta: VrstaTornja, grane: [number, number] = [0, 0], s = 80): Toranj {
  const q = polozaj(stazeMape(M)[0], J0 + s);
  const t: Toranj = {
    id: st.sljedeciId++, vrsta, x: q.x + Math.cos(q.ugao) * 9, z: q.z - Math.sin(q.ugao) * 9, meta: 'prvi', punjenje: 0, omamljen: 0,
    ugao: 0, ulozeno: 0, pobijedio: 0, grane, dodatni: {}, ciklus: 0, sposobnost: 0, kasa: 0,
  };
  st.tornjevi.push(t);
  return t;
}
const harmonikas = (st: Stanje, grane: [number, number] = [0, 0], s = 80) => toranj(st, 'harmonikas', grane, s);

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
const pogodjeni = (ev: Dogadjaj[]) => new Set(ev.flatMap((e) => (e.t === 'pogodak' ? [e.cilj] : [])));
const krugovi = (ev: Dogadjaj[]) => ev.flatMap((e) => (e.t === 'krug' ? [e.oblik] : []));
const steta = (p: Protivnik) => p.maxHp - p.hp;

describe('Harmonikaš', () => {
  it('svaki takt čuju svi u krugu, i leteći i oni iza štita, bez projektila', () => {
    const st = uTalasu();
    harmonikas(st);
    const ps = [meta(st), meta(st, 'dron', 76), meta(st, 'specijalci', 84)], daleko = meta(st, 'patrola', 130);
    const ev = tikovi(st, 1);
    expect(st.projektili).toHaveLength(0);
    expect(krugovi(ev)).toEqual(['nota']);
    expect(ps.map(steta)).toEqual([1, 1, 1]);
    expect(steta(daleko)).toBe(0);
    expect(ev.every((e) => e.t !== 'pogodak' || e.tip === 'zvuk')).toBe(true);
    // ritam: tačno jedan takt u svakom intervalu
    expect(krugovi(tikovi(st, (OSNOVNI.interval * 4) / DT))).toHaveLength(4);
  });

  it('nevidljivog sam ne primjećuje, ali ga muzika pogodi kad svira drugima', () => {
    const st = uTalasu();
    const t = harmonikas(st);
    const sipa = meta(st, 'sipa');
    expect(mozeGadjati(t, sipa)).toBe(false);
    expect(krugovi(tikovi(st, 2 / DT))).toEqual([]);
    meta(st);
    tikovi(st, 1);
    expect(steta(sipa)).toBe(1);
  });

  it('A1 tužna pjesma: svi u krugu stalno idu 20 % sporije, a van njega ne', () => {
    const st = uTalasu();
    harmonikas(st, [1, 0]);
    const p = meta(st), daleko = meta(st, 'patrola', 130);
    p.brzina = 0.01; // da ostane u krugu
    tikovi(st, 1);
    for (let i = 0; i < 6 / DT; i++) { korak(st); expect(brzinaSada(p)).toBeCloseTo(0.008); }
    expect(daleko.usporen).toBeLessThanOrEqual(0);
  });

  it('A2 svaki 4. takt svi sjednu i plaču 1 s; bossovi ne', () => {
    const st = uTalasu();
    harmonikas(st, [2, 0]);
    const p = meta(st), boss = meta(st, 'kolona', 78, { hp: 5000 });
    const ev = tikovi(st, 1 + (OSNOVNI.interval * 7) / DT);
    expect(krugovi(ev)).toEqual(['nota', 'nota', 'nota', 'suze', 'nota', 'nota', 'nota', 'suze']);
    expect(p.omamljen).toBeGreaterThan(0.9);
    expect(boss.omamljen).toBeLessThanOrEqual(0);
    tikovi(st, 1.05 / DT);
    expect(p.omamljen).toBeLessThanOrEqual(0);
  });

  it('A2 dva Harmonikaša ne mogu držati istog protivnika bez prestanka', () => {
    const st = uTalasu();
    for (let i = 0; i < 4; i++) harmonikas(st, [2, 0]).ciklus = i;
    const p = meta(st);
    let stao = 0;
    const n = 20 / DT;
    for (let i = 0; i < n; i++) { korak(st); if (p.omamljen > 0) stao++; }
    expect(stao / n).toBeLessThanOrEqual(1 / (1 + PREDAH) + 0.05);
  });

  it('A3 otkriva nevidljive i drugim tornjevima, bez Golubara, i prekida obnavljanje', () => {
    const st = uTalasu();
    const cevap = toranj(st, 'cevabdzija', [0, 0], 86);
    const sipa = meta(st, 'sipa'), dezurni = meta(st, 'dezurni', 82);
    tikovi(st, 30);
    expect(mozeGadjati(cevap, sipa)).toBe(false);
    dezurni.hp -= 100;
    harmonikas(st, [3, 0]);
    tikovi(st, 1);
    expect(mozeGadjati(cevap, sipa)).toBe(true);
    expect(dezurni.bezObnove).toBeGreaterThan(0);
    // van kruga ostaje nevidljiv
    const daleko = meta(st, 'sipa', 130);
    tikovi(st, 5);
    expect(daleko.otkriven).toBe(false);
  });

  it('A3 sam počne svirati i kad u krugu nema nikoga vidljivog', () => {
    const st = uTalasu();
    harmonikas(st, [3, 0]);
    const sipa = meta(st, 'sipa');
    tikovi(st, 1);
    expect(steta(sipa)).toBe(1);
  });

  it('A4 dugme: svi na mapi upola sporiji 6 s, i bossovi', () => {
    const st = uTalasu();
    harmonikas(st, [4, 0]).punjenje = 1e9;
    const ps = [meta(st, 'patrola', 20, { hoda: true }), meta(st, 'komandir', 150, { hoda: true })];
    const prije = ps.map(brzinaSada);
    expect(sposobnosti(st)).toMatchObject([{ kod: 'sevdalinka', spremno: 1 }]);
    expect(upotrijebi(st, 'sevdalinka')).toMatchObject({ ok: true });
    expect(ps.map(brzinaSada)).toEqual(prije.map((b) => b * (1 - SPOSOBNOSTI.sevdalinka.sporije)));
    tikovi(st, 5.9 / DT);
    expect(brzinaSada(ps[1])).toBe(prije[1] / 2);
    tikovi(st, 0.2 / DT);
    expect(brzinaSada(ps[1])).toBe(prije[1]);
  });

  it('B1 pojačalo je dvostruko jače', () => {
    const st = uTalasu();
    harmonikas(st, [0, 1]);
    const p = meta(st);
    tikovi(st, 1);
    expect(steta(p)).toBe(2 * OSNOVNI.steta);
  });

  it('B2 dugi ton: veći krug, a svakog odgurne samo jednom', () => {
    expect(statistika('harmonikas', [0, 2]).domet).toBeGreaterThan(OSNOVNI.domet);
    const st = uTalasu();
    harmonikas(st, [0, 2]);
    const p = meta(st), boss = meta(st, 'komandir', 82), s0 = p.s, b0 = boss.s;
    tikovi(st, 1);
    const pomak = s0 - p.s;
    expect(pomak).toBeGreaterThan(2);
    expect(boss.s).toBe(b0);
    tikovi(st, 5 / DT);
    expect(s0 - p.s).toBe(pomak);
  });

  it('B3 rif skine Specijalcima štit na 3 s, a Pauku oklop', () => {
    const st = uTalasu();
    const t = harmonikas(st, [0, 3]);
    const s = meta(st, 'specijalci'), pauk = meta(st, 'pauk', 78);
    const cevap = toranj(st, 'cevabdzija', [0, 0], 82);
    cevap.meta = 'najjaci';
    s.hp = s.maxHp = 900;
    tikovi(st, 1);
    expect(pauk.bezOklopa).toBe(true);
    expect(steta(pauk)).toBe(3);
    t.punjenje = 1e9;
    // ćevap sada prođe
    const udarci = (ev: Dogadjaj[]) => ev.filter((e) => e.t === 'pogodak' && e.cilj === s.id && e.tip === 'udarac').length;
    expect(udarci(tikovi(st, 2.8 / DT))).toBeGreaterThan(1);
    tikovi(st, 0.5 / DT);
    const kasnije = tikovi(st, 3 / DT);
    expect(udarci(kasnije)).toBe(0);
    expect(kasnije).toContainEqual({ t: 'odbijeno', cilj: s.id });
  });

  it('B3 bez rifa ostaje štit: voda je i dalje dvostruko jača, udarac ništa', () => {
    const st = uTalasu();
    harmonikas(st, [0, 2]);
    toranj(st, 'cevabdzija', [0, 0], 82);
    const s = meta(st, 'specijalci');
    const ev = tikovi(st, 3 / DT);
    expect(ev.filter((e) => e.t === 'pogodak' && e.cilj === s.id && e.tip === 'udarac')).toHaveLength(0);
  });

  it('B4 dugme: udarni val udari i omami sve u velikom krugu, bossa samo udari', () => {
    const st = uTalasu();
    const t = harmonikas(st, [0, 4]);
    t.punjenje = 1e9;
    const blizu = meta(st, 'patrola', 95), boss = meta(st, 'komandir', 85), slab = meta(st, 'parking', 80, { hp: 1 });
    const daleko = dodajProtivnika(st, 'patrola', 0, stazeMape(M)[0].pocetak);
    const r = upotrijebi(st, 'koncert');
    expect(r).toMatchObject({ ok: true });
    expect(r.ok && r.ev.some((e) => e.t === 'pao' && e.id === slab.id)).toBe(true);
    expect(st.protivnici).not.toContain(slab);
    expect(t.pobijedio).toBe(1);
    expect(steta(blizu)).toBe(SPOSOBNOSTI.koncert.steta);
    expect(blizu.omamljen).toBe(SPOSOBNOSTI.koncert.omama);
    expect(steta(boss)).toBe(SPOSOBNOSTI.koncert.steta);
    expect(boss.omamljen).toBe(0);
    expect(steta(daleko)).toBe(0);
    expect(upotrijebi(st, 'koncert')).toEqual({ ok: false, razlog: 'puni-se' });
  });

  it('samo zvuk udara: nijedan protivnik nije otporan na njega', () => {
    for (const p of Object.values(PROTIVNICI)) expect(p.steta?.zvuk ?? 1).toBeGreaterThan(0);
  });

  it('sačuvana partija s Harmonikašem se nastavi istim tokom', () => {
    const st = novaIgra(M, 'srednje', { seed: 7 });
    st.talas = 11;
    harmonikas(st, [2, 4]);
    const st2 = ucitaj(M, JSON.parse(JSON.stringify(sacuvaj(st))));
    expect(st2.tornjevi).toMatchObject([{ vrsta: 'harmonikas', grane: [2, 4] }]);
    for (const s of [st, st2]) pustiTalas(s);
    const a = tikovi(st, 20 / DT), b = tikovi(st2, 20 / DT);
    expect(pogodjeni(a).size).toBeGreaterThan(5);
    expect(st2.novac).toBe(st.novac);
    expect(b.map((e) => e.t)).toEqual(a.map((e) => e.t));
  });
});

describe('otključavanje Harmonikaša', () => {
  /** Spisak mapa kakav će biti kad Bezistan stigne. */
  const saBezistanom = POPIS.some((m) => m.id === 'bezistan') ? POPIS : [...POPIS, { id: 'bezistan', cetvrt: 'stari-grad' }];
  const sveMape = (popis: Parameters<typeof upisiPobjedu>[3]) =>
    popis!.reduce<Napredak>((n, m) => upisiPobjedu(n, m.id, 'lako', popis).napredak, noviNapredak());

  it('dok Bezistana nema među mapama, ostaje zaključan i kad su sve mape pobijeđene', () => {
    const bez = POPIS.filter((m) => m.id !== 'bezistan');
    const n = sveMape(bez);
    expect(trebaZaToranj('harmonikas')).toBe('bezistan');
    expect(dostupniTornjevi(n)).not.toContain('harmonikas');
    expect(dostupniTornjevi(n)).toContain('kazandzija');
    for (const m of bez) expect(tornjeviPrviPut(m.id, bez)).not.toContain('harmonikas');
    // i igra s tim tornjevima se normalno otvori, a zaključan se ne može postaviti
    expect(novaIgra(M, 'lako', { dostupni: dostupniTornjevi(n) }).dostupni).not.toContain('harmonikas');
  });

  it('kad se Bezistan pojavi, prva pobjeda na njemu ga otključa bez ijedne druge izmjene', () => {
    const prije = POPIS.filter((m) => m.id !== 'bezistan').reduce<Napredak>((n, m) => upisiPobjedu(n, m.id, 'lako', saBezistanom).napredak, noviNapredak());
    const r = upisiPobjedu(prije, 'bezistan', 'srednje', saBezistanom);
    expect(r.novo.tornjevi).toEqual(['harmonikas']);
    expect(dostupniTornjevi(r.napredak)).toContain('harmonikas');
    expect(upisiPobjedu(r.napredak, 'bezistan', 'tesko', saBezistanom).novo.tornjevi).toEqual([]);
  });

  it('otključan je tačno onda kad je Bezistan među mapama i pobijeđen', () => {
    // važi i sada (mape nema) i poslije spajanja s njom
    expect(dostupniTornjevi(sveMape(POPIS)).includes('harmonikas')).toBe(POPIS.some((m) => m.id === 'bezistan'));
  });

  it('medalja s Bezistana u sačuvanom napretku ne smeta igri koja tu mapu još nema', () => {
    const n = procitajNapredak({ verzija: 1, medalje: { bascarsija: ['lako'], bezistan: ['lako'] }, najvisiTalas: { bezistan: 40 } });
    expect(n.medalje.bascarsija).toEqual(['lako']);
    expect(dostupniTornjevi(n).includes('harmonikas')).toBe(POPIS.some((m) => m.id === 'bezistan'));
  });
});
