import { describe, expect, it } from 'vitest';
import { NADOGRADNJE, SPOSOBNOSTI } from '../data/nadogradnje';
import { PROTIVNICI, zdravljeSloja } from '../data/protivnici';
import { talas } from '../data/talasi';
import { cijena } from '../data/tornjevi';
import { ucitajMapu } from '../maps';
import {
  DT, brzinaSada, cijenaNadogradnje, dodajProtivnika, isprazniKasu, isprazniSveKase, kase, korak, nadogradi, nanesiStetu, novaIgra,
  prodajToranj, pustiTalas, sacuvaj, sposobnosti, ucitaj, upotrijebi, zaradaTornja,
} from './igra';
import { mozeGadjati } from './mete';
import { polozaj, stazeMape } from './put';
import { dozvoljeno, statistika } from './statistika';
import { VRSTE_TORNJEVA, type Dogadjaj, type Protivnik, type Stanje, type Toranj, type VrstaProtivnika, type VrstaTornja } from './types';

const M = await ucitajMapu('bascarsija');
const J0 = M.putevi[0].jezgro[0];

/** Stanje usred talasa 1 u kojem su svi već izašli, pa su na putu samo protivnici iz testa. */
function uTalasu(): Stanje {
  const st = novaIgra(M, 'srednje', { seed: 7 });
  pustiTalas(st);
  st.izaslo = talas('carsija', 1).grupe.map((g) => g.broj);
  return st;
}

/** Tačka na vidljivom dijelu puta (s metara od njegovog početka). */
const tacka = (s: number) => polozaj(stazeMape(M)[0], J0 + s);

/** Toranj `d` metara bočno od tačke puta s (bez provjere mjesta i novca). */
function toranj(st: Stanje, vrsta: VrstaTornja, grane: [number, number] = [0, 0], s = 80, d = 9): Toranj {
  const q = tacka(s);
  const t: Toranj = {
    id: st.sljedeciId++, vrsta, x: q.x + Math.cos(q.ugao) * d, z: q.z - Math.sin(q.ugao) * d, meta: 'prvi', punjenje: 0, omamljen: 0,
    ugao: 0, ulozeno: 0, pobijedio: 0, grane, dodatni: {}, ciklus: 0, sposobnost: 0, kasa: 0,
  };
  st.tornjevi.push(t);
  return t;
}

/** Protivnik na tački puta s; `hp` ga čini izdržljivim, `stoji` ga zaustavi. */
function protivnik(st: Stanje, vrsta: VrstaProtivnika, s = 80, o: { hp?: number; stoji?: boolean } = {}): Protivnik {
  const p = dodajProtivnika(st, vrsta, 0, J0 + s);
  if (o.hp) { p.hp = o.hp; p.maxHp = o.hp; }
  if (o.stoji) p.brzina = 0;
  return p;
}

function tikovi(st: Stanje, n: number): Dogadjaj[] {
  const ev: Dogadjaj[] = [];
  for (let i = 0; i < n; i++) ev.push(...korak(st));
  return ev;
}

const pogodjeni = (ev: Dogadjaj[]) => new Set(ev.flatMap((e) => (e.t === 'pogodak' ? [e.cilj] : [])));
const krugovi = (ev: Dogadjaj[]) => ev.flatMap((e) => (e.t === 'krug' ? [e.oblik] : []));

/** Završi talas bez protivnika (za zaradu i punjenje u talasima). */
function zavrsiTalas(st: Stanje): Dogadjaj[] {
  pustiTalas(st);
  st.izaslo = talas('carsija', st.talas).grupe.map((g) => g.broj);
  return korak(st);
}

