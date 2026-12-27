import {
  DOGADJAJI, GRANE, LIDERSKE, MJESTA, NABAVKA, NARODI, SALTERI, STRANKE,
  type Jezik, type Karijera, type Partner, type PecatiMandata, type Pojacanje, type SalterId, type Stanje, type StanjeDogadjaja, type StanjeSaltera,
} from '../ugovor';
import { STELE_PO_PECATU } from '../data/opcine';
import { usloviMjesta } from './mandat';
import { noviTren, type Partija, type Tajno } from './partija';
import { pravilaIzZapisa } from './pravila';
import { broj, cio, jedanOd, obj, podskup } from './provjera';
import { novoStanje, praznaKarijera } from './stanje';
import { potroseno } from './stele';
import { vrhIzZapisa } from './vrh';
import { VERZIJA_ZAPISA } from './zapis';

/** Ono što se stvarno upisuje. `pocela` je na vrhu, da je launcher pročita bez ostatka igre. */
export interface Zapis {
  v: typeof VERZIJA_ZAPISA;
  pocela: true;
  /** Kad je igra zadnji put bila otvorena (ms). */
  vrijeme: number;
  stanje: Stanje;
  tajno: Omit<Tajno, 'pocela'>;
}

const PECATI = ['zeleni', 'plavi', 'crveni'] as const;
const JEZICI: readonly Jezik[] = ['bs', 'hr', 'sr'];
const NAJDUZE_MS = 10 * 60_000;
/** Prva verzija staje na drugom mandatu. */
const NAJVISE_MANDATA = 2;

function pecati(x: unknown): PecatiMandata {
  const svi: PecatiMandata = {};
  for (const m of MJESTA) {
    const imam = podskup(obj(x)[m], PECATI);
    if (imam.length) svi[m] = imam;
  }
  return svi;
}

/** Dva različita partnera s dva različita resora; ko fali, dopuni se prvim slobodnim, da bonus ne propadne. */
function koalicija(x: unknown): Partner[] {
  const partneri: Partner[] = [];
  const dodaj = (lider: Partner['lider'] | null | undefined, resor: SalterId | null | undefined) => {
    if (lider && resor && partneri.length < 2 && !partneri.some((y) => y.lider === lider || y.resor === resor)) partneri.push({ lider, resor });
  };
  for (const y of Array.isArray(x) ? x : []) dodaj(jedanOd(obj(y).lider, LIDERSKE), jedanOd(obj(y).resor, SALTERI));
  LIDERSKE.forEach((l, i) => dodaj(l, SALTERI[i]));
  return partneri;
}

function karijera(x: unknown, mandat: number): Karijera {
  const k = obj(x);
  const stranke: Karijera['stranke'] = {};
  for (const id of STRANKE) if (obj(k.stranke)[id] !== undefined) stranke[id] = cio(obj(k.stranke)[id], 0);
  const sada = pecati(k.pecati);
  const prosli = Array.from({ length: mandat - 1 }, (_, i) => pecati(Array.isArray(k.prosli) ? k.prosli[i] : null));
  let zaradjene = 0;
  for (const m of [...prosli, sada]) for (const p of Object.values(m).flat()) zaradjene += STELE_PO_PECATU[p];
  const stele = Math.max(zaradjene, cio(k.stele, 0, 0, 1e4));
  const koraci = praznaKarijera().koraci;
  for (const g of GRANE) koraci[g] = cio(obj(k.koraci)[g], 0, 0, 4);
  return {
    pecati: sada, prosli, koalicija: mandat > 1 ? koalicija(k.koalicija) : [],
    saglasnost: k.saglasnost === true, kraj: mandat > 1 && k.kraj === true, stele, poznanici: podskup(k.poznanici, MJESTA), stranke, celnici: podskup(k.celnici, MJESTA), lideri: k.lideri === true, pecata: cio(k.pecata, 0),
    // Više kupljenog nego zarađenog ne može biti: štele se vrate, pa ih igrač ponovo rasporedi.
    koraci: potroseno(koraci) <= stele ? koraci : praznaKarijera().koraci,
  };
}

function dogadjaj(x: unknown): StanjeDogadjaja | null {
  const d = obj(x);
  const id = jedanOd(d.id, DOGADJAJI);
  const faza = jedanOd(d.faza, ['ponuda', 'traje'] as const);
  const ukupnoMs = broj(d.ukupnoMs, 0, 0, NAJDUZE_MS);
  if (!id || !faza || !ukupnoMs) return null;
  const nema = { izbora: undefined, tacan: undefined, dodira: undefined, trebaDodira: undefined };
  for (const polje of Object.keys(nema) as (keyof typeof nema)[]) {
    if (typeof d[polje] === 'number') Object.assign(nema, { [polje]: cio(d[polje], 0, 0, 1000) });
    else delete nema[polje];
  }
  return { id, faza, preostaloMs: broj(d.preostaloMs, 0, 0, ukupnoMs), ukupnoMs, broj: cio(d.broj, 1), sjeme: cio(d.sjeme, 1), ...nema };
}

function pojacanja(x: unknown): Pojacanje[] {
  if (!Array.isArray(x)) return [];
  return x.slice(0, 20).flatMap((y) => {
    const p = obj(y);
    const izvor = jedanOd(p.izvor, [...DOGADJAJI, 'celnik', 'pravilo'] as const);
    const na = jedanOd(p.na, ['sve', 'pecat', 'salteri', 'cijena'] as const);
    const ukupnoMs = broj(p.ukupnoMs, 0, 0, NAJDUZE_MS);
    if (!izvor || !na || !ukupnoMs || typeof p.mnozilac !== 'number') return [];
    return [{ izvor, na, mnozilac: broj(p.mnozilac, 1, 0, 100), preostaloMs: broj(p.preostaloMs, 0, 0, ukupnoMs), ukupnoMs }];
  });
}

