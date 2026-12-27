import { describe, expect, it } from 'vitest';
import type { DogadjajId, Jezgro, NarodId, SalterId, Signal, Stanje } from '../ugovor';
import { OPCINE } from '../data/opcine';
import { cijenaZaposlenih, izracunaj, tempo } from './ekonomija';
import { napraviJezgro } from './jezgro';
import { korak } from './korak';
import { obracunajOdsutnost } from './odsutnost';
import { noviTren, type Partija } from './partija';
import { drzi, udari } from './pecat';
import { novoStanje, praznaKarijera } from './stanje';

const SAT = 3_600_000;

/** Partija u Varešu poslije Sabinine upute, s mirnim događajima. */
function partija(d: Partial<Stanje> = {}, zaposleni: Partial<Record<SalterId, number>> = {}): Partija {
  const tajno = { sjeme: 7, pocela: true, doDogadjaja: 1e9, doTriVerzije: 1e9, brojDogadjaja: 0, nedavni: [] as DogadjajId[], zamjenska: false, punjenjeMs: 0, brojPredmeta: 0, taksa: 0, pregovori: 0 };
  const st = novoStanje(tajno, 'vares', praznaKarijera());
  const salteri = { ...st.salteri };
  for (const [id, n] of Object.entries(zaposleni)) salteri[id as SalterId] = { zaposleni: n, sef: null };
  return { st: { ...st, uputa: 5, salteri, ...d }, tajno, tren: noviTren(), signali: [] };
}
const traje = (p: Partija, ms: number) => { for (let t = 0; t < ms; t += 100) korak(p, 100); };
const tipovi = (p: Partija) => p.signali.map((s) => s.tip);

