import { describe, expect, it } from 'vitest';
import { PROTIVNICI, ukupno, zdravljeSloja } from '../data/protivnici';
import { prviTalasi, sastavTalasa, talas, talasSBossom, trajanjeIzlaska } from '../data/talasi';
import { TORNJEVI, cijena } from '../data/tornjevi';
import { ucitajMapu } from '../maps';
import { CETVRTI } from '../maps/cetvrti';
import { TORANJ_R, doPuta, mozeToranj } from '../maps/tlo';
import type { Mapa, Tacka } from '../maps/types';
import {
  DT, bonusTalasa, dodajProtivnika, doKrajaTalasa, korak, nanesiStetu, nastaviSlobodno, novaIgra,
  postaviToranj, prodajToranj, pustiTalas, sacuvaj, ucitaj,
} from './igra';
import { izaberiMete, mozeGadjati } from './mete';
import { VAN_EKRANA, polozaj, stazeMape } from './put';
import { VRSTE_PROTIVNIKA, VRSTE_TORNJEVA, type Dogadjaj, type Stanje, type Toranj, type VrstaTornja } from './types';

const BASCARSIJA = await ucitajMapu('bascarsija');
const FERHADIJA = await ucitajMapu('ferhadija');

/** Mjesta za toranj blizu puta, sortirana po udaljenosti od tačke (x, z). */
function mjesta(m: Mapa, x: number, z: number, doPutaMax = 16): Tacka[] {
  const s = m.slobodno, out: Tacka[] = [];
  for (let j = 0; j < s.visina; j++) {
    for (let i = 0; i < s.sirina; i++) {
      const px = s.x0 + (i + 0.5) * s.korak, pz = s.z0 + (j + 0.5) * s.korak;
      if (doPuta(m, px, pz) > doPutaMax || !mozeToranj(m, px, pz)) continue;
      if (out.every(([a, b]) => Math.hypot(a - px, b - pz) >= TORANJ_R * 2)) out.push([px, pz]);
    }
  }
  return out.sort((a, b) => Math.hypot(a[0] - x, a[1] - z) - Math.hypot(b[0] - x, b[1] - z));
}

/** Toranj bez provjere mjesta i novca (za testove osobina). */
function toranj(st: Stanje, vrsta: VrstaTornja, x: number, z: number): Toranj {
  const t: Toranj = {
    id: st.sljedeciId++, vrsta, x, z, meta: 'prvi', punjenje: 0, omamljen: 0, ugao: 0, ulozeno: 0, pobijedio: 0,
    grane: [0, 0], dodatni: {}, ciklus: 0, sposobnost: 0, kasa: 0,
  };
  st.tornjevi.push(t);
  return t;
}

/** Stanje usred talasa 1 u kojem su svi već izašli, pa su na putu samo protivnici iz testa. */
function uTalasu(m = BASCARSIJA): Stanje {
  const st = novaIgra(m, 'srednje');
  pustiTalas(st);
  st.izaslo = talas('carsija', 1).grupe.map((g) => g.broj);
  return st;
}

function tikovi(st: Stanje, n: number): Dogadjaj[] {
  const ev: Dogadjaj[] = [];
  for (let i = 0; i < n; i++) ev.push(...korak(st));
  return ev;
}

const broj = (ev: Dogadjaj[], t: Dogadjaj['t']) => ev.filter((e) => e.t === t).length;

describe('put', () => {
  const st = stazeMape(BASCARSIJA)[0];
  const p = BASCARSIJA.putevi[0];

  it('položaj ide od prve do posljednje tačke i ne izlazi van puta', () => {
    const L = st.duz[st.duz.length - 1];
    expect(polozaj(st, 0)).toMatchObject({ x: p.tacke[0][0], z: p.tacke[0][1] });
    const k = polozaj(st, L + 50), z = p.tacke[p.tacke.length - 1];
    expect(k.x).toBeCloseTo(z[0]);
    expect(k.z).toBeCloseTo(z[1]);
    expect(polozaj(st, -10)).toMatchObject(polozaj(st, 0));
  });

  it('pomak duž puta odgovara pređenom putu', () => {
    const a = polozaj(st, 100), b = polozaj(st, 101);
    expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeCloseTo(1, 1);
  });

  it('protivnik se pojavi prije vidljivog dijela i prođe poslije njega', () => {
    expect(st.pocetak).toBeCloseTo(p.jezgro[0] - VAN_EKRANA);
    expect(st.kraj).toBeCloseTo(p.jezgro[1] + VAN_EKRANA);
  });
});