describe('pravilo grana i cijene', () => {
  it('4/2: treći korak jedne grane zaključa treći i četvrti korak druge', () => {
    const st = novaIgra(M, 'srednje');
    st.novac = 1e6;
    const t = toranj(st, 'cevabdzija');
    for (const g of [0, 0, 1, 1] as const) expect(nadogradi(st, t.id, g).ok).toBe(true);
    expect(t.grane).toEqual([2, 2]);
    expect(nadogradi(st, t.id, 0).ok).toBe(true);
    expect(nadogradi(st, t.id, 1)).toEqual({ ok: false, razlog: 'zakljucano' });
    expect(nadogradi(st, t.id, 0).ok).toBe(true);
    expect(t.grane).toEqual([4, 2]);
    expect(nadogradi(st, t.id, 0)).toEqual({ ok: false, razlog: 'zakljucano' });
    expect([dozvoljeno(3, 3), dozvoljeno(4, 2), dozvoljeno(2, 4), dozvoljeno(5, 0)]).toEqual([false, true, true, false]);
  });

  it('nadogradnja košta po težini, treba novac i ulazi u prodaju (70 %)', () => {
    const st = novaIgra(M, 'lako');
    const t = toranj(st, 'cevabdzija');
    st.novac = 50;
    expect(nadogradi(st, t.id, 0)).toEqual({ ok: false, razlog: 'novac' });
    st.novac = 1000;
    const c = cijenaNadogradnje(st, t, 0)!;
    expect(c).toBe(cijena(NADOGRADNJE.cevabdzija[0].koraci[0].cijena, 'lako'));
    nadogradi(st, t.id, 0);
    expect(st.novac).toBe(1000 - c);
    expect(t.ulozeno).toBe(c);
    expect(prodajToranj(st, t.id)).toBe(Math.round(c * 0.7));
  });

  it('svaka dozvoljena kombinacija ima statistiku; dugme je samo na 4. koracima iz plana', () => {
    for (const v of VRSTE_TORNJEVA) {
      for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) if (dozvoljeno(a, b)) expect(statistika(v, [a, b]).domet).toBeGreaterThanOrEqual(0);
      for (const g of NADOGRADNJE[v]) {
        g.koraci.forEach((k, i) => {
          expect(k.naziv.length && k.opis.length && k.cijena > 0).toBeTruthy();
          if (i < 3) expect(k.izmjene.sposobnost).toBeUndefined();
        });
      }
    }
    const dugmad = VRSTE_TORNJEVA.flatMap((v) => NADOGRADNJE[v].map((g, i) => (g.koraci[3].izmjene.sposobnost ? `${v}:${'AB'[i]}` : '')).filter(Boolean));
    expect(dugmad).toEqual(['cevabdzija:A', 'nana:A', 'nana:B', 'golubar:B', 'sebilj:A', 'sebilj:B', 'suvenirnica:B', 'kazandzija:B', 'harmonikas:A', 'harmonikas:B', 'sahisti:B']);
  });
});

describe('Ćevabdžija', () => {
  it('A1 baca lepezu od 3; A2 ćevap probija 3 protivnika', () => {
    const st = uTalasu();
    toranj(st, 'cevabdzija', [1, 0]);
    for (let i = 0; i < 3; i++) protivnik(st, 'patrola', 80, { hp: 50, stoji: true });
    tikovi(st, 1);
    expect(st.projektili).toHaveLength(3);
    expect(pogodjeni(tikovi(st, 40)).size).toBe(1);

    const st2 = uTalasu();
    toranj(st2, 'cevabdzija', [2, 0]);
    for (let i = 0; i < 3; i++) protivnik(st2, 'patrola', 80, { hp: 50, stoji: true });
    expect(pogodjeni(tikovi(st2, 40)).size).toBe(3);
  });

  it('A3 somun se na meti raspadne u 10 ćevapa', () => {
    const st = uTalasu();
    toranj(st, 'cevabdzija', [3, 0]);
    protivnik(st, 'patrola', 80, { hp: 50, stoji: true });
    let ev: Dogadjaj[] = [];
    for (let i = 0; i < 40 && !krugovi(ev).includes('somun'); i++) ev = korak(st);
    expect(krugovi(ev)).toContain('somun');
    expect(st.projektili.filter((p) => p.oblik === 'cevap' && p.ravno).length).toBeGreaterThanOrEqual(10);
  });

  it('B1 pali (Dežurni se ne obnavlja), B2 od luka uspori 25 %', () => {
    const st = uTalasu();
    toranj(st, 'cevabdzija', [0, 2]);
    const p = protivnik(st, 'dezurni', 80, { hp: 40 });
    for (let i = 0; i < 60 && p.gori <= 0; i++) korak(st);
    expect(p.gori).toBeGreaterThan(0);
    expect(p.usporen).toBeGreaterThan(0);
    expect(brzinaSada(p)).toBeCloseTo(PROTIVNICI.dezurni.brzina * 0.75);
    st.tornjevi = [];
    const hp = p.hp;
    tikovi(st, 60);
    expect(p.hp).toBeLessThan(hp);
  });

  it('B3 žar prsne u krug, a vatra pogađa i Specijalce', () => {
    const st = uTalasu();
    toranj(st, 'cevabdzija', [0, 3]);
    const a = protivnik(st, 'specijalci', 80, { hp: 50, stoji: true }), b = protivnik(st, 'specijalci', 81, { hp: 50, stoji: true });
    const ev = tikovi(st, 40);
    expect(krugovi(ev)).toContain('zar');
    expect(a.hp).toBeLessThan(50);
    expect(b.hp).toBeLessThan(50);
  });

  it('B4 Mangal istopi oklop Pauku', () => {
    const st = uTalasu();
    toranj(st, 'cevabdzija', [0, 4]);
    const p = protivnik(st, 'pauk', 80, { hp: 500, stoji: true });
    const ev = tikovi(st, 30);
    expect(ev.some((e) => e.t === 'plamen')).toBe(true);
    expect(p.bezOklopa).toBe(true);
  });
});