describe('ekonomija', () => {
  it('prvi sljedeći zaposleni košta kao u planu, a zbirna cijena je zbir pojedinačnih', () => {
    const { st } = partija({ km: 1000 });
    expect(cijenaZaposlenih(st, 'pisarnica', 1)).toBe(15);
    expect(cijenaZaposlenih(st, 'maticni', 1)).toBe(150);
    let zbir = 0;
    for (let n = 0; n < 9; n++) zbir += 15 * 1.13 ** n;
    expect(izracunaj(st).salteri.pisarnica.prag).toEqual({ broj: 9, cijena: Math.ceil(zbir), moze: true });
    const { najvise } = izracunaj(st).salteri.pisarnica;
    expect(najvise.cijena).toBeLessThanOrEqual(1000);
    expect(cijenaZaposlenih(st, 'pisarnica', najvise.broj + 1)).toBeGreaterThan(1000);
    expect(izracunaj({ ...st, km: 0 }).salteri.pisarnica.najvise).toMatchObject({ broj: 1, moze: false });
  });

  it('prag udvostruči šalter, prilog podigne sljedeći, a nabavka i ključ sve', () => {
    expect(tempo(partija({}, { pisarnica: 9 }).st).redovno).toBeCloseTo(4.5);
    expect(tempo(partija({}, { pisarnica: 10 }).st).redovno).toBeCloseTo(10);
    const st = partija({}, { pisarnica: 25, maticni: 1 }).st;
    expect(tempo(st).poZaposlenom.maticni).toBeCloseTo(2.8 * 1.25);
    expect(tempo({ ...st, nabavka: ['drugi-printer', 'stolice'] }).redovno).toBeCloseTo(tempo(st).redovno * 1.25 ** 2);

    const cetiri = partija({}, { pisarnica: 1, maticni: 1, prijemna: 1, komunalni: 1 }).st;
    const sef = (n: NarodId) => ({ zaposleni: 1, sef: n });
    const sKljucem = { ...cetiri, salteri: { ...cetiri.salteri, pisarnica: sef('srbi'), maticni: sef('ostali'), prijemna: sef('hrvati'), komunalni: sef('bosnjaci') } };
    expect(tempo(sKljucem).redovno).toBeCloseTo(tempo(cetiri).redovno * 1.2);
    expect(tempo(sKljucem).pecat).toBeCloseTo(tempo(cetiri).pecat * 1.2);
  });

  it('pečat: osnova × nadogradnje + 3 % prihoda, pa tinta, zamah, hrpa i pojačanja', () => {
    const st = partija({ nabavka: ['gumeni-pecat', 'jastucic'] }, { pisarnica: 10 }).st;
    expect(tempo(st).pecat).toBeCloseTo(4 + 0.3);
    expect(tempo({ ...st, tintaPecata: 1, zamah: 1 }).pecat).toBeCloseTo(4.3 * 3 * 1.5);
    expect(tempo({ ...st, hrpa: 1 }).pecat).toBeCloseTo(4.3 + 10);
    // Pao sistem: šalteri stoje, a pečat i dalje računa redovan prihod.
    const pao = { ...st, pojacanja: [0, 6].map((mnozilac) => ({ izvor: 'pao-sistem' as const, na: mnozilac ? 'pecat' as const : 'salteri' as const, mnozilac, preostaloMs: 1, ukupnoMs: 1 })) };
    expect(izracunaj(pao)).toMatchObject({ prihod: 0 });
    expect(tempo(pao).pecat).toBeCloseTo(4.3 * 6);
  });

  it('najviše 10 pečata u sekundi, a držanje daje 5', () => {
    const brzo = partija();
    for (let i = 0; i < 100; i++) { udari(brzo); udari(brzo); udari(brzo); korak(brzo, 100); }
    expect(brzo.st.pecata).toBeLessThanOrEqual(102);
    expect(brzo.st.pecata).toBeGreaterThanOrEqual(100);
    const mirno = partija();
    drzi(mirno, true);
    traje(mirno, 10_000);
    expect(mirno.st.pecata).toBe(50);
  });

  it('tri verzije: isti papir na tri jezika, svaki pečat ×5; ko stane, propadnu', () => {
    const p = partija();
    p.tajno.doTriVerzije = 0;
    udari(p);
    const papiri = [];
    for (let i = 0; i < 3; i++) {
      papiri.push(p.st.papir);
      expect(tempo(p.st).pecat / (1 + p.st.zamah / 2)).toBeCloseTo(5 * (1 + 0.03 * 0.5));
      traje(p, 200);
      udari(p);
    }
    expect(papiri.map((x) => x.jezik)).toEqual(['bs', 'hr', 'sr']);
    expect(new Set(papiri.map((x) => x.sjeme)).size).toBe(1);
    expect(p.st).toMatchObject({ triVerzije: 0, papir: { jezik: null } });
    expect(p.signali.filter((s) => s.tip === 'triVerzije').map((s) => s.faza)).toEqual(['pocetak', 'uspjeh']);
    p.tajno.doTriVerzije = 0;
    traje(p, 200);
    udari(p);
    traje(p, 6_000);
    expect(p.st.triVerzije).toBe(0);
    expect(p.signali.at(-1)).toEqual({ tip: 'triVerzije', faza: 'propalo' });
  });

  it('propušten događaj ništa ne oduzme, a prihvaćena kafa udvostruči sve', () => {
    const p = partija();
    p.tajno.doDogadjaja = 0;
    korak(p, 100);
    expect(p.st.dogadjaj).toMatchObject({ id: 'kafa', faza: 'ponuda' });
    const km = p.st.km;
    traje(p, 15_100);
    expect(p.st.dogadjaj).toBeNull();
    expect(p.st.pojacanja).toEqual([]);
    expect(p.st.km).toBeCloseTo(km + 0.5 * 15.1, 1);
    expect(p.signali.at(-1)).toMatchObject({ tip: 'dogadjaj', id: 'kafa', faza: 'propusten' });

    const j = jezgroSPonudom();
    j.izvrsi({ tip: 'dogadjaj' });
    j.korak(1_000);
    expect(j.izracun.prihod).toBe(0);
    j.korak(8_000);
    expect(j.izracun.prihod).toBeCloseTo(1);
    j.korak(40_000);
    expect(j.izracun.prihod).toBeCloseTo(0.5);
  });

  it('cilj donese pečate, štele i poznanika samo jednom, a igra se nastavlja', () => {
    const { cilj, rokPlavogMs } = OPCINE.vares;
    const p = partija({ zaradjeno: cilj - 1, igranoMs: rokPlavogMs - 60_000 }, { pisarnica: 25 });
    traje(p, 1_000);
    expect(p.st.uspjeh).toEqual(['zeleni', 'plavi', 'crveni']);
    expect(p.st.karijera).toMatchObject({ stele: 8, poznanici: ['vares'], pecati: { vares: ['zeleni', 'plavi', 'crveni'] } });
    traje(p, 1_000);
    expect(tipovi(p).filter((t) => t === 'uspjeh')).toHaveLength(3);

    const kasno = partija({ zaradjeno: cilj, igranoMs: rokPlavogMs, nabavka: ['drugi-printer'], karijera: p.st.karijera });
    korak(kasno, 100);
    expect(kasno.st.uspjeh).toEqual(['zeleni']);
    expect(kasno.st.karijera.stele).toBe(8);
  });
});