describe('podaci', () => {
  it('svaki protivnik ima zdravlje, brzinu i nagradu', () => {
    for (const v of VRSTE_PROTIVNIKA) {
      const p = PROTIVNICI[v];
      expect(p.hp, v).toBeGreaterThan(0);
      expect(p.brzina, v).toBeGreaterThan(0);
      expect(p.km, v).toBeGreaterThan(0);
    }
  });

  it('KM (sa svim slojevima) i životi su kao u planu (§5)', () => {
    const plan: [keyof typeof PROTIVNICI, number, number | 'sve'][] = [
      ['parking', 2, 1], ['patrola', 4, 2], ['saobracajac', 6, 3], ['sipa', 6, 3], ['dezurni', 8, 4], ['dron', 1, 1],
      ['specijalci', 10, 5], ['sef', 20, 10], ['pauk', 19, 8], ['marica', 25, 12], ['helikopter', 30, 15],
      ['komandir', 150, 50], ['kolona', 620, 'sve'],
    ];
    for (const [v, km, z] of plan) expect([ukupno(v).km, PROTIVNICI[v].zivoti], v).toEqual([km, z]);
  });

  it('cijene tornjeva su iz plana i mijenjaju se s težinom', () => {
    expect(VRSTE_TORNJEVA.map((v) => TORNJEVI[v].cijena)).toEqual([200, 350, 250, 400, 600, 300, 450, 350]);
    expect(['lako', 'srednje', 'tesko'].map((t) => cijena(200, t as 'lako'))).toEqual([170, 200, 220]);
  });

  it('talasi Čaršije su isti kao kad su medalje osvojene (otisak prvih 80)', () => {
    // ako se namjerno mijenjaju, stare medalje i sačuvane partije više ne znače isto
    const s = JSON.stringify(Array.from({ length: 80 }, (_, i) => talas('carsija', i + 1)));
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0;
    expect(h).toBe(747380721);
    expect(prviTalasi('carsija')).toEqual({
      parking: 1, patrola: 3, saobracajac: 6, dron: 8, dezurni: 10, sipa: 14, pauk: 15, specijalci: 18,
      komandir: 20, sef: 20 /* izađe iz Komandira */, marica: 23, helikopter: 27, kolona: 40, dzip: 40,
    });
  });

  it.each(CETVRTI.map((c) => c.id))('%s: talasi 1–60 postoje i ne izlaze predugo', (c) => {
    for (let n = 1; n <= 60; n++) {
      const t = talas(c, n);
      expect(t.grupe.length, `talas ${n}`).toBeGreaterThan(0);
      expect(trajanjeIzlaska(t)).toBeLessThan(120);
    }
    expect(() => talas(c, 0)).toThrow();
  });

  it('bossovi dolaze u svojim talasima, a Slobodna igra je sve jača', () => {
    const sBossom = Array.from({ length: 50 }, (_, i) => i + 1).filter((n) => talasSBossom(talas('carsija', n)));
    expect(sBossom).toEqual([20, 30, 40, 45, 50]);
    expect(talas('carsija', 50).hpMnozilac).toBe(1);
    expect(talas('carsija', 55).hpMnozilac).toBeGreaterThan(talas('carsija', 51).hpMnozilac);
  });
});