describe('Nana', () => {
  it('A1 široki zamah pogodi sve u luku ispred', () => {
    const st = uTalasu(), st2 = uTalasu();
    toranj(st, 'nana', [0, 0]);
    toranj(st2, 'nana', [1, 0]);
    for (const s of [st, st2]) for (let i = 0; i < 3; i++) protivnik(s, 'patrola', 80 + i, { hp: 50, stoji: true });
    expect(tikovi(st, 1).filter((e) => e.t === 'napad')).toHaveLength(1);
    expect(tikovi(st2, 1).filter((e) => e.t === 'napad')).toHaveLength(3);
  });

  it('A2 papuča izdaleka omami na 1 s', () => {
    const st = uTalasu();
    toranj(st, 'nana', [2, 0], 80, 25);
    const p = protivnik(st, 'patrola', 80, { hp: 50 });
    for (let i = 0; i < 90 && p.omamljen <= 0; i++) korak(st);
    expect(p.omamljen).toBeGreaterThan(0);
    expect(brzinaSada(p)).toBe(0);
  });

  it('A2 papuča prekine Dežurnom obnavljanje na 3 s', () => {
    const st = uTalasu();
    toranj(st, 'nana', [2, 0], 80, 25);
    const p = protivnik(st, 'dezurni', 80, { hp: 500, stoji: true });
    for (let i = 0; i < 120 && p.bezObnove <= 0; i++) korak(st);
    expect(p.omamljen).toBeGreaterThan(0);
    expect(p.bezObnove).toBeGreaterThan(2.9);
  });

  it('A3 prvi udarac vrati protivnika unazad, svakog samo jednom', () => {
    const st = uTalasu();
    toranj(st, 'nana', [3, 0]);
    const p = protivnik(st, 'dezurni', 80, { hp: 50 });
    const s0 = p.s;
    korak(st);
    expect(p.odgurnut).toBe(true);
    expect(p.s).toBeLessThan(s0 - 3);
    const s1 = p.s;
    tikovi(st, 80);
    expect(p.s).toBeGreaterThan(s1);
  });

  it('B1–B2 baca pite redom: burek, sirnica (usporava), krompiruša (omami)', () => {
    const st = uTalasu();
    toranj(st, 'nana', [0, 2], 80, 25);
    const p = protivnik(st, 'patrola', 80, { hp: 500, stoji: true });
    const ev: Dogadjaj[] = [];
    let uspori = 0, omama = 0;
    for (let i = 0; i < 300; i++) { ev.push(...korak(st)); uspori = Math.max(uspori, p.uspori); omama = Math.max(omama, p.omamljen); }
    expect(krugovi(ev).slice(0, 3)).toEqual(['burek', 'sirnica', 'krompirusa']);
    expect(uspori).toBeCloseTo(0.4);
    expect(omama).toBeGreaterThan(0);
  });

  it('B3 tepsija odmah obori sitne, ali samo jedan sloj', () => {
    const st = uTalasu();
    toranj(st, 'nana', [0, 3], 80, 25);
    const p = protivnik(st, 'dezurni', 80, { stoji: true });
    let ev: Dogadjaj[] = [];
    while (!ev.some((e) => e.t === 'pogodak')) ev = korak(st);
    expect(p.hp).toBeLessThanOrEqual(0);
    expect(st.protivnici).toMatchObject([{ vrsta: 'saobracajac', hp: zdravljeSloja('saobracajac') }]);
  });
});

