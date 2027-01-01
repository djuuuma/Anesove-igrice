import { describe, expect, it } from 'vitest';
import { PROTIVNICI } from '../data/protivnici';
import { talas, trajanjeIzlaska } from '../data/talasi';
import { ucitajMapu } from '../maps';
import {
  DT, RAZMAK_BEZ_PAUZE, cijenaNadogradnje, cijenaTornja, doKrajaTalasa, dodajProtivnika, isprazniKasu, korak, nadogradi, nanesiStetu, novaIgra,
  postaviToranj, prodajToranj, pustiTalas, sacuvaj, slobodnoMjesto,
} from './igra';
import { polozaj, stazeMape } from './put';
import type { Grupa, Stanje, Toranj, VrstaTornja } from './types';
import { type Zadatak, brojTalasaZadatka, ciljIspunjen, obrniMapu, redniTalas, stanjeCilja, talasPartije } from './zadaci';

const [BASCARSIJA, BEZISTAN] = await Promise.all([ucitajMapu('bascarsija'), ucitajMapu('bezistan')]);

const jedan = (vrsta: Grupa['vrsta'] = 'parking', broj = 1, razmak = 1): Grupa[] => [{ vrsta, broj, razmak, od: 0 }];
const zadatak = (o: Partial<Zadatak> = {}): Zadatak => ({
  id: 'proba', mapa: 'bascarsija', naziv: 'Proba', opis: '', talasi: [jedan(), jedan()], novac: 10_000, zivoti: 5,
  tornjevi: ['cevabdzija', 'nana', 'suvenirnica'], pravila: {}, ...o,
});
const partija = (o: Partial<Zadatak> = {}): Stanje => novaIgra(BASCARSIJA, 'srednje', { zadatak: zadatak(o) });

/** Postavi toranj na prvo slobodno mjesto koje nije kraj već postavljenih. */
function toranj(st: Stanje, v: VrstaTornja): ReturnType<typeof postaviToranj> {
  const s = st.mapa.slobodno;
  for (let j = 0; j < s.visina; j++) for (let i = 0; i < s.sirina; i++) {
    const x = s.x0 + (i + 0.5) * s.korak, z = s.z0 + (j + 0.5) * s.korak;
    if (slobodnoMjesto(st, x, z)) return postaviToranj(st, v, x, z);
  }
  throw new Error('nema mjesta');
}
const moj = (r: ReturnType<typeof postaviToranj>): Toranj => { if (!r.ok) throw new Error(r.razlog); return r.toranj; };

describe('zadatak: početak i talasi', () => {
  it('daje svoj novac, živote, broj talasa i tornjeve, i kad ih igrač nije otključao', () => {
    const st = novaIgra(BASCARSIJA, 'lako', { zadatak: zadatak({ novac: 777, zivoti: 3, tornjevi: ['harmonikas'] }), dostupni: ['cevabdzija'] });
    expect([st.novac, st.zivoti, st.brojTalasa, st.dostupni]).toEqual([777, 3, 2, ['harmonikas']]);
    expect(toranj(st, 'cevabdzija')).toEqual({ ok: false, razlog: 'zakljucan' });
  });

  it('ide po svojim talasima ili po dijelu spiska četvrti', () => {
    const svoj = partija({ talasi: [jedan('dron', 4)] });
    expect(talasPartije(svoj, 1).grupe).toEqual(jedan('dron', 4));
    const z = zadatak({ talasi: { od: 20, broj: 10 } }), st = novaIgra(BASCARSIJA, 'srednje', { zadatak: z });
    expect(brojTalasaZadatka(z)).toBe(10);
    expect(talasPartije(st, 1)).toBe(talas('carsija', 20));
    expect(talasPartije(st, 10)).toBe(talas('carsija', 29));
    expect([redniTalas(z, 3), redniTalas(svoj.zadatak, 3), redniTalas(undefined, 3)]).toEqual([22, 3, 3]);
  });

  it('pobjeda je poslije posljednjeg talasa, a partija se ne čuva', () => {
    const st = partija();
    expect(sacuvaj(st)).toBeNull();
    for (let i = 0; i < 2; i++) { pustiTalas(st); doKrajaTalasa(st); }
    expect([st.faza, st.talas, st.zivoti]).toEqual(['pobjeda', 2, 3]);
  });

  it('obična partija nema nijedno od ovih pravila', () => {
    const st = novaIgra(BASCARSIJA, 'srednje');
    expect(st.zadatak).toBeUndefined();
    expect(st.mapa).toBe(BASCARSIJA);
    expect(stanjeCilja(st)).toBeNull();
  });
});

