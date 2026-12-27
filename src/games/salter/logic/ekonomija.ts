import {
  GRANE, MJESTA, NABAVKA, NARODI, SALTERI,
  type FazaVrha, type Izracun, type IzracunSaltera, type Karijera, type MjestoId, type NabavkaId, type Ponuda, type Pojacanje, type SalterId, type Stanje,
} from '../ugovor';
import { NABAVKA_PODACI } from '../data/nabavka';
import { RESOR_CIJENA_X } from '../data/koalicija';
import { KLJUC, PRAGOVI, PRILOG, PRILOZI, RAST_CIJENE, SALTER, STOLICA_KM } from '../data/salteri';
import { skupoca, uslovi, usloviMjesta, vlast } from './mandat';
import { PRAVILA, umnozakPravila, zaPravila } from './pravila';
import { cijenaKoraka, slobodnihStela, ucinci } from './stele';

/** Vrijednost pečata bez ijedne nadogradnje. */
export const OSNOVA_PECATA = 1;
/** Dio prihoda šaltera koji nosi svaki pečat. */
export const UDIO_PRIHODA = 0.03;
export const TINTA_X = 3;
export const ZAMAH_X = 0.5;
/** Poznanici „Dajakaš“ (viši zamah) i „Gazdarica apartmana“ (popust na zaposlene). */
export const ZAMAH_DAJAKASA = 0.8;
export const POPUST_GAZDARICE = 0.9;
export const TRI_VERZIJE_X = 5;

const koliko = (pragovi: readonly number[], n: number) => pragovi.filter((x) => x <= n).length;
export const mnozilacPraga = (zaposleni: number) => 2 ** koliko(PRAGOVI, zaposleni);

/** Nacionalni ključ: među šefovima su sva četiri naroda. */
export const kljuc = (st: Stanje): boolean => NARODI.every((n) => SALTERI.some((s) => st.salteri[s].sef === n));

const zbirPojacanja = (st: Stanje, uzmi: (p: Pojacanje) => boolean) => st.pojacanja.reduce((z, p) => (uzmi(p) ? z * p.mnozilac : z), 1);

/** Popust: rođendan važi za zaposlene, stari kalendari za nabavku, a sanacija budžeta za sve. */
const popustZaposlenih = (st: Stanje) =>
  zbirPojacanja(st, (p) => p.na === 'cijena' && p.izvor !== 'nestalo-papira') * umnozakPravila(st, (p) => p.cijena?.(st))
  * (st.karijera.poznanici.includes('neum') ? POPUST_GAZDARICE : 1) * skupoca(st);
const popustNabavke = (st: Stanje) => zbirPojacanja(st, (p) => p.na === 'cijena' && p.izvor !== 'rodjendan') * skupoca(st);

export function cijenaNabavke(st: Stanje, id: NabavkaId): number {
  if (id === 'drugi-printer' && ucinci(st.karijera.koraci).besplatanPrinter) return 0;
  return Math.ceil(NABAVKA_PODACI[id].cijena * popustNabavke(st));
}
export const cijenaStolice = (st: Stanje) => Math.ceil(STOLICA_KM * popustNabavke(st));

/* ───────────── Prihod i pečat ───────────── */

export interface Tempo {
  /** KM u sekundi po zaposlenom, bez privremenih pojačanja. */
  poZaposlenom: Readonly<Record<SalterId, number>>;
  /** Prihod svih šaltera bez privremenih pojačanja: od njega zavise pečat, hrpa, nagrade i odsutnost. */
  redovno: number;
  /** Šta pravila mjesta trenutno množe na svakom šalteru (za strelicu u spisku). */
  uticaj: Readonly<Record<SalterId, number>>;
  /** Privremeno pojačanje šaltera (0 dok je sistem pao). */
  pojacanje: number;
  /** Pečat bez tinte, zamaha i pojačanja. */
  goliPecat: number;
  /** Koliko sada vrijedi pečat, sa svim. */
  pecat: number;
}

const zapamceno = new WeakMap<Stanje, Tempo>();