describe('najava talasa', () => {
  it('boss je prvi, pa novi protivnici, pa najjači; iste grupe se saberu', () => {
    const d8 = sastavTalasa('carsija', 8);
    expect(d8.map((d) => [d.vrsta, d.broj, d.novo])).toEqual([['dron', 12, true], ['parking', 30, false]]);
    const d20 = sastavTalasa('carsija', 20);
    expect(d20[0]).toEqual({ vrsta: 'komandir', broj: 1, oprema: false, boss: true, novo: true });
    expect(d20.at(-1)!.vrsta).toMatch(/dron|parking/);
    expect(sastavTalasa('carsija', 30)[0]).toMatchObject({ vrsta: 'komandir', oprema: true, novo: false });
    // i u Slobodnoj igri, gdje niko nije nov
    expect(sastavTalasa('carsija', 70).some((d) => d.novo)).toBe(false);
  });
});

describe('partija i novac', () => {
  it('težina određuje živote, broj talasa i cijene', () => {
    expect(novaIgra(BASCARSIJA, 'lako')).toMatchObject({ zivoti: 150, brojTalasa: 30, novac: 650, faza: 'priprema', talas: 0 });
    expect(novaIgra(BASCARSIJA, 'srednje')).toMatchObject({ zivoti: 100, brojTalasa: 40 });
    expect(novaIgra(BASCARSIJA, 'tesko')).toMatchObject({ zivoti: 50, brojTalasa: 50 });
  });

  it('toranj se postavlja samo na slobodno tlo, za novac, i ne preko drugog', () => {
    const st = novaIgra(BASCARSIJA, 'srednje', { dostupni: ['cevabdzija', 'nana', 'golubar'] });
    const [x, z] = mjesta(BASCARSIJA, 0, 0)[0];
    const naPutu = BASCARSIJA.putevi[0].tacke[200];
    expect(postaviToranj(st, 'cevabdzija', naPutu[0], naPutu[1])).toEqual({ ok: false, razlog: 'mjesto' });
    expect(postaviToranj(st, 'sebilj', x, z)).toEqual({ ok: false, razlog: 'zakljucan' });
    const r = postaviToranj(st, 'cevabdzija', x, z);
    expect(r.ok).toBe(true);
    expect(st.novac).toBe(450);
    expect(postaviToranj(st, 'nana', x + 3, z)).toEqual({ ok: false, razlog: 'mjesto' });
    st.novac = 100;
    expect(postaviToranj(st, 'golubar', ...mjesta(BASCARSIJA, 0, 0)[1])).toEqual({ ok: false, razlog: 'novac' });
  });

  it('prodaja vraća 70 % uloženog', () => {
    const st = novaIgra(BASCARSIJA, 'lako');
    const r = postaviToranj(st, 'cevabdzija', ...mjesta(BASCARSIJA, 0, 0)[0]);
    if (!r.ok) throw new Error(r.razlog);
    expect(st.novac).toBe(650 - 170);
    expect(prodajToranj(st, r.toranj.id)).toBe(119);
    expect(st.novac).toBe(650 - 170 + 119);
    expect(st.tornjevi).toHaveLength(0);
    expect(prodajToranj(st, r.toranj.id)).toBeNull();
  });

  it('bez tornjeva svi protivnici talasa 1 prođu; na kraju bonus 50 + broj talasa', () => {
    const st = novaIgra(BASCARSIJA, 'srednje');
    expect(pustiTalas(st)).toBe(true);
    expect(pustiTalas(st)).toBe(false);
    const ev = doKrajaTalasa(st);
    expect(broj(ev, 'pojavio')).toBe(20);
    expect(broj(ev, 'prosao')).toBe(20);
    expect(st.zivoti).toBe(80);
    expect(st.novac).toBe(650 + bonusTalasa(1));
    expect(ev.at(-1)).toEqual({ t: 'kraj-talasa', talas: 1, bonus: 51, zarada: 0 });
    expect(st.faza).toBe('priprema');
  });

  it('tornjevi obaraju protivnike i zarađuju KM', () => {
    const st = novaIgra(BASCARSIJA, 'srednje');
    const pocetak = polozaj(stazeMape(BASCARSIJA)[0], BASCARSIJA.putevi[0].jezgro[0] + 60);
    for (const m of mjesta(BASCARSIJA, pocetak.x, pocetak.z).slice(0, 3)) expect(postaviToranj(st, 'cevabdzija', ...m).ok).toBe(true);
    pustiTalas(st);
    const ev = doKrajaTalasa(st);
    const pali = broj(ev, 'pao'), prosli = broj(ev, 'prosao');
    expect(pali).toBeGreaterThan(10);
    expect(pali + prosli).toBe(20);
    expect(st.zivoti).toBe(100 - prosli);
    expect(st.novac).toBe(650 - 600 + 2 * pali + 51);
    expect(st.tornjevi.reduce((s, t) => s + t.pobijedio, 0)).toBe(pali);
  });

  it('Suvenirnica zarađuje na kraju talasa', () => {
    const st = novaIgra(BASCARSIJA, 'srednje');
    st.novac = 1000;
    const daleko = mjesta(BASCARSIJA, 0, 0, 40).at(-1)!;
    expect(postaviToranj(st, 'suvenirnica', ...daleko).ok).toBe(true);
    pustiTalas(st);
    const ev = doKrajaTalasa(st);
    expect(ev.at(-1)).toMatchObject({ t: 'kraj-talasa', zarada: TORNJEVI.suvenirnica.zarada });
  });

  it('na mapi s dva ulaza protivnici idu naizmjenično', () => {
    const st = novaIgra(FERHADIJA, 'srednje');
    pustiTalas(st);
    tikovi(st, Math.round(3.05 / DT));
    expect(st.protivnici.map((p) => p.put)).toEqual([0, 1, 0, 1]);
  });

  it('boss uvijek ide dužim putem (da ga igrač stigne gađati)', () => {
    const staze = stazeMape(FERHADIJA);
    const duzi = staze[0].kraj - staze[0].pocetak > staze[1].kraj - staze[1].pocetak ? 0 : 1;
    for (const n of [20, 40]) {
      const st = novaIgra(FERHADIJA, 'tesko');
      st.talas = n - 1;
      pustiTalas(st);
      const boss = n === 20 ? 'komandir' : 'kolona';
      for (let i = 0; i < 30 / DT && !st.protivnici.some((p) => p.vrsta === boss); i++) korak(st);
      expect(st.protivnici.find((p) => p.vrsta === boss)?.put).toBe(duzi);
    }
  });

  it('pobjeda poslije posljednjeg talasa, pa Slobodna igra', () => {
    const st = novaIgra(BASCARSIJA, 'lako');
    st.brojTalasa = 1;
    pustiTalas(st);
    expect(doKrajaTalasa(st).at(-1)).toEqual({ t: 'pobjeda' });
    expect(st.faza).toBe('pobjeda');
    expect(pustiTalas(st)).toBe(false);
    expect(nastaviSlobodno(st)).toBe(true);
    expect(pustiTalas(st)).toBe(true);
    expect(st.talas).toBe(2);
    doKrajaTalasa(st);
    expect(st.faza).toBe('priprema');
  });

  it('Ministrova kolona na kraju puta odnese sve živote: poraz', () => {
    const st = uTalasu();
    dodajProtivnika(st, 'kolona', 0, stazeMape(BASCARSIJA)[0].kraj - 0.01);
    const ev = korak(st);
    expect(ev).toContainEqual({ t: 'poraz' });
    expect(st).toMatchObject({ zivoti: 0, faza: 'poraz' });
    expect(postaviToranj(st, 'cevabdzija', ...mjesta(BASCARSIJA, 0, 0)[0])).toEqual({ ok: false, razlog: 'kraj' });
  });
});