describe('Golubar', () => {
  it('A1 gađa 4 mete', () => {
    const st = uTalasu();
    toranj(st, 'golubar', [1, 0]);
    for (let i = 0; i < 5; i++) protivnik(st, 'patrola', 76 + i * 2, { hp: 50, stoji: true });
    expect(tikovi(st, 1).filter((e) => e.t === 'napad')).toHaveLength(4);
  });

  it('A2 vidi SIPU i otkriva je svim tornjevima u dometu', () => {
    const st = uTalasu();
    const c = toranj(st, 'cevabdzija', [0, 0], 80, -9);
    const p = protivnik(st, 'sipa', 80, { hp: 50, stoji: true });
    korak(st);
    expect(mozeGadjati(c, p)).toBe(false);
    toranj(st, 'golubar', [2, 0]);
    korak(st);
    expect(p.otkriven).toBe(true);
    expect(mozeGadjati(c, p)).toBe(true);
  });

  it('A3 označeni prima 25 % više štete od svih', () => {
    const st = uTalasu();
    toranj(st, 'golubar', [3, 0]);
    const p = protivnik(st, 'patrola', 80, { hp: 500, stoji: true });
    for (let i = 0; i < 60 && p.oznacen <= 0; i++) korak(st);
    expect(p.oznacen).toBeGreaterThan(0);
    expect(nanesiStetu(st, p, 4, 'udarac')).toContainEqual(expect.objectContaining({ t: 'pogodak', steta: 5 }));
  });

  it('A4 gađa po cijeloj mapi; B2 pismo stigne do protivnika van dometa', () => {
    for (const grane of [[4, 0], [0, 2]] as [number, number][]) {
      const st = uTalasu();
      toranj(st, 'golubar', grane, 0);
      const p = protivnik(st, 'patrola', 180, { hp: 50, stoji: true });
      expect(Math.hypot(st.tornjevi[0].x - p.x, st.tornjevi[0].z - p.z)).toBeGreaterThan(statistika('golubar', [0, 0]).domet);
      expect(pogodjeni(tikovi(st, 400)).has(p.id)).toBe(true);
    }
  });

  it('B1 tornjevi u dometu napadaju 10 % brže', () => {
    const napadi = (saGolubarom: boolean) => {
      const st = uTalasu();
      const c = toranj(st, 'cevabdzija');
      if (saGolubarom) toranj(st, 'golubar', [0, 1], 80, -12);
      protivnik(st, 'patrola', 80, { hp: 1e6, stoji: true });
      return tikovi(st, 60 * 30).filter((e) => e.t === 'napad' && e.toranj === c.id).length;
    };
    const bez = napadi(false), sa = napadi(true);
    expect(sa / bez).toBeGreaterThan(1.07);
    expect(sa / bez).toBeLessThan(1.13);
  });

  it('B3 paket s kajmakom usporava i nanosi štetu u krug', () => {
    const st = uTalasu();
    toranj(st, 'golubar', [0, 3]);
    const p = protivnik(st, 'patrola', 80, { hp: 500, stoji: true });
    let uspori = 0;
    const ev: Dogadjaj[] = [];
    for (let i = 0; i < 120; i++) { ev.push(...korak(st)); uspori = Math.max(uspori, p.uspori); }
    expect(krugovi(ev)).toContain('paket');
    expect(uspori).toBeCloseTo(0.3);
  });
});