/** Jezgro na početku, dovedeno do prve ponude (uvijek kafa). */
function jezgroSPonudom(): Jezgro {
  const j = napraviJezgro({ igrac: null, sada: () => 1 });
  const signali: Signal[] = [];
  j.slusaj((s) => signali.push(s));
  j.korak(120_000);
  expect(signali.some((s) => s.tip === 'dogadjaj')).toBe(false); // Sabinina uputa još traje
  for (let i = 0; i < 5; i++) j.izvrsi({ tip: 'uputa' });
  while (!j.stanje.dogadjaj) j.korak(100);
  return j;
}

describe('dok igrača nema', () => {
  it('5 % prihoda i hrpa od 30 na sat, najviše 8 sati i 240', () => {
    const p = partija({ zaradjeno: 5e5 }, { pisarnica: 10 });
    obracunajOdsutnost(p, 2 * SAT);
    expect(p.st.zaradjeno).toBeCloseTo(5e5 + 10 * 7200 * 0.05);
    expect(p.st.hrpa).toBe(60);
    expect(p.signali).toEqual([{ tip: 'povratak', sati: 2, zarada: p.st.zaradjeno - 5e5, hrpa: 60 }]);
    const dugo = partija({ zaradjeno: 5e5 }, { pisarnica: 10 });
    obracunajOdsutnost(dugo, 100 * SAT);
    expect(dugo.st.zaradjeno).toBeCloseTo(5e5 + 10 * 8 * 3600 * 0.05);
    expect(dugo.st.hrpa).toBe(240);
  });

  it('najviše 10 % cilja, bez privremenih pojačanja', () => {
    const p = partija({ zaradjeno: 5e5 }, { komunalni: 100 });
    obracunajOdsutnost(p, 8 * SAT);
    expect(p.st.zaradjeno).toBe(5e5 + OPCINE.vares.cilj / 10);
    // Na početku mjesta noć donese najviše onoliko koliko je već zarađeno.
    const rano = partija({ zaradjeno: 2000 }, { komunalni: 100 });
    obracunajOdsutnost(rano, 8 * SAT);
    expect(rano.st.zaradjeno).toBe(4000);
    const kafa = partija({ zaradjeno: 5e5, pojacanja: [{ izvor: 'kafa', na: 'sve', mnozilac: 2, preostaloMs: 30_000, ukupnoMs: 40_000 }] }, { pisarnica: 10 });
    obracunajOdsutnost(kafa, SAT);
    expect(kafa.st.zaradjeno).toBeCloseTo(5e5 + 10 * 3600 * 0.05);
  });

  it('kratko odsustvo ne javlja ništa, a sat pomjeren unazad ne donosi ništa', () => {
    const p = partija({}, { pisarnica: 10 });
    obracunajOdsutnost(p, 30_000);
    expect(p.signali).toEqual([]);
    const prije = p.st;
    obracunajOdsutnost(p, -5 * SAT);
    obracunajOdsutnost(p, NaN);
    expect(p.st).toBe(prije);
  });
});