describe('protivnici', () => {
  const sredina = (st: Stanje) => stazeMape(st.mapa)[0].pocetak + 80;

  it('leteće gađaju samo tornjevi za zrak, nevidljive samo figure Šahista', () => {
    const st = uTalasu();
    const dron = dodajProtivnika(st, 'dron', 0, sredina(st));
    const sipa = dodajProtivnika(st, 'sipa', 0, sredina(st));
    const gadja = VRSTE_TORNJEVA.filter((v) => mozeGadjati(toranj(st, v, 0, 0), dron));
    expect(gadja).toEqual(['cevabdzija', 'golubar', 'kazandzija', 'harmonikas']);
    expect(VRSTE_TORNJEVA.filter((v) => mozeGadjati(toranj(st, v, 0, 0), sipa))).toEqual(['sahisti']);
  });

  it('Specijalci: udarac se odbije od štita, voda ×2', () => {
    const st = uTalasu();
    const p = dodajProtivnika(st, 'specijalci', 0, sredina(st));
    expect(nanesiStetu(st, p, 3, 'udarac')).toEqual([{ t: 'odbijeno', cilj: p.id }]);
    expect(p.hp).toBe(p.maxHp);
    nanesiStetu(st, p, 2, 'voda');
    expect(p.hp).toBe(p.maxHp - 4);
    const t = toranj(st, 'cevabdzija', p.x, p.z);
    const ev = tikovi(st, 30);
    expect(broj(ev, 'odbijeno')).toBeGreaterThan(0);
    expect(broj(ev, 'pogodak')).toBe(0);
    expect(t.pobijedio).toBe(0);
  });

  it('Pauk: oklop umanji svaki udarac za 1 (slab se odbije); kad padne, izađu 2 Saobraćajca', () => {
    const st = uTalasu();
    const p = dodajProtivnika(st, 'pauk', 0, sredina(st));
    expect(broj(nanesiStetu(st, p, 1, 'udarac'), 'odbijeno')).toBe(1);
    nanesiStetu(st, p, 3, 'udarac');
    expect(p.hp).toBe(p.maxHp - 2);
    const novac = st.novac;
    const ev = nanesiStetu(st, p, p.hp + 1, 'vatra'); // tačno koliko treba s oklopom; višak bi prešao na sljedeći sloj
    expect(ev).toContainEqual(expect.objectContaining({ t: 'pao', km: 7 }));
    expect(st.novac).toBe(novac + 7);
    expect(st.protivnici.map((q) => q.vrsta)).toEqual(['saobracajac', 'saobracajac']);
    for (const q of [...st.protivnici]) nanesiStetu(st, q, 100, 'vatra');
    expect(st.protivnici).toEqual([]);
    expect(st.novac).toBe(novac + ukupno('pauk').km);
  });

  it('Ministrova kolona pusti 2 džipa, a svaki džip 2 Specijalca', () => {
    const st = uTalasu();
    nanesiStetu(st, dodajProtivnika(st, 'kolona', 0, sredina(st)), zdravljeSloja('kolona'), 'udarac');
    expect(st.protivnici.map((q) => q.vrsta)).toEqual(['dzip', 'dzip']);
    for (const q of [...st.protivnici]) nanesiStetu(st, q, q.hp, 'voda');
    expect(st.protivnici.map((q) => q.vrsta)).toEqual(['specijalci', 'specijalci', 'specijalci', 'specijalci']);
  });

  it('Saobraćajac ubrza 50 % na prvi pogodak, samo jednom', () => {
    const st = uTalasu();
    const p = dodajProtivnika(st, 'saobracajac', 0, sredina(st));
    nanesiStetu(st, p, 1, 'udarac');
    expect(p.brzina).toBeCloseTo(13.5);
    nanesiStetu(st, p, 1, 'udarac');
    expect(p.brzina).toBeCloseTo(13.5);
  });

  it('Dežurni se obnavlja, a vatra to prekine na 3 s', () => {
    const st = uTalasu();
    const p = dodajProtivnika(st, 'dezurni', 0, sredina(st));
    nanesiStetu(st, p, 3, 'udarac');
    tikovi(st, 60);
    expect(p.hp).toBeCloseTo(p.maxHp - 2, 1);
    nanesiStetu(st, p, 1, 'vatra');
    tikovi(st, 150);
    expect(p.hp).toBeCloseTo(p.maxHp - 3, 1);
    tikovi(st, 60);
    expect(p.hp).toBeGreaterThan(p.maxHp - 2.6);
  });

  it('Šef smjene liječi protivnike oko sebe', () => {
    const st = uTalasu();
    dodajProtivnika(st, 'sef', 0, sredina(st));
    const p = dodajProtivnika(st, 'patrola', 0, sredina(st));
    nanesiStetu(st, p, p.maxHp - 0.5, 'udarac');
    tikovi(st, 30);
    expect(p.hp).toBeGreaterThan(1.4);
  });

  it('Marica izbaci Patrolu svake 4 s', () => {
    const st = uTalasu();
    dodajProtivnika(st, 'marica', 0, sredina(st));
    tikovi(st, 239);
    expect(st.protivnici).toHaveLength(1);
    tikovi(st, 2);
    expect(st.protivnici.map((q) => q.vrsta)).toEqual(['marica', 'patrola']);
    expect(st.protivnici[1].sluzba).toBeDefined();
  });

  it('Komandir s megafonom omami tornjeve oko sebe na 2 s', () => {
    const st = uTalasu();
    const s0 = sredina(st);
    dodajProtivnika(st, 'komandir', 0, s0);
    const tamo = polozaj(stazeMape(BASCARSIJA)[0], s0 + 8 * PROTIVNICI.komandir.brzina);
    const t = toranj(st, 'cevabdzija', tamo.x, tamo.z);
    const daleko = toranj(st, 'golubar', tamo.x + 200, tamo.z);
    const prije = tikovi(st, 8 * 60 + 2);
    expect(prije.find((e) => e.t === 'omama')).toEqual({ t: 'omama', od: expect.any(Number), tornjevi: [t.id] });
    expect(t.omamljen).toBeGreaterThan(1.9);
    expect(daleko.omamljen).toBe(0);
    const ev = tikovi(st, 100);
    expect(ev.filter((e) => e.t === 'napad' && e.toranj === t.id)).toHaveLength(0);
    expect(broj(tikovi(st, 120), 'napad')).toBeGreaterThan(0);
  });

  it('u punoj opremi: dvostruka nagrada, a oklop je sloj za sebe', () => {
    const st = uTalasu(), novac = st.novac;
    const p = dodajProtivnika(st, 'patrola', 0, sredina(st), true);
    expect(p.maxHp).toBe(zdravljeSloja('patrola'));
    expect(nanesiStetu(st, p, p.hp, 'voda')).toContainEqual(expect.objectContaining({ t: 'pao', km: 4 }));
    expect(st.protivnici).toMatchObject([{ vrsta: 'patrola', oprema: false }]);
    nanesiStetu(st, st.protivnici[0], 10, 'voda');
    expect(st.protivnici).toEqual([]);
    expect(st.novac).toBe(novac + 2 * ukupno('patrola').km);
  });
});