/** Brzina zarade. Pamti se po stanju, jer je u istom koraku trebaju i zarada, i pečat, i prikaz. */
export function tempo(st: Stanje): Tempo {
  const gotov = zapamceno.get(st);
  if (gotov) return gotov;
  const u = ucinci(st.karijera.koraci);
  const k = kljuc(st) ? KLJUC : 1;
  const f = vlast(st);
  const v = k * f;
  let svi = u.salteri * v * umnozakPravila(st, (p) => p.mnozilacSvih?.(st));
  let ruka = OSNOVA_PECATA * v;
  for (const id of st.nabavka) {
    const n = NABAVKA_PODACI[id];
    if (n.na === 'svi') svi *= n.mnozilac;
    else ruka *= n.mnozilac;
  }
  const poZaposlenom = {} as Record<SalterId, number>;
  const uticaj = {} as Record<SalterId, number>;
  let redovno = 0;
  let prilog = 1;
  for (const id of SALTERI) {
    const n = st.salteri[id].zaposleni;
    uticaj[id] = umnozakPravila(st, (p) => p.mnozilacSaltera?.(st, id));
    poZaposlenom[id] = SALTER[id].prihod * mnozilacPraga(n) * prilog * svi * uticaj[id];
    redovno += n * poZaposlenom[id];
    prilog = 1 + PRILOG * koliko(PRILOZI, n);
  }
  const sve = zbirPojacanja(st, (x) => x.na === 'sve');
  // Fotelja nosi šaltere, a ne brzu ruku: pečat dobije dio njihovog prihoda kao da nje i partnera nema.
  const goliPecat = (ruka + (UDIO_PRIHODA * redovno) / f) * u.pecat * umnozakPravila(st, (p) => p.mnozilacPecata?.(st));
  const zamah = st.karijera.poznanici.includes('banja-luka') ? ZAMAH_DAJAKASA : ZAMAH_X;
  const novi: Tempo = {
    poZaposlenom, redovno, goliPecat, uticaj,
    pojacanje: sve * zbirPojacanja(st, (x) => x.na === 'salteri') * umnozakPravila(st, (p) => p.mnozilacPrihoda?.(st)),
    pecat: goliPecat * sve * zbirPojacanja(st, (x) => x.na === 'pecat')
      * (st.tintaPecata > 0 ? TINTA_X : 1) * (1 + zamah * st.zamah) * (st.triVerzije > 0 ? TRI_VERZIJE_X : 1)
      + (st.hrpa > 0 ? redovno : 0),
  };
  zapamceno.set(st, novi);
  return novi;
}

export const prihod = (st: Stanje) => tempo(st).redovno * tempo(st).pojacanje;

/* ───────────── Cijene zaposlenih ───────────── */

/** Besplatna mjesta (nalaz „Turisti“) važe u otvorenim šalterima: nov šalter se uvijek plaća. */
const besplatnih = (st: Stanje, id: SalterId) => {
  let n = 0;
  if (!st.salteri[id].zaposleni) return n;
  zaPravila(st, (p) => { n += p.besplatnih?.(st) ?? 0; });
  return n;
};

/** Cijena sljedećih `broj` zaposlenih. Sabina je primljena preko konkursa, pa u Pisarnici ne poskupljuje. */
export function cijenaZaposlenih(st: Stanje, id: SalterId, broj: number): number {
  const poklon = Math.min(broj, besplatnih(st, id));
  const n = Math.max(0, st.salteri[id].zaposleni - (id === 'pisarnica' ? 1 : 0)) + poklon;
  const prvi = SALTER[id].cijena * RAST_CIJENE ** n * popustZaposlenih(st) * (partnerSaltera(st, id) ? RESOR_CIJENA_X : 1);
  return Math.max(0, Math.ceil((prvi * (RAST_CIJENE ** (broj - poklon) - 1)) / (RAST_CIJENE - 1) - 1e-6));
}

/** Koliko se zaposlenih može platiti (najmanje 1, da ponuda uvijek ima cijenu). */
function najviseZaposlenih(st: Stanje, id: SalterId): number {
  const poklon = besplatnih(st, id);
  const prvi = cijenaZaposlenih(st, id, poklon + 1);
  let n = Math.max(1, poklon + Math.floor(Math.log1p((st.km * (RAST_CIJENE - 1)) / prvi) / Math.log(RAST_CIJENE)));
  while (cijenaZaposlenih(st, id, n + 1) <= st.km) n++;
  while (n > 1 && cijenaZaposlenih(st, id, n) > st.km) n--;
  return n;
}

/** Partner u koaliciji koji je tražio ovaj šalter. */
const partnerSaltera = (st: Stanje, id: SalterId) => st.karijera.koalicija.find((x) => x.resor === id)?.lider ?? null;

/** Otvoren šalter ili prvi sljedeći na redu. */
export const dostupan = (st: Stanje, id: SalterId): boolean => {
  const i = SALTERI.indexOf(id);
  return st.salteri[id].zaposleni > 0 || i === 0 || st.salteri[SALTERI[i - 1]].zaposleni > 0;
};

/* ───────────── Uslovi mjesta ───────────── */

export const crveniIspunjen = (st: Stanje): boolean => {
  const u = usloviMjesta(st).crveni;
  if (u.tip === 'kljuc') return kljuc(st);
  if (u.tip === 'zaposlenih') return st.salteri[u.salter].zaposleni >= u.broj;
  return !st.nabavka.includes(u.id);
};