describe('Sebilj', () => {
  it('A1 prskalica pogodi sve u krugu; A2 voda uspori 40 %', () => {
    const st = uTalasu();
    toranj(st, 'sebilj', [2, 0]);
    const ps = [0, 1, 2].map((i) => protivnik(st, 'patrola', 79 + i, { hp: 50, stoji: true }));
    const ev = tikovi(st, 1);
    expect(krugovi(ev)).toContain('voda');
    for (const p of ps) { expect(pogodjeni(ev).has(p.id)).toBe(true); expect(p.uspori).toBeCloseTo(0.4); }
  });

  it('A3 zaledi obične, a bossa samo uspori', () => {
    const st = uTalasu();
    toranj(st, 'sebilj', [3, 0]);
    const p = protivnik(st, 'patrola', 80, { hp: 50 }), k = protivnik(st, 'komandir', 80);
    korak(st);
    expect(p.zaledjen).toBeGreaterThan(0);
    expect(brzinaSada(p)).toBe(0);
    expect(k.zaledjen).toBe(0);
    expect(brzinaSada(k)).toBeCloseTo(PROTIVNICI.komandir.brzina * 0.5);
  });

  it('B1 mlaz gađa i zrak i prolazi kroz sve', () => {
    const st = uTalasu();
    const s0 = toranj(st, 'sebilj', [0, 0], 120), s1 = toranj(st, 'sebilj', [0, 1]);
    const dron = protivnik(st, 'dron', 120);
    expect([mozeGadjati(s0, dron), mozeGadjati(s1, dron)]).toEqual([false, true]);
    st.protivnici = [];
    st.tornjevi = [s1];
    for (let i = 0; i < 4; i++) protivnik(st, 'patrola', 80, { hp: 50, stoji: true });
    expect(pogodjeni(tikovi(st, 30)).size).toBe(4);
  });

  it('B2 vrati protivnika 2 s unazad, svakog jednom', () => {
    const st = uTalasu();
    toranj(st, 'sebilj', [0, 2]);
    const p = protivnik(st, 'dezurni', 80, { hp: 100 });
    let s0 = p.s;
    for (let i = 0; i < 60 && !p.vracen; i++) { s0 = p.s; korak(st); }
    expect(p.vracen).toBe(true);
    expect(p.s).toBeLessThan(s0 - PROTIVNICI.dezurni.brzina * 1.5);
  });

  it('B3 obara dronove i spušta helikopter, pa ga gađaju i zemaljski tornjevi', () => {
    const st = uTalasu();
    toranj(st, 'sebilj', [0, 3]);
    protivnik(st, 'patrola', 300, { hp: 1e6, stoji: true }); // da talas ne završi
    const d = protivnik(st, 'dron', 80, { hp: 50, stoji: true });
    tikovi(st, 30);
    expect(d.hp).toBeLessThanOrEqual(0);
    const h = protivnik(st, 'helikopter', 80, { stoji: true });
    const nana = toranj(st, 'nana', [0, 0], 80, -9);
    expect(mozeGadjati(nana, h)).toBe(false);
    for (let i = 0; i < 60 && h.prizemljen <= 0; i++) korak(st);
    expect(h.prizemljen).toBeGreaterThan(0);
    expect(mozeGadjati(nana, h)).toBe(true);
  });
});