describe('gađanje', () => {
  it('izbor mete: prvi, zadnji, najjači, najbliži', () => {
    const st = uTalasu();
    const s0 = stazeMape(BASCARSIJA)[0].pocetak + 80;
    const [a, b, c] = [0, 8, 16].map((d) => dodajProtivnika(st, 'patrola', 0, s0 + d));
    b.hp = b.maxHp = 9;
    const kod = polozaj(stazeMape(BASCARSIJA)[0], s0 - 2);
    const t = toranj(st, 'golubar', kod.x, kod.z);
    const prva = () => izaberiMete(st, t)[0].id;
    expect(prva()).toBe(c.id);
    t.meta = 'zadnji';
    expect(prva()).toBe(a.id);
    t.meta = 'najjaci';
    expect(prva()).toBe(b.id);
    t.meta = 'najblizi';
    expect(prva()).toBe(a.id);
    expect(izaberiMete(st, t, 2).map((p) => p.id)).toEqual([a.id, b.id]);
  });

  it('Golubar gađa dvije mete odjednom, Nana udara izbliza bez projektila', () => {
    const st = uTalasu();
    const s0 = stazeMape(BASCARSIJA)[0].pocetak + 80;
    const [, b] = [0, 4, 8].map((d) => dodajProtivnika(st, 'patrola', 0, s0 + d));
    const g = toranj(st, 'golubar', b.x, b.z);
    const ev = korak(st);
    const napadi = ev.filter((e) => e.t === 'napad' && e.toranj === g.id).map((e) => (e as { cilj: number }).cilj);
    expect(new Set(napadi).size).toBe(2);
    st.tornjevi = [];
    st.projektili = [];
    const n = toranj(st, 'nana', b.x, b.z);
    const ev2 = korak(st);
    expect(ev2.filter((e) => e.t === 'napad' && e.toranj === n.id)).toHaveLength(1);
    expect(ev2).toContainEqual(expect.objectContaining({ t: 'pogodak', steta: 3 }));
    expect(st.projektili).toHaveLength(0);
  });

  it('protivnik van dometa se ne gađa', () => {
    const st = uTalasu();
    const p = dodajProtivnika(st, 'parking', 0, stazeMape(BASCARSIJA)[0].pocetak + 80);
    const t = toranj(st, 'cevabdzija', p.x + TORNJEVI.cevabdzija.domet + 20, p.z);
    expect(izaberiMete(st, t)).toEqual([]);
  });
});