/** Zapis bilo kakvog sadržaja → ispravno stanje; null kad u njemu nema ničega za nastaviti. */
export function ocistiZapis(x: unknown): { stanje: Stanje; tajno: Tajno; vrijeme: number } | null {
  const z = obj(x);
  if (z.pocela !== true) return null;
  const s = obj(z.stanje);
  const t = obj(z.tajno);
  const tajno: Tajno = {
    sjeme: cio(t.sjeme, 1, -(2 ** 31), 2 ** 31), pocela: true,
    doDogadjaja: broj(t.doDogadjaja, 60_000, 0, NAJDUZE_MS), doTriVerzije: broj(t.doTriVerzije, 60_000, 0, NAJDUZE_MS),
    brojDogadjaja: cio(t.brojDogadjaja, 0), nedavni: podskup(t.nedavni, DOGADJAJI).slice(-3), zamjenska: t.zamjenska === true,
    punjenjeMs: broj(t.punjenjeMs, 0, 0, NAJDUZE_MS), brojPredmeta: cio(t.brojPredmeta, 0), taksa: cio(t.taksa, 0, 0, 1000), pregovori: cio(t.pregovori, 0),
  };
  const mandat = cio(s.mandat, 1, 1, NAJVISE_MANDATA);
  const k = karijera(s.karijera, mandat);
  const mjesto = jedanOd(s.mjesto, MJESTA) ?? 'vares';
  // Zapis iz prvog vala nema album, pa se bar čelnik koji već sjedi u Kabinetu upiše.
  if (obj(obj(s.salteri).kabinet).zaposleni && !k.celnici.includes(mjesto)) k.celnici.push(mjesto);
  // Kopija sjemena: čitanje zapisa ne smije pomjeriti niz slučajnih brojeva.
  const cisto = novoStanje({ sjeme: tajno.sjeme }, mjesto, k, undefined, mandat);
  const sal = obj(s.salteri);
  const salteri = Object.fromEntries(SALTERI.map((id) => {
    const u = obj(sal[id]);
    return [id, { zaposleni: cio(u.zaposleni, cisto.salteri[id].zaposleni, 0, 1e4), sef: jedanOd(u.sef, NARODI) }];
  })) as Record<SalterId, StanjeSaltera>;
  const papir = obj(s.papir);
  const stranka = obj(s.stranka);
  const triVerzije = cio(s.triVerzije, 0, 0, 3);
  const km = broj(s.km, 0);
  const pravilo = pravilaIzZapisa(s.pravilo, cisto.pravilo);
  // List velikog predmeta je na stolu samo dok predmet postoji.
  const predmet = papir.predmet ? pravilo.sarajevo?.predmet : null;
  const stanje: Stanje = {
    mandat, mjesto, km, zaradjeno: Math.max(km, broj(s.zaradjeno, 0)), igranoMs: broj(s.igranoMs, 0),
    salteri, stolicaZaOstale: s.stolicaZaOstale === true, nabavka: podskup(s.nabavka, NABAVKA), pecata: cio(s.pecata, 0),
    tinta: broj(s.tinta, 0, 0, 1), tintaPecata: cio(s.tintaPecata, 0, 0, 100), zamah: broj(s.zamah, 0, 0, 1), triVerzije,
    papir: {
      broj: cio(papir.broj, 1, 1), sjeme: cio(papir.sjeme, 1), jezik: triVerzije ? (jedanOd(papir.jezik, JEZICI) ?? 'bs') : null,
      ...(predmet && predmet.pecata < predmet.treba && { predmet: { nivo: predmet.nivo, opcina: predmet.opcina } }),
    },
    stranka: {
      id: jedanOd(stranka.id, STRANKE) ?? cisto.stranka.id, broj: cio(stranka.broj, 1, 1), sjeme: cio(stranka.sjeme, 1),
      put: cio(stranka.put, 1, 1),
      strpljenje: broj(stranka.strpljenje, 1, 0, 1),
    },
    hrpa: cio(s.hrpa, 0, 0, 1000), dogadjaj: dogadjaj(s.dogadjaj), pojacanja: pojacanja(s.pojacanja), celnik: broj(s.celnik, 0, 0, 1),
    pravilo, odozgo: k.poznanici.includes('sarajevo') && s.odozgo === true, vrh: null, karijera: k, uspjeh: podskup(s.uspjeh, PECATI), uputa: cio(s.uputa, 0, 0, 5),
  };
  const p: Partija = { st: uskladi(stanje), tajno, tren: noviTren(), signali: [] };
  vrhIzZapisa(p, s.vrh);
  return { stanje: p.st, tajno, vrijeme: broj(z.vrijeme, 0) };
}

/** Pečati ovog prolaza i trajni pečati moraju se slagati, inače bi cilj dva puta donio štele ili nijednom. */
function uskladi(st: Stanje): Stanje {
  const trajni = st.karijera.pecati[st.mjesto] ?? [];
  const uspjeh = st.zaradjeno >= usloviMjesta(st).cilj ? st.uspjeh.filter((p) => trajni.includes(p)) : [];
  return { ...st, uspjeh };
}