describe('Suvenirnica', () => {
  it('grana A: zarada po talasu; Sezona na čaršiji +20 % za sve Suvenirnice', () => {
    const st = novaIgra(M, 'srednje');
    toranj(st, 'suvenirnica', [2, 0]);
    toranj(st, 'suvenirnica', [4, 0], 40);
    expect(zavrsiTalas(st)).toContainEqual(expect.objectContaining({ t: 'kraj-talasa', zarada: Math.round(230 * 1.2) + Math.round(780 * 1.2) }));
  });

  it('A3 Turistička tura: +25 KM za svaku drugu vrstu majstora u krugu, najviše 100 KM', () => {
    const st = novaIgra(M, 'srednje');
    const t = toranj(st, 'suvenirnica', [3, 0]);
    expect(zaradaTornja(st, t)).toEqual({ iznos: 380, vrsta: 0 });
    toranj(st, 'nana', [0, 0], 86);
    toranj(st, 'nana', [0, 0], 72); // ista vrsta se ne broji dvaput
    toranj(st, 'suvenirnica', [0, 0], 74); // ni druga Suvenirnica
    toranj(st, 'golubar', [0, 0], 150); // predaleko
    expect(zaradaTornja(st, t)).toEqual({ iznos: 405, vrsta: 1 });
    for (const v of ['cevabdzija', 'golubar', 'sebilj', 'kazandzija', 'harmonikas'] as const) toranj(st, v, [0, 0], 84);
    expect(zaradaTornja(st, t)).toEqual({ iznos: 480, vrsta: 4 });
    expect(zavrsiTalas(st)).toContainEqual(expect.objectContaining({ t: 'kraj-talasa', zarada: 480 + 80 }));
  });

  it('uz Mjenjačnicu važi širi krug ture', () => {
    expect(statistika('suvenirnica', [3, 0]).domet).toBe(30);
    expect(statistika('suvenirnica', [0, 2]).domet).toBe(25);
    expect(statistika('suvenirnica', [3, 2])).toMatchObject({ domet: 30, mjenjacnica: 1, tura: { iznos: 25, vrsta: 4 } });
  });

  it('tura ostaje i uz Sezonu, uvećana kao i ostala zarada, a uz Kasu ide u kasu', () => {
    const st = novaIgra(M, 'srednje');
    const a = toranj(st, 'suvenirnica', [4, 0]), b = toranj(st, 'suvenirnica', [3, 1], 86);
    toranj(st, 'nana', [0, 0], 83);
    expect(zaradaTornja(st, a).iznos).toBe(Math.round((780 + 25) * 1.2));
    zavrsiTalas(st);
    expect(b.kasa).toBe(Math.round((380 + 25) * 1.2));
  });

  it('B1 kasa raste 10 % po talasu i prazni se dodirom; prodaja vraća i kasu', () => {
    const st = novaIgra(M, 'srednje');
    const t = toranj(st, 'suvenirnica', [0, 1]);
    const novac = st.novac;
    zavrsiTalas(st);
    expect(t.kasa).toBe(80);
    zavrsiTalas(st);
    expect(t.kasa).toBe(88 + 80);
    expect(st.novac).toBe(novac + 51 + 52);
    expect(isprazniKasu(st, t.id)).toBe(168);
    expect(t.kasa).toBe(0);
    zavrsiTalas(st);
    expect(prodajToranj(st, t.id)).toBe(80);
  });

  it('sve kase se prazne odjednom, a tornjevi bez kase se ne broje', () => {
    const st = novaIgra(M, 'srednje');
    toranj(st, 'suvenirnica', [0, 1]);
    toranj(st, 'suvenirnica', [2, 1], 40);
    const prazna = toranj(st, 'suvenirnica', [0, 2], 60);
    toranj(st, 'suvenirnica', [1, 0], 100);
    zavrsiTalas(st);
    isprazniKasu(st, prazna.id);
    expect(kase(st)).toEqual({ broj: 3, ukupno: 80 + 230 });
    const novac = st.novac;
    expect(isprazniSveKase(st)).toBe(310);
    expect(st.novac).toBe(novac + 310);
    expect(kase(st)).toEqual({ broj: 3, ukupno: 0 });
    expect(isprazniSveKase(st)).toBe(0);
  });

  it('B2 Mjenjačnica: +1 KM za svakog ko padne u dometu', () => {
    const st = uTalasu();
    toranj(st, 'suvenirnica', [0, 2]);
    const p = protivnik(st, 'patrola');
    expect(nanesiStetu(st, p, 10, 'udarac')).toContainEqual(expect.objectContaining({ t: 'pao', km: PROTIVNICI.patrola.km + 1 }));
  });

  it('B4 Pazarni dan: 1500 KM odmah, pa se puni 5 talasa', () => {
    const st = novaIgra(M, 'srednje');
    toranj(st, 'suvenirnica', [0, 4]);
    const novac = st.novac;
    expect(upotrijebi(st, 'pazar').ok).toBe(true);
    expect(st.novac).toBe(novac + SPOSOBNOSTI.pazar.iznos);
    expect(upotrijebi(st, 'pazar')).toEqual({ ok: false, razlog: 'puni-se' });
    for (let i = 0; i < 4; i++) zavrsiTalas(st);
    expect(sposobnosti(st)[0].spremno).toBe(0);
    zavrsiTalas(st);
    expect(sposobnosti(st)[0].spremno).toBe(1);
  });
});