describe('determinizam i čuvanje', () => {
  function partija(seed: number) {
    const st = novaIgra(BASCARSIJA, 'srednje', { seed });
    const pocetak = polozaj(stazeMape(BASCARSIJA)[0], BASCARSIJA.putevi[0].jezgro[0] + 60);
    for (const m of mjesta(BASCARSIJA, pocetak.x, pocetak.z).slice(0, 3)) postaviToranj(st, 'cevabdzija', ...m);
    return st;
  }
  const sazetak = (st: Stanje, ev: Dogadjaj[]) => ({
    novac: st.novac, zivoti: st.zivoti, rng: st.rng,
    vrste: Object.fromEntries(['pao', 'prosao', 'napad', 'pogodak'].map((t) => [t, broj(ev, t as Dogadjaj['t'])])),
  });

  it('isti seed i iste komande daju istu partiju', () => {
    const [a, b] = [partija(7), partija(7)];
    for (const st of [a, b]) for (let n = 0; n < 3; n++) { pustiTalas(st); doKrajaTalasa(st); }
    pustiTalas(a); pustiTalas(b);
    expect(doKrajaTalasa(a)).toEqual(doKrajaTalasa(b));
    expect(a.novac).toBe(b.novac);
  });

  it('snimak između talasa nastavlja partiju isto kao da nije prekidana', () => {
    const st = partija(3);
    for (let n = 0; n < 3; n++) { pustiTalas(st); doKrajaTalasa(st); }
    const snimak = sacuvaj(st)!;
    expect(snimak.talas).toBe(3);
    const ucitana = ucitaj(BASCARSIJA, JSON.parse(JSON.stringify(snimak)));
    expect(ucitana.tornjevi.map((t) => [t.vrsta, t.x, t.z])).toEqual(st.tornjevi.map((t) => [t.vrsta, t.x, t.z]));
    pustiTalas(st);
    pustiTalas(ucitana);
    const [e1, e2] = [doKrajaTalasa(st), doKrajaTalasa(ucitana)];
    expect(sazetak(ucitana, e2)).toEqual(sazetak(st, e1));
  });

  it('za vrijeme talasa nema snimka; snimak druge mape se ne učita', () => {
    const st = partija(1);
    pustiTalas(st);
    expect(sacuvaj(st)).toBeNull();
    doKrajaTalasa(st);
    expect(() => ucitaj(FERHADIJA, sacuvaj(st)!)).toThrow();
  });

  it('patrole dobiju službu iz seed-a', () => {
    const sluzbe = (seed: number) => {
      const st = uTalasu();
      st.rng = seed;
      return Array.from({ length: 12 }, () => dodajProtivnika(st, 'patrola').sluzba);
    };
    expect(sluzbe(5)).toEqual(sluzbe(5));
    expect(new Set(sluzbe(5)).size).toBeGreaterThan(2);
  });
});