const stanjeCrvenog = (st: Stanje): Izracun['crveni']['stanje'] => {
  if (st.uspjeh.includes('crveni')) return 'ispunjen';
  // „Bez printera“ propadne kupovinom, a ostalo se može i poslije cilja.
  return usloviMjesta(st).crveni.tip === 'bezNabavke' && !crveniIspunjen(st) ? 'propao' : 'moguce';
};

/**
 * Štele se vraćaju samo između dva mjesta, tj. od ispunjenog cilja do premještaja. U novom mjestu više ne:
 * početni zaposleni iz Papirologije su već stigli, pa bi se ista štela iskoristila dva puta.
 */
export const smijeVratitiStele = (st: Stanje): boolean => st.uspjeh.includes('zeleni');

/** Smije se u svako završeno mjesto i u prvo sljedeće. */
export function dostupnoMjesto(k: Karijera, mjesto: MjestoId): boolean {
  const zavrseno = (m: MjestoId) => k.pecati[m]?.includes('zeleni') ?? false;
  const i = MJESTA.indexOf(mjesto);
  return i === 0 || (i > 0 && (zavrseno(mjesto) || zavrseno(MJESTA[i - 1])));
}

/** Šta igrač sada može otvoriti na vrhu mandata: tek kad su sva mjesta ovog mandata završena. */
export function ponudaVrha(st: Stanje): FazaVrha | null {
  if (!MJESTA.every((m) => st.karijera.pecati[m]?.includes('zeleni'))) return null;
  if (!st.karijera.saglasnost) return 'sjednica';
  if (st.mandat === 1) return 'izbori';
  return st.karijera.kraj ? null : 'kraj';
}

/* ───────────── Sve za prikaz ───────────── */

export function izracunaj(st: Stanje): Izracun {
  const t = tempo(st);
  const { cilj, rokPlavogMs, crveni } = usloviMjesta(st);
  const salteri = {} as Record<SalterId, IzracunSaltera>;
  let otvorenih = 0;
  for (const id of SALTERI) {
    const n = st.salteri[id].zaposleni;
    if (n) otvorenih++;
    const ponuda = (broj: number): Ponuda => {
      const cijena = cijenaZaposlenih(st, id, broj);
      return { broj, cijena, moze: st.km >= cijena };
    };
    const x1 = ponuda(1);
    const sljedeciPrag = PRAGOVI.find((x) => x > n) ?? null;
    salteri[id] = {
      dostupan: dostupan(st, id), prihod: n * t.poZaposlenom[id] * t.pojacanje, poZaposlenom: t.poZaposlenom[id], sljedeciPrag,
      uticaj: t.uticaj[id],
      resor: partnerSaltera(st, id),
      x1, prag: ponuda(sljedeciPrag ? sljedeciPrag - n : 1), najvise: x1.moze ? ponuda(najviseZaposlenih(st, id)) : x1,
    };
  }
  const doRoka = rokPlavogMs - st.igranoMs;
  const slobodno = slobodnihStela(st.karijera);
  const pravila: Izracun['pravila'] = {};
  zaPravila(st, (_, m) => {
    const brojke = PRAVILA[m].brojke?.(st, t.redovno);
    if (brojke) Object.assign(pravila, { [m]: brojke });
  });
  return {
    prihod: t.redovno * t.pojacanje, pecat: t.pecat, cilj, napredak: Math.min(1, st.zaradjeno / cilj),
    plaviPreostaloMs: doRoka > 0 && !st.uspjeh.includes('zeleni') ? doRoka : null,
    crveni: { uslov: crveni, stanje: stanjeCrvenog(st) },
    salteri,
    nabavka: NABAVKA.map((id) => {
      const cijena = cijenaNabavke(st, id);
      const kupljeno = st.nabavka.includes(id);
      return { id, cijena, kupljeno, moze: !kupljeno && st.km >= cijena };
    }),
    otvorenih, kljuc: kljuc(st), stolicaCijena: cijenaStolice(st), slobodnihStela: slobodno,
    stele: Object.fromEntries(GRANE.map((g) => {
      const cijena = cijenaKoraka(st.karijera.koraci, g);
      return [g, { cijena, moze: cijena !== null && cijena <= slobodno }];
    })) as Izracun['stele'],
    vracanjeStela: smijeVratitiStele(st), pravila,
    dostupnaMjesta: MJESTA.filter((m) => dostupnoMjesto(st.karijera, m)),
    uslovi: uslovi(st.mandat),
    vrh: st.vrh ? null : ponudaVrha(st),
  };
}