describe('sposobnosti (dugme)', () => {
  it('nova je odmah spremna; radi samo u talasu s protivnicima; puni se samo za vrijeme talasa', () => {
    const st = novaIgra(M, 'srednje');
    st.novac = 1e5;
    const t = toranj(st, 'cevabdzija', [3, 0]);
    t.sposobnost = 99;
    nadogradi(st, t.id, 0);
    expect(sposobnosti(st)).toEqual([expect.objectContaining({ kod: 'kisa-cevapa', ukupno: 1, spremno: 1 })]);
    expect(upotrijebi(st, 'kisa-cevapa')).toEqual({ ok: false, razlog: 'nije-talas' });
    pustiTalas(st);
    st.izaslo = talas('carsija', 1).grupe.map((g) => g.broj);
    expect(upotrijebi(st, 'kisa-cevapa')).toEqual({ ok: false, razlog: 'nema-protivnika' });
    protivnik(st, 'patrola', 80, { hp: 1e6, stoji: true });
    expect(upotrijebi(st, 'kisa-cevapa').ok).toBe(true);
    expect(upotrijebi(st, 'kisa-cevapa')).toEqual({ ok: false, razlog: 'puni-se' });
    tikovi(st, 600);
    expect(sposobnosti(st)[0].napunjeno).toBeCloseTo(10 / 45, 2);
  });

  it('kiša ćevapa šteti svima u dometu tornja', () => {
    const st = uTalasu();
    toranj(st, 'cevabdzija', [4, 0]);
    st.tornjevi[0].punjenje = 1e9;
    const ps = [0, 1, 2].map((i) => protivnik(st, 'patrola', 76 + i * 4, { hp: 1000, stoji: true }));
    upotrijebi(st, 'kisa-cevapa');
    tikovi(st, 60 * 3 + 2);
    for (const p of ps) expect(1000 - p.hp).toBeCloseTo(SPOSOBNOSTI['kisa-cevapa'].steta * 12, 0);
  });

  it('Nana se naljutila: bossovima pet puta više štete', () => {
    const st = uTalasu();
    const t = toranj(st, 'nana', [4, 0]);
    const p = protivnik(st, 'patrola', 80, { hp: 1e4, stoji: true }), k = protivnik(st, 'komandir', 80, { hp: 1e4, stoji: true });
    upotrijebi(st, 'nana-ljuta');
    t.punjenje = 1e9;
    t.dodatni = { papuca: 1e9 };
    tikovi(st, 60 * 3 + 2);
    expect((1e4 - k.hp) / (1e4 - p.hp)).toBeCloseTo(SPOSOBNOSTI['nana-ljuta'].bossovima, 1);
  });

  it('Sofra: obični stanu 3 s da jedu, svako jednom; boss ne staje', () => {
    const st = uTalasu();
    const t = toranj(st, 'nana', [0, 4], 80, 14);
    t.punjenje = 1e9;
    protivnik(st, 'patrola', 0, { hp: 1e4, stoji: true });
    expect(upotrijebi(st, 'sofra').ok).toBe(true);
    const z = st.zone[0];
    st.protivnici = [];
    const p = dodajProtivnika(st, 'patrola', z.put, z.s - 4), k = dodajProtivnika(st, 'komandir', z.put, z.s - 4);
    p.hp = p.maxHp = 1e4;
    let jeo = 0;
    for (let i = 0; i < 60 * 8; i++) { korak(st); if (p.jede > 0) jeo += DT; expect(k.jede).toBe(0); }
    expect(jeo).toBeCloseTo(SPOSOBNOSTI.sofra.jede, 1);
    expect(p.s).toBeGreaterThan(z.s + 5);
  });

  it('Sarajevska zima zaledi sve, a bossa uspori; Miljacka nadošla vrati obične 5 s', () => {
    const st = uTalasu();
    toranj(st, 'sebilj', [4, 0], 200);
    toranj(st, 'sebilj', [0, 4], 200);
    st.tornjevi.forEach((t) => { t.punjenje = 1e9; });
    const p = protivnik(st, 'patrola', 100, { hp: 1e4 }), k = protivnik(st, 'komandir', 100), d = protivnik(st, 'dron', 100);
    upotrijebi(st, 'zima');
    expect([p.zaledjen, k.zaledjen]).toEqual([SPOSOBNOSTI.zima.trajanje, 0]);
    expect(brzinaSada(k)).toBeCloseTo(PROTIVNICI.komandir.brzina * 0.5);
    const [sp, sk, sd] = [p.s, k.s, d.s];
    upotrijebi(st, 'poplava');
    expect(p.s).toBeCloseTo(sp - PROTIVNICI.patrola.brzina * SPOSOBNOSTI.poplava.sekundi);
    expect([k.s, d.s]).toEqual([sk, sd]);
  });

  it('Jato s Vijećnice: golubovi svih Golubara se obruše na najjačeg', () => {
    const st = uTalasu();
    toranj(st, 'golubar', [0, 4]);
    toranj(st, 'golubar', [0, 0], 120);
    st.tornjevi.forEach((t) => { t.punjenje = 1e9; t.dodatni = { pismo: 1e9, paket: 1e9 }; });
    protivnik(st, 'patrola', 80, { stoji: true });
    const k = protivnik(st, 'komandir', 90, { hp: 1000, stoji: true });
    expect(upotrijebi(st, 'jato').ok).toBe(true);
    expect(st.projektili.filter((p) => p.cilj === k.id)).toHaveLength(2);
    tikovi(st, 200);
    expect(1000 - k.hp).toBeCloseTo(SPOSOBNOSTI.jato.steta + SPOSOBNOSTI.jato.poGolubaru);
  });
});