describe('zadatak: pravila', () => {
  it('obrnuto: protivnici idu istim putem s drugog kraja', () => {
    const st = partija({ pravila: { obrnuto: true } }), [a] = stazeMape(BASCARSIJA), [b] = stazeMape(st.mapa);
    const L = a.duz.at(-1)!;
    expect(b.pocetak).toBeCloseTo(L - a.kraj, 6);
    expect(b.kraj).toBeCloseTo(L - a.pocetak, 6);
    const q = polozaj(b, b.pocetak), w = polozaj(a, a.kraj);
    expect(Math.hypot(q.x - w.x, q.z - w.z)).toBeLessThan(0.01);
    // drugo obrtanje vrati put, a ista mapa se ne pravi ponovo
    expect(obrniMapu(st.mapa).putevi[0].tacke).toEqual(BASCARSIJA.putevi[0].tacke);
    expect(obrniMapu(BASCARSIJA)).toBe(st.mapa);
  });

  it('obrnuto: krov ostaje na istom mjestu', () => {
    const naKrovu = (m: typeof BEZISTAN) => stazeMape(m).flatMap((s) => s.natkriveno.flatMap(([od, doo]) => [polozaj(s, od), polozaj(s, doo)]));
    const [a, b] = [naKrovu(BEZISTAN), naKrovu(obrniMapu(BEZISTAN)).reverse()];
    expect(a.length).toBeGreaterThan(0);
    a.forEach((p, i) => expect(Math.hypot(p.x - b[i].x, p.z - b[i].z)).toBeLessThan(0.01));
  });

  it('bez pauze: sljedeći talas krene dok su prethodni još na putu, a bonus se plati za svaki', () => {
    const talasi = [jedan('parking', 3), jedan('patrola', 2), jedan()], st = partija({ talasi, pravila: { bezPauze: true }, zivoti: 20 });
    pustiTalas(st);
    const kad: number[] = [];
    let t = 0;
    for (; st.faza === 'talas' && t < 200 / DT; t++) if (korak(st).some((e) => e.t === 'kraj-talasa')) kad.push(t * DT);
    expect(kad[0]).toBeCloseTo(trajanjeIzlaska({ grupe: talasi[0], hpMnozilac: 1 }) + RAZMAK_BEZ_PAUZE, 1);
    expect(kad).toHaveLength(3);
    expect([st.faza, st.talas]).toEqual(['pobjeda', 3]);
    expect(st.zaradjeno).toBe(51 + 52 + 53);
  });

  it('bez pauze: predah poslije zakivanja se ne produži kad se koraci talasa počnu brojati iznova', () => {
    const st = partija({ talasi: [jedan(), jedan()], pravila: { bezPauze: true } });
    pustiTalas(st);
    korak(st);
    const p = dodajProtivnika(st, 'sef');
    p.slobodanDo = 200; p.bezStitaDo = 180;
    while (st.talas === 1) korak(st);
    expect(p.slobodanDo).toBe(200 - Math.round(RAZMAK_BEZ_PAUZE / DT));
    expect(p.bezStitaDo).toBe(180 - Math.round(RAZMAK_BEZ_PAUZE / DT));
  });

  it('najviše tornjeva, i mjesto se oslobodi prodajom', () => {
    const st = partija({ pravila: { najviseTornjeva: 2 } });
    const a = moj(toranj(st, 'cevabdzija'));
    moj(toranj(st, 'cevabdzija'));
    expect(toranj(st, 'nana')).toEqual({ ok: false, razlog: 'previse' });
    expect(prodajToranj(st, a.id)).toBe(140);
    expect(toranj(st, 'nana').ok).toBe(true);
  });

  it('svaki toranj samo jednom, bez prodaje', () => {
    const st = partija({ pravila: { poJedan: true, bezProdaje: true } }), a = moj(toranj(st, 'cevabdzija'));
    expect(toranj(st, 'cevabdzija')).toEqual({ ok: false, razlog: 'jedan' });
    expect(toranj(st, 'nana').ok).toBe(true);
    expect(prodajToranj(st, a.id)).toBeNull();
    expect(st.tornjevi).toHaveLength(2);
  });

  it('bez nadogradnji', () => {
    const st = partija({ pravila: { bezNadogradnji: true } }), a = moj(toranj(st, 'cevabdzija'));
    expect(cijenaNadogradnje(st, a, 0)).toBeNull();
    expect(nadogradi(st, a.id, 0)).toEqual({ ok: false, razlog: 'zakljucano' });
  });

  it('duple cijene važe za tornjeve i nadogradnje', () => {
    const st = partija({ pravila: { mnozilacCijena: 2 } });
    expect(cijenaTornja(st, 'cevabdzija')).toBe(400);
    const a = moj(toranj(st, 'cevabdzija'));
    expect(st.novac).toBe(10_000 - 400);
    expect(cijenaNadogradnje(st, a, 0)).toBe(200);
    nadogradi(st, a.id, 0);
    expect([st.novac, a.ulozeno]).toEqual([10_000 - 600, 600]);
  });

  it('brži su svi, i oni koji izađu iz drugih', () => {
    const st = partija({ pravila: { mnozilacBrzine: 1.3 } });
    pustiTalas(st);
    const p = dodajProtivnika(st, 'patrola');
    expect(p.brzina).toBeCloseTo(PROTIVNICI.patrola.brzina * 1.3, 9);
    nanesiStetu(st, p, p.hp, 'udarac');
    expect(st.protivnici[0].vrsta).toBe('parking');
    expect(st.protivnici[0].brzina).toBeCloseTo(PROTIVNICI.parking.brzina * 1.3, 9);
  });
});