describe('čuvanje i determinizam s nadogradnjama', () => {
  it('snimak čuva nadogradnje, kasu i punjenje sposobnosti', () => {
    const st = novaIgra(M, 'srednje');
    const a = toranj(st, 'suvenirnica', [3, 4 - 4]);
    const b = toranj(st, 'suvenirnica', [0, 4], 40);
    zavrsiTalas(st);
    upotrijebi(st, 'pazar');
    b.kasa = 321;
    const u = ucitaj(M, sacuvaj(st)!);
    expect(u.tornjevi.map((t) => [t.grane, t.kasa, t.sposobnost])).toEqual([[a.grane, a.kasa, a.sposobnost], [b.grane, 321, 5]]);
  });

  it('stari snimak s novčićima na mapi: isplate se odmah', () => {
    const s = sacuvaj(novaIgra(M, 'srednje'))!;
    expect(ucitaj(M, { ...s, sitnis: [{ iznos: 25 }, { iznos: 25 }] }).novac).toBe(s.novac + 50);
    expect(s).not.toHaveProperty('sitnis');
  });

  it('ista partija s nadogradnjama i sposobnostima uvijek ide isto', () => {
    const igraj = () => {
      const st = novaIgra(M, 'srednje', { seed: 42 });
      st.novac = 1e5;
      for (const [v, g, s] of [['cevabdzija', [2, 0], 60], ['nana', [0, 3], 90], ['golubar', [3, 0], 120], ['sebilj', [0, 3], 150], ['suvenirnica', [3, 0], 30]] as const) {
        const t = toranj(st, v, [0, 0], s);
        for (let i = 0; i < g[0]; i++) nadogradi(st, t.id, 0);
        for (let i = 0; i < g[1]; i++) nadogradi(st, t.id, 1);
      }
      for (let n = 0; n < 6; n++) {
        pustiTalas(st);
        for (let i = 0; i < 60 * 300 && st.faza === 'talas'; i++) korak(st);
      }
      return JSON.stringify([st.novac, st.zivoti, st.talas, st.rng, st.tornjevi.map((t) => t.pobijedio)]);
    };
    expect(igraj()).toBe(igraj());
  });
});