describe('zadatak: cilj', () => {
  const doKraja = (st: Stanje) => { while (st.faza === 'priprema') { pustiTalas(st); doKrajaTalasa(st); } return st.faza; };

  it('zarada: broji se sve osim prodaje, i ono što je još u kasi', () => {
    const st = partija({ cilj: { vrsta: 'zarada', iznos: 250 } }), s = moj(toranj(st, 'suvenirnica'));
    nadogradi(st, s.id, 1); // Kasa
    expect(stanjeCilja(st)).toEqual({ ima: 0, treba: 250 });
    pustiTalas(st); doKrajaTalasa(st);
    expect(stanjeCilja(st)).toEqual({ ima: 51 + 80, treba: 250 });
    isprazniKasu(st, s.id);
    expect(stanjeCilja(st)).toEqual({ ima: 51 + 80, treba: 250 });
    prodajToranj(st, moj(toranj(st, 'nana')).id);
    expect(stanjeCilja(st)!.ima).toBe(51 + 80);
    expect(doKraja(st)).toBe('pobjeda');
  });

  it('ko preživi, a ne ispuni cilj, nije prošao zadatak', () => {
    const st = partija({ cilj: { vrsta: 'zarada', iznos: 5000 } });
    expect(doKraja(st)).toBe('poraz');
    expect([st.talas, st.zivoti]).toEqual([2, 3]);
  });

  it('šteta: dio zdravlja koji je skinula jedna vrsta, bez viška', () => {
    const st = partija({ cilj: { vrsta: 'steta', tip: 'zvuk', dio: 0.5 } });
    pustiTalas(st);
    expect(stanjeCilja(st)).toEqual({ ima: 0, treba: 50 });
    const a = dodajProtivnika(st, 'parking'), b = dodajProtivnika(st, 'parking'), c = dodajProtivnika(st, 'parking');
    nanesiStetu(st, a, 50, 'udarac');
    expect(ciljIspunjen(st)).toBe(false);
    nanesiStetu(st, b, 1, 'zvuk');
    expect(st.steta).toEqual({ udarac: 1, vatra: 0, voda: 0, zvuk: 1 });
    expect([stanjeCilja(st)!.ima, ciljIspunjen(st)]).toEqual([50, true]);
    nanesiStetu(st, c, 1, 'voda');
    expect(stanjeCilja(st)!.ima).toBe(33);
  });
});
