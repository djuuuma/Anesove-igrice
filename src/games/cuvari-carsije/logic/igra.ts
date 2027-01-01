/**
 * Jezgro simulacije Čuvara čaršije (plan §3–§6, §12): partija, tornjevi i nadogradnje,
 * sposobnosti, protivnici, projektili, talasi, novac i životi. Bez DOM-a i bez slučajnosti van
 * `st.rng`, pa iste komande uvijek daju istu partiju. Prikaz poziva `korak` 60 puta u sekundi
 * igre (dvaput češće na ×2) i crta stanje; događaji su za efekte (puf, iskakanje KM).
 */
import { nextRandom } from '../../../lib/rng';
import type { Mapa } from '../maps/types';
import { TORANJ_R, mozeToranj } from '../maps/tlo';
import { SPOSOBNOSTI, type Dodatni, type Korak, type KodSposobnosti, type Oblik, type Statistika, type Udar } from '../data/nadogradnje';
import { CIJENA_PARKINGA, OBNOVA_TERMOSICE, PROTIVNICI, ispod, nagrada, ukupno, zdravljeSloja } from '../data/protivnici';
import { trajanjeIzlaska } from '../data/talasi';
import { PRODAJA, TEZINE_PODACI, TORNJEVI, cijena } from '../data/tornjevi';
import { POD_KROVOM_R, izaberiMete, mozeGadjatiD, zaklonjen } from './mete';
import { podKrovom, polozaj, stazeMape } from './put';
import { sljedeciKorak, statTornja } from './statistika';
import { type Zadatak, brojTalasaZadatka, ciljIspunjen, mapaZadatka, talasPartije } from './zadaci';
import {
  SLUZBE, VRSTE_TORNJEVA, type Dodaci,
  type DodatniNapad, type Dogadjaj, type Figura, type Meta, type Projektil, type Protivnik, type Stanje, type Tezina, type Toranj, type VrstaProtivnika,
  type VrstaStete, type VrstaTornja,
} from './types';

/** Trajanje jednog koraka simulacije (s). */
export const DT = 1 / 60;
/** Bonus na kraju talasa: 50 KM + broj talasa (plan §4). */
export const bonusTalasa = (n: number) => 50 + n;
/** Vatra prekida obnavljanje na toliko sekundi (plan §5, Dežurni s termosicom). */
export const PREKID_OBNOVE = 3;
/** Poslije odmrzavanja protivnik se toliko s ne može ponovo zalediti. */
export const LED_IMUN = 1;
/** Poslije zakivanja protivnik toliko s hoda prije nego što ga nešto može ponovo zadržati. */
export const PREDAH = 3;
/** Kad protivnik padne, prvi sljedeći sloj izađe na njegovom mjestu, a svaki naredni ovoliko metara iza. */
export const RAZMAK_SLOJEVA = 1.5;
/** Tacna se odbije do sljedećeg protivnika najviše ovoliko daleko (m). */
const SKOK_R = 14;
/** Pravi projektil pogodi protivnika na toliko metara od svoje putanje. */
const POGODAK_R = 1.8;
/** Bez pauze: sljedeći talas krene ovoliko sekundi poslije posljednjeg koji je izašao iz prethodnog. */
export const RAZMAK_BEZ_PAUZE = 2;
/** Ko priđe figuri na toliko metara, naletio je na nju. */
const FIGURA_R = 2;
/** Između dvije figure na putu je bar ovoliko metara. */
const RAZMAK_FIGURA = 2.5;
/** Savjetnici smetaju svakom ko je figuri bliži od ovoliko metara. */
export const SAVJETNICI_R = 6;
/** Brzina kojom figura skoči na sljedećeg protivnika (m/s). */
const SKOK_FIGURE = 26;
/** Razmak projektila u lepezi (radijani). */
const LEPEZA = 0.22;

export interface Opcije {
  /** Početno stanje generatora slučajnih brojeva (služba patrole). */
  seed?: number;
  /** Otključani tornjevi; bez toga svi. */
  dostupni?: VrstaTornja[];
  /** Kratka partija sa svojim talasima, novcem, životima i tornjevima. */
  zadatak?: Zadatak;
}

export function novaIgra(mapa: Mapa, tezina: Tezina, o: Opcije = {}): Stanje {
  const z = o.zadatak, { talasa, novac, zivoti } = z ? { ...z, talasa: brojTalasaZadatka(z) } : TEZINE_PODACI[tezina];
  return {
    mapa: mapaZadatka(mapa, z), tezina, dostupni: [...(z?.tornjevi ?? o.dostupni ?? VRSTE_TORNJEVA)],
    faza: 'priprema', talas: 0, brojTalasa: talasa, slobodna: false, novac, zivoti, tik: 0,
    protivnici: [], tornjevi: [], projektili: [], figure: [], izaslo: [], izlazak: 0, zone: [],
    sljedeciId: 1, rng: o.seed ?? 1, zaradjeno: 0, steta: { udarac: 0, vatra: 0, voda: 0, zvuk: 0 },
    ...(z && { zadatak: z }),
  };
}

const gotova = (st: Stanje) => st.faza === 'pobjeda' || st.faza === 'poraz';

// ---------------- komande igrača ----------------

const pravila = (st: Stanje) => st.zadatak?.pravila ?? {};
/** Cijena u ovoj partiji: težina, pa zadatak. */
const cijenaU = (st: Stanje, osnovna: number) => cijena(osnovna * (pravila(st).mnozilacCijena ?? 1), st.tezina);

export const cijenaTornja = (st: Stanje, vrsta: VrstaTornja) => cijenaU(st, TORNJEVI[vrsta].cijena);

/** Dobijen KM; prodaja tornja nije zarada, pa ne ide ovuda. */
function zaradi(st: Stanje, km: number) { st.novac += km; st.zaradjeno += km; }

/** Smije li novi toranj na (x, z): slobodno tlo mape i bez preklapanja s drugim tornjem. */
export function slobodnoMjesto(st: Stanje, x: number, z: number): boolean {
  return mozeToranj(st.mapa, x, z) && st.tornjevi.every((t) => Math.hypot(t.x - x, t.z - z) >= TORANJ_R * 2);
}

export type Odbijeno = 'kraj' | 'zakljucan' | 'previse' | 'jedan' | 'novac' | 'mjesto';

/** Zašto zadatak ne da još jedan toranj te vrste (null = da). */
export function granicaTornjeva(st: Stanje, vrsta: VrstaTornja): 'previse' | 'jedan' | null {
  const { najviseTornjeva, poJedan } = pravila(st);
  if (najviseTornjeva !== undefined && st.tornjevi.length >= najviseTornjeva) return 'previse';
  return poJedan && st.tornjevi.some((t) => t.vrsta === vrsta) ? 'jedan' : null;
}

/** Postavi toranj (između talasa ili za vrijeme talasa, plan §3). */
export function postaviToranj(st: Stanje, vrsta: VrstaTornja, x: number, z: number): { ok: true; toranj: Toranj } | { ok: false; razlog: Odbijeno } {
  if (gotova(st)) return { ok: false, razlog: 'kraj' };
  if (!st.dostupni.includes(vrsta)) return { ok: false, razlog: 'zakljucan' };
  const granica = granicaTornjeva(st, vrsta);
  if (granica) return { ok: false, razlog: granica };
  const c = cijenaTornja(st, vrsta);
  if (st.novac < c) return { ok: false, razlog: 'novac' };
  if (!slobodnoMjesto(st, x, z)) return { ok: false, razlog: 'mjesto' };
  const toranj: Toranj = {
    id: st.sljedeciId++, vrsta, x, z, meta: 'prvi', punjenje: 0, omamljen: 0, ugao: 0, ulozeno: c, pobijedio: 0,
    grane: [0, 0], dodatni: {}, ciklus: 0, sposobnost: 0, kasa: 0,
  };
  st.novac -= c;
  st.tornjevi.push(toranj);
  return { ok: true, toranj };
}

export const smijeProdati = (st: Stanje) => !pravila(st).bezProdaje;

/** Prodaj toranj: vraća 70 % uloženog i sve iz kase. Vrati iznos ili null ako tornja nema (ili je na parkingu, ili zadatak ne da). */
export function prodajToranj(st: Stanje, id: number): number | null {
  const i = st.tornjevi.findIndex((t) => t.id === id);
  if (i < 0 || gotova(st) || !smijeProdati(st)) return null;
  const t = st.tornjevi[i];
  if (t.odnesen) return null;
  const iznos = Math.round(t.ulozeno * PRODAJA) + t.kasa;
  st.novac += iznos;
  st.tornjevi.splice(i, 1);
  st.projektili = st.projektili.filter((p) => p.toranj !== id);
  st.zone = st.zone.filter((z) => z.toranj !== id);
  st.figure = st.figure.filter((g) => g.toranj !== id);
  return iznos;
}

/** Plati parking: toranj koji je odnio Veliki pauk se odmah vrati i do kraja talasa ga više ne dira. Vrati cijenu ili null. */
export function platiParking(st: Stanje, id: number): number | null {
  const t = st.tornjevi.find((x) => x.id === id);
  if (!t?.odnesen || gotova(st) || st.novac < CIJENA_PARKINGA) return null;
  st.novac -= CIJENA_PARKINGA;
  t.odnesen = undefined;
  t.placen = true;
  return CIJENA_PARKINGA;
}

export function promijeniMetu(st: Stanje, id: number, meta: Meta): boolean {
  const t = st.tornjevi.find((x) => x.id === id);
  if (!t) return false;
  t.meta = meta;
  return true;
}

/** Cijena sljedećeg koraka grane na ovoj težini ili null (grana puna ili zaključana). */
export function cijenaNadogradnje(st: Stanje, t: Toranj, grana: 0 | 1): number | null {
  const k = pravila(st).bezNadogradnji ? null : sljedeciKorak(t, grana);
  return k ? cijenaU(st, k.cijena) : null;
}

export type OdbijenaNadogradnja = 'kraj' | 'nema' | 'zakljucano' | 'novac';

/** Kupi sljedeći korak grane (bilo kad u partiji). Nova sposobnost je odmah spremna. */
export function nadogradi(st: Stanje, id: number, grana: 0 | 1): { ok: true; korak: Korak } | { ok: false; razlog: OdbijenaNadogradnja } {
  if (gotova(st)) return { ok: false, razlog: 'kraj' };
  const t = st.tornjevi.find((x) => x.id === id);
  if (!t) return { ok: false, razlog: 'nema' };
  const k = sljedeciKorak(t, grana);
  const c = cijenaNadogradnje(st, t, grana);
  if (!k || c === null) return { ok: false, razlog: 'zakljucano' };
  if (st.novac < c) return { ok: false, razlog: 'novac' };
  const prije = statTornja(t).sposobnost;
  st.novac -= c;
  t.ulozeno += c;
  t.grane[grana]++;
  if (!prije && statTornja(t).sposobnost) t.sposobnost = 0;
  return { ok: true, korak: k };
}

/** „Pusti ih!“: pokreni sljedeći talas. Samo između talasa. */
export function pustiTalas(st: Stanje): boolean {
  if (st.faza !== 'priprema') return false;
  st.faza = 'talas';
  sljedeciTalas(st);
  return true;
}

function sljedeciTalas(st: Stanje) {
  st.talas++;
  st.tik = 0;
  st.izaslo = trenutniTalas(st).grupe.map(() => 0);
  st.izlazak = 0;
}

/** Poslije pobjede: „Slobodna igra“, talasi se nastavljaju i sve su jači (plan §3). */
export function nastaviSlobodno(st: Stanje): boolean {
  if (st.faza !== 'pobjeda') return false;
  st.slobodna = true;
  st.faza = 'priprema';
  return true;
}

/** Koliko će toranj donijeti na kraju talasa (bez rasta kase) i koliko je vrsta majstora u njegovoj turi. */
export function zaradaTornja(st: Stanje, tw: Toranj): { iznos: number; vrsta: number } {
  const s = statTornja(tw);
  if (s.zarada <= 0) return { iznos: 0, vrsta: 0 };
  const majstori = new Set<VrstaTornja>();
  if (s.tura) for (const t of st.tornjevi) if (t.vrsta !== tw.vrsta && Math.hypot(t.x - tw.x, t.z - tw.z) <= s.domet) majstori.add(t.vrsta);
  const vrsta = Math.min(majstori.size, s.tura?.vrsta ?? 0);
  const sezona = st.tornjevi.reduce((m, t) => Math.max(m, statTornja(t).sezona), 0);
  return { iznos: Math.round((s.zarada + vrsta * (s.tura?.iznos ?? 0)) * (1 + sezona)), vrsta };
}

/** Isprazni kasu Suvenirnice; vrati iznos ili null ako je prazna. */
export function isprazniKasu(st: Stanje, id: number): number | null {
  const t = st.tornjevi.find((x) => x.id === id);
  if (!t || t.kasa <= 0 || gotova(st)) return null;
  const iznos = t.kasa;
  zaradi(st, iznos);
  t.kasa = 0;
  return iznos;
}

/** Tornjevi s kasom i koliko je KM ukupno u njima. */
export function kase(st: Stanje): { broj: number; ukupno: number } {
  let broj = 0, ukupno = 0;
  for (const t of st.tornjevi) if (statTornja(t).kasa) { broj++; ukupno += t.kasa; }
  return { broj, ukupno };
}

/** Isprazni sve kase odjednom; vrati ukupan iznos (0 ako su sve prazne). */
export function isprazniSveKase(st: Stanje): number {
  return st.tornjevi.reduce((n, t) => n + (isprazniKasu(st, t.id) ?? 0), 0);
}

// ---------------- sposobnosti (4. korak, dugme) ----------------

export const KODOVI: KodSposobnosti[] = ['kisa-cevapa', 'nana-ljuta', 'sofra', 'zima', 'poplava', 'jato', 'pazar', 'kazan', 'sevdalinka', 'koncert', 'sah-mat'];

export interface PregledSposobnosti {
  kod: KodSposobnosti;
  naziv: string;
  /** Koliko tornjeva ima tu sposobnost i koliko ih je spremno. */
  ukupno: number;
  spremno: number;
  /** Koliko je napunjena najbliža (1 = spremna). */
  napunjeno: number;
}

/** Sposobnosti koje igrač ima (za dugmad), po redu iz `KODOVI`. */
export function sposobnosti(st: Stanje): PregledSposobnosti[] {
  const m = new Map<KodSposobnosti, PregledSposobnosti>();
  for (const t of st.tornjevi) {
    const sp = t.odnesen ? null : statTornja(t).sposobnost;
    if (!sp) continue;
    let p = m.get(sp.kod);
    if (!p) { p = { kod: sp.kod, naziv: sp.naziv, ukupno: 0, spremno: 0, napunjeno: 0 }; m.set(sp.kod, p); }
    p.ukupno++;
    if (t.sposobnost <= 0) p.spremno++;
    p.napunjeno = Math.max(p.napunjeno, 1 - t.sposobnost / sp.punjenje);
  }
  return KODOVI.filter((k) => m.has(k)).map((k) => m.get(k)!);
}

/** Mjesto na vidljivom dijelu puta najbliže tački (x, z). */
function najblizeNaPutu(st: Stanje, x: number, z: number): { put: number; s: number; x: number; z: number } {
  let naj = { put: 0, s: 0, x: 0, z: 0, d: Infinity };
  stazeMape(st.mapa).forEach((sz, put) => {
    const j = st.mapa.putevi[put].jezgro;
    for (let s = j[0]; s <= j[1]; s += 1) {
      const q = polozaj(sz, s), d = Math.hypot(q.x - x, q.z - z);
      if (d < naj.d) naj = { put, s, x: q.x, z: q.z, d };
    }
  });
  return naj;
}

/** S koliko metara kazan krene ka meti (prikaz ga za to vrijeme spušta s neba). */
const KAZAN_VISINA = 24;
const najjaci = (st: Stanje) => st.protivnici.filter((p) => p.hp > 0).sort((a, b) => b.hp - a.hp || a.id - b.id)[0]!;

export type OdbijenaSposobnost = 'nema' | 'puni-se' | 'nije-talas' | 'nema-protivnika';

/**
 * Upotrijebi sposobnost (prvi spreman toranj s njom). Sve osim Pazarnog dana samo za vrijeme
 * talasa i kad ima protivnika. Vrati događaje (za efekte).
 */
export function upotrijebi(st: Stanje, kod: KodSposobnosti): { ok: true; ev: Dogadjaj[] } | { ok: false; razlog: OdbijenaSposobnost } {
  const sa = st.tornjevi.filter((t) => !t.odnesen && statTornja(t).sposobnost?.kod === kod);
  if (!sa.length || gotova(st)) return { ok: false, razlog: 'nema' };
  const tw = sa.find((t) => t.sposobnost <= 0);
  if (!tw) return { ok: false, razlog: 'puni-se' };
  if (kod !== 'pazar') {
    if (st.faza !== 'talas') return { ok: false, razlog: 'nije-talas' };
    if (!st.protivnici.some((p) => p.hp > 0)) return { ok: false, razlog: 'nema-protivnika' };
  }
  const ev: Dogadjaj[] = [{ t: 'sposobnost', toranj: tw.id, kod, x: tw.x, z: tw.z }];
  const s = statTornja(tw);
  const zona = (r: number, ostalo: number, put = 0, ps = 0, x = tw.x, z = tw.z) =>
    st.zone.push({ id: st.sljedeciId++, kod, toranj: tw.id, x, z, r, ostalo, tajmer: 0, put, s: ps });
  switch (kod) {
    case 'kisa-cevapa': zona(s.domet, SPOSOBNOSTI['kisa-cevapa'].trajanje); break;
    case 'nana-ljuta': zona(SPOSOBNOSTI['nana-ljuta'].r, SPOSOBNOSTI['nana-ljuta'].trajanje); break;
    case 'sofra': {
      const naj = najblizeNaPutu(st, tw.x, tw.z);
      zona(SPOSOBNOSTI.sofra.r, SPOSOBNOSTI.sofra.trajanje, naj.put, naj.s, naj.x, naj.z);
      ev[0] = { t: 'sposobnost', toranj: tw.id, kod, x: naj.x, z: naj.z };
      break;
    }
    case 'zima':
      for (const p of st.protivnici) {
        if (PROTIVNICI[p.vrsta].boss) uspori(p, 0.5, SPOSOBNOSTI.zima.trajanje);
        else { p.zaledjen = SPOSOBNOSTI.zima.trajanje; p.ledImun = 0; }
      }
      break;
    case 'poplava':
      for (const p of st.protivnici) {
        const pod = PROTIVNICI[p.vrsta];
        if (!pod.boss && !pod.leti) nazad(st, p, p.brzina * SPOSOBNOSTI.poplava.sekundi);
      }
      break;
    case 'jato': {
      const cilj = najjaci(st);
      const golubari = st.tornjevi.filter((t) => t.vrsta === 'golubar' && !t.odnesen);
      const ukupno = SPOSOBNOSTI.jato.steta + SPOSOBNOSTI.jato.poGolubaru * (golubari.length - 1);
      const u: Udar = { steta: ukupno / golubari.length, tip: 'udarac', krug: 0 };
      for (const g of golubari) baci(st, g, cilj, u, 'golub', 45, true);
      ev[0] = { t: 'sposobnost', toranj: tw.id, kod, x: cilj.x, z: cilj.z };
      break;
    }
    case 'pazar': zaradi(st, SPOSOBNOSTI.pazar.iznos); break;
    case 'kazan': {
      // pada pravo na najjačeg i prati ga; `KAZAN_VISINA` i brzina daju oko 0,8 s pada
      const cilj = najjaci(st), S = SPOSOBNOSTI.kazan;
      const pr = baci(st, tw, cilj, { steta: S.okolo, tip: 'udarac', krug: S.r, sredina: S.steta, topiOklop: true }, 'kazan', KAZAN_VISINA / 0.8, true);
      pr.x = cilj.x; pr.z = cilj.z - KAZAN_VISINA;
      ev[0] = { t: 'sposobnost', toranj: tw.id, kod, x: cilj.x, z: cilj.z };
      break;
    }
    case 'sevdalinka': for (const p of st.protivnici) uspori(p, SPOSOBNOSTI.sevdalinka.sporije, SPOSOBNOSTI.sevdalinka.trajanje); break;
    case 'koncert': {
      const S = SPOSOBNOSTI.koncert;
      udariKrug(st, tw.x, tw.z, { steta: S.steta, tip: 'zvuk', krug: S.r, omami: S.omama, bezStita: S.bezStita, topiOklop: true }, tw, mnozilac(st), ev, true, 'nota');
      st.protivnici = st.protivnici.filter((p) => p.hp > 0);
      break;
    }
    case 'sah-mat': {
      const mn = mnozilac(st), naZemlji = st.protivnici.filter((p) => p.hp > 0 && pogadja(false, p)), boss = (p: Protivnik) => !!PROTIVNICI[p.vrsta].boss;
      if (!naZemlji.length) return { ok: false, razlog: 'nema-protivnika' };
      const cijeli = (p: Protivnik) => ukupno(p.vrsta, p).hp;
      const [najveci] = naZemlji.filter((p) => !boss(p)).sort((a, b) => cijeli(b) - cijeli(a) || b.hp - a.hp || a.id - b.id);
      const { x, z } = najveci ?? naZemlji[0];
      ev[0] = { t: 'sposobnost', toranj: tw.id, kod, x, z };
      for (const p of naZemlji) if (boss(p)) skini(st, p, p.maxHp * SPOSOBNOSTI['sah-mat'].boss, tw, mn, ev);
      if (najveci) oboriSve(st, najveci, tw, mn, ev);
      st.protivnici = st.protivnici.filter((p) => p.hp > 0);
      break;
    }
  }
  tw.sposobnost = s.sposobnost!.punjenje;
  return { ok: true, ev };
}

// ---------------- simulacija ----------------

const trenutniTalas = (st: Stanje) => talasPartije(st, st.talas);
const mnozilac = (st: Stanje) => (st.talas > 0 ? trenutniTalas(st).hpMnozilac : 1);

function postaviPolozaj(st: Stanje, p: Protivnik) {
  const q = polozaj(stazeMape(st.mapa)[p.put], p.s);
  p.x = q.x; p.z = q.z; p.ugao = q.ugao;
}

/** Vrati protivnika `m` metara unazad (ne prije mjesta gdje se pojavio). */
function nazad(st: Stanje, p: Protivnik, m: number) {
  p.s = Math.max(stazeMape(st.mapa)[p.put].pocetak, p.s - m);
  postaviPolozaj(st, p);
}

function uspori(p: Protivnik, k: number, trajanje: number) {
  if (k > p.uspori || p.usporen <= 0) { p.uspori = k; p.usporen = trajanje; }
  else if (k === p.uspori) p.usporen = Math.max(p.usporen, trajanje);
}

/** Zadrži na mjestu na `s` sekundi (i bossa); poslije toga mora proći `PREDAH` da ga nešto opet zadrži. */
function zadrzi(st: Stanje, p: Protivnik, s: number) {
  if (s <= 0 || st.tik < (p.slobodanDo ?? 0)) return;
  p.omamljen = Math.max(p.omamljen, s);
  p.slobodanDo = st.tik + (s + PREDAH) / DT;
}

function dodaj(st: Stanje, vrsta: VrstaProtivnika, put: number, s: number, { oprema = false, civil, termosica }: Dodaci, mn: number, ev: Dogadjaj[], iz?: Protivnik): Protivnik {
  const pod = PROTIVNICI[vrsta];
  const hp = zdravljeSloja(vrsta, mn);
  const p: Protivnik = {
    id: st.sljedeciId++, vrsta, put, s, x: 0, z: 0, ugao: 0, hp, maxHp: hp, brzina: pod.brzina * (pravila(st).mnozilacBrzine ?? 1),
    oprema, ubrzan: false, tajmer: pod.izbacuje?.svakih ?? pod.omamljuje?.svakih ?? pod.odnosi?.svakih ?? 0, bezObnove: 0,
    usporen: 0, uspori: 0, omamljen: 0, zaledjen: 0, ledImun: 0, gori: 0, goriDps: 0, oznacen: 0, oznakaMn: 1,
    prizemljen: 0, jede: 0, jeo: 0, vracen: false, odgurnut: false, bezOklopa: false, otkriven: false,
  };
  if (civil) p.civil = true;
  if (termosica) p.termosica = true;
  if (vrsta === 'patrola') {
    const [v, r] = nextRandom(st.rng);
    st.rng = r;
    p.sluzba = SLUZBE[Math.floor(v * SLUZBE.length)];
  }
  postaviPolozaj(st, p);
  st.protivnici.push(p);
  ev.push(iz ? { t: 'pojavio', id: p.id, iz: iz.id } : { t: 'pojavio', id: p.id });
  return p;
}

/** Dodaj protivnika na put (za izlazak u talasu, testove i alat za balans). */
export function dodajProtivnika(st: Stanje, vrsta: VrstaProtivnika, put = 0, s?: number, d: boolean | Dodaci = {}): Protivnik {
  return dodaj(st, vrsta, put, s ?? stazeMape(st.mapa)[put].pocetak, typeof d === 'boolean' ? { oprema: d } : d, mnozilac(st), []);
}

/**
 * Šta sljedeći sloj preuzme od onoga iz kojeg je izašao: vatra, usporenje i oznaka traju dalje, a ono što se
 * svakome smije desiti samo jednom (vraćanje, guranje, sofra) i predah poslije zakivanja važe za cijelog
 * protivnika. Led, omama, istopljen oklop i skinut štit ostaju na sloju koji je pao.
 */
function preuzmi(d: Protivnik, p: Protivnik) {
  d.gori = p.gori; d.goriDps = p.goriDps; d.bezObnove = p.bezObnove;
  d.usporen = p.usporen; d.uspori = p.uspori;
  d.oznacen = p.oznacen; d.oznakaMn = p.oznakaMn;
  d.vracen = p.vracen; d.odgurnut = p.odgurnut; d.jeo = p.jeo;
  d.ledImun = p.zaledjen > 0 ? LED_IMUN : p.ledImun;
  if (p.slobodanDo) d.slobodanDo = p.slobodanDo;
  if (d.vrsta !== p.vrsta) return;
  // spao je samo oklop: to je isti čovjek (ili vozilo), pa nastavlja gdje je stao
  if (p.sluzba) d.sluzba = p.sluzba;
  d.tajmer = p.tajmer; d.ubrzan = p.ubrzan; d.brzina = p.brzina;
}

/**
 * Protivnik je pao: nagrada, pa iz njega izađe sljedeći sloj. Višak štete prelazi na prvog koji izađe, a šta
 * ostane i poslije njega, na sljedećeg. Vrati štetu koju niko nije primio.
 */
function padni(st: Stanje, p: Protivnik, toranj: Toranj | undefined, mn: number, ev: Dogadjaj[], visak = 0, tip: VrstaStete = 'udarac'): number {
  const sljedeci = ispod(p.vrsta, p);
  let km = nagrada(p.vrsta, p);
  // Mjenjačnica: +KM za svakog ko padne u njenom dometu; jednom za cijelog protivnika, inače bi svaki sloj plaćao
  if (!p.izSloja) for (const t of st.tornjevi) {
    const s = statTornja(t);
    if (!t.odnesen && s.mjenjacnica > 0 && Math.hypot(t.x - p.x, t.z - p.z) <= s.domet) km += s.mjenjacnica;
  }
  zaradi(st, km);
  if (toranj && !p.izSloja) toranj.pobijedio++;
  ev.push({ t: 'pao', id: p.id, vrsta: p.vrsta, km, x: p.x, z: p.z, sloj: sljedeci.length > 0, oprema: p.oprema });
  const pocetak = stazeMape(st.mapa)[p.put].pocetak;
  let k = 0;
  for (const n of sljedeci) for (let i = 0; i < n.broj; i++) {
    const d = dodaj(st, n.vrsta, p.put, Math.max(pocetak, p.s - k++ * RAZMAK_SLOJEVA), n, mn, ev, p);
    d.izSloja = true;
    preuzmi(d, p);
    // što je već letjelo prema njemu, stigne prvog koji izađe
    if (k === 1) for (const pr of st.projektili) if (pr.cilj === p.id) pr.cilj = d.id;
    if (visak > 1e-9) visak = pogodi(st, d, visak, tip, toranj, mn, ev) ?? visak;
  }
  return visak;
}

/**
 * Pogodak: otpornost i slabost po vrsti štete, oznaka (Golubar), pa oklop; Saobraćajac ubrza na
 * prvi pogodak. Vrati štetu koja je ostala poslije svih slojeva, ili null ako je štit odbije.
 */
function pogodi(st: Stanje, p: Protivnik, steta: number, tip: VrstaStete, toranj: Toranj | undefined, mn: number, ev: Dogadjaj[], topi = false): number | null {
  if (p.hp <= 0) return null;
  const pod = PROTIVNICI[p.vrsta];
  if (topi) p.bezOklopa = true;
  const oklop = p.bezOklopa ? 0 : pod.oklop ?? 0;
  const oz = p.oznacen > 0 ? p.oznakaMn : 1;
  const otpor = pod.steta?.[tip] ?? 1;
  const mnozi = (otpor === 0 && st.tik < (p.bezStitaDo ?? 0) ? 1 : otpor) * oz;
  const d = Math.max(0, steta * mnozi - oklop);
  if (d <= 0) { ev.push({ t: 'odbijeno', cilj: p.id }); return null; }
  // višak bez pojačanja i slabosti ovog sloja: sljedeći ima svoje
  const visak = Math.max(0, d - p.hp) / mnozi;
  st.steta[tip] += Math.min(d, p.hp);
  p.hp -= d;
  ev.push({ t: 'pogodak', cilj: p.id, steta: d, tip });
  if (tip === 'vatra') p.bezObnove = PREKID_OBNOVE;
  if (pod.ubrzanjeNaPogodak && !p.ubrzan) { p.ubrzan = true; p.brzina *= pod.ubrzanjeNaPogodak; }
  return p.hp <= 0 ? padni(st, p, toranj, mn, ev, visak, tip) : 0;
}

/** Obori bez obzira na zdravlje (dron pod mlazom, sitni pod tepsijom); samo ovaj sloj. */
function obori(st: Stanje, p: Protivnik, toranj: Toranj | undefined, mn: number, ev: Dogadjaj[]) {
  if (p.hp <= 0) return;
  ev.push({ t: 'pogodak', cilj: p.id, steta: p.hp, tip: 'udarac' });
  st.steta.udarac += p.hp;
  p.hp = 0;
  padni(st, p, toranj, mn, ev);
}

/** Skine tačno toliko zdravlja, bez obzira na oklop i štit. */
function skini(st: Stanje, p: Protivnik, steta: number, toranj: Toranj | undefined, mn: number, ev: Dogadjaj[]) {
  if (p.hp <= steta) { obori(st, p, toranj, mn, ev); return; }
  ev.push({ t: 'pogodak', cilj: p.id, steta, tip: 'udarac' });
  st.steta.udarac += steta;
  p.hp -= steta;
}

/** Obori cijelog protivnika: ovaj sloj i sve što iz njega izađe. */
function oboriSve(st: Stanje, p: Protivnik, toranj: Toranj | undefined, mn: number, ev: Dogadjaj[]) {
  const noviId = st.sljedeciId;
  obori(st, p, toranj, mn, ev);
  // ko izađe, stane na kraj liste, pa i njegovi slojevi dođu na red
  for (let i = 0; i < st.protivnici.length; i++) if (st.protivnici[i].id >= noviId) obori(st, st.protivnici[i], toranj, mn, ev);
}

/** Šteta izvan tornja (testovi, alat za balans). Vraća događaje; palog protivnika ukloni. */
export function nanesiStetu(st: Stanje, p: Protivnik, steta: number, tip: VrstaStete): Dogadjaj[] {
  const ev: Dogadjaj[] = [];
  pogodi(st, p, steta, tip, undefined, mnozilac(st), ev);
  st.protivnici = st.protivnici.filter((q) => q.hp > 0);
  return ev;
}

function zapali(p: Protivnik, v: { dps: number; trajanje: number }) {
  p.gori = Math.max(p.gori, v.trajanje);
  p.goriDps = Math.max(p.goriDps, v.dps);
}

/** Udar na jednog protivnika: šteta, pa sva stanja iz nadogradnji (ako šteta prođe). */
function primijeni(st: Stanje, p: Protivnik, u: Udar, tw: Toranj | undefined, mn: number, ev: Dogadjaj[]) {
  if (p.hp <= 0) return;
  const pod = PROTIVNICI[p.vrsta], boss = !!pod.boss;
  if (u.iskre) {
    ev.push({ t: 'krug', x: p.x, z: p.z, r: u.iskre.r, oblik: 'cekic' });
    for (const q of st.protivnici) if (q.hp > 0 && Math.hypot(q.x - p.x, q.z - p.z) <= u.iskre.r) zapali(q, u.iskre);
  }
  if (u.bezStita) p.bezStitaDo = st.tik + u.bezStita / DT;
  if (u.prizemlji && p.vrsta === 'dron') { obori(st, p, tw, mn, ev); return; }
  if (u.sitneObara && !boss && p.maxHp <= u.sitneObara) { obori(st, p, tw, mn, ev); return; }
  if (pogodi(st, p, u.steta, u.tip, tw, mn, ev, u.topiOklop) === null || p.hp <= 0) return;
  if (u.pali) zapali(p, u.pali);
  if (u.uspori) uspori(p, u.uspori.k, u.uspori.trajanje);
  if (u.prekiniObnovu) p.bezObnove = PREKID_OBNOVE;
  if (u.omami && !boss) p.omamljen = Math.max(p.omamljen, u.omami);
  if (u.zakuj) zadrzi(st, p, boss ? u.zakuj.boss : u.zakuj.obicni);
  if (u.zaledi) {
    if (boss) uspori(p, 0.5, u.zaledi);
    else if (p.ledImun <= 0 && p.zaledjen <= 0) p.zaledjen = u.zaledi;
  }
  if (u.vrati && !boss && !p.vracen && !pod.leti) { p.vracen = true; nazad(st, p, p.brzina * u.vrati); }
  if (u.odgurni && !boss && !p.odgurnut && !pod.leti) { p.odgurnut = true; nazad(st, p, u.odgurni); }
  if (u.oznaci) { p.oznacen = Math.max(p.oznacen, u.oznaci.trajanje); p.oznakaMn = u.oznaci.mnozilac; }
  if (u.prizemlji && p.vrsta === 'helikopter') p.prizemljen = Math.max(p.prizemljen, u.prizemlji);
}

const pogadja = (zrak: boolean, p: Protivnik) => zrak || !PROTIVNICI[p.vrsta].leti || p.prizemljen > 0;

/** Udar u krug oko (x, z): svi u krugu (i nevidljivi), leteći samo ako `zrak`; ko je izašao od `noviId`, izašao je u ovom istom udaru pa ga ne dira. */
function udariKrug(st: Stanje, x: number, z: number, u: Udar, tw: Toranj | undefined, mn: number, ev: Dogadjaj[], zrak: boolean, oblik: Oblik, noviId = st.sljedeciId) {
  ev.push({ t: 'krug', x, z, r: u.krug, oblik });
  for (const p of st.protivnici.slice()) {
    if (p.hp > 0 && p.id < noviId && Math.hypot(p.x - x, p.z - z) <= u.krug && pogadja(zrak, p)) primijeni(st, p, u, tw, mn, ev);
  }
}

/** Udar projektila koji ide dalje: ko poslije njega izađe iz `p`, upiše se u pogođene, jer jedan projektil skida jedan sloj. */
function probij(st: Stanje, pr: Projektil, p: Protivnik, u: Udar, tw: Toranj | undefined, mn: number, ev: Dogadjaj[]) {
  const noviId = st.sljedeciId;
  pr.pogodjeni.push(p.id);
  primijeni(st, p, u, tw, mn, ev);
  for (let i = st.protivnici.length - 1; i >= 0 && st.protivnici[i].id >= noviId; i--) pr.pogodjeni.push(st.protivnici[i].id);
}

/** Projektil koji prati metu. */
function baci(st: Stanje, tw: Toranj, cilj: Protivnik, udar: Udar, oblik: Oblik, brzina: number, zrak: boolean): Projektil {
  const pr: Projektil = {
    id: st.sljedeciId++, toranj: tw.id, vrstaTornja: tw.vrsta, oblik, x: tw.x, z: tw.z, cilj: cilj.id, cx: cilj.x, cz: cilj.z,
    brzina, udar, zrak, ravno: false, dx: 0, dz: 0, preostalo: 0, probija: 1, pogodjeni: [],
  };
  st.projektili.push(pr);
  return pr;
}

/** Projektil koji leti pravo pod uglom `ugao` od (x, z). */
function baciPravo(st: Stanje, tw: Toranj, x: number, z: number, ugao: number, udar: Udar, oblik: Oblik, brzina: number, zrak: boolean, domet: number, probija: number, pogodjeni: number[] = [], skokova = 0) {
  st.projektili.push({
    id: st.sljedeciId++, toranj: tw.id, vrstaTornja: tw.vrsta, oblik, x, z, cilj: 0, cx: x, cz: z,
    brzina, udar, zrak, ravno: true, dx: Math.sin(ugao), dz: Math.cos(ugao), preostalo: domet, probija, pogodjeni, skokova,
  });
}

/** Tacna se odbije od pogođenog ka najbližem koga još nije udarila i koga toranj može dohvatiti ispod krova; false ako nema kome. */
function odbij(st: Stanje, pr: Projektil, od: Protivnik, tw: Toranj | undefined): boolean {
  let naj: Protivnik | null = null, dn = SKOK_R;
  for (const p of st.protivnici) {
    if (p.hp <= 0 || pr.pogodjeni.includes(p.id) || !pogadja(pr.zrak, p) || (tw && zaklonjen(st, p, tw.x, tw.z))) continue;
    const d = Math.hypot(p.x - od.x, p.z - od.z);
    if (d < dn) { naj = p; dn = d; }
  }
  if (!naj) return false;
  const q = predvidi(st, naj, dn / pr.brzina), a = Math.atan2(q.x - od.x, q.z - od.z);
  pr.skokova!--;
  pr.x = od.x; pr.z = od.z; pr.dx = Math.sin(a); pr.dz = Math.cos(a);
  pr.preostalo = Math.max(pr.preostalo, dn + 6);
  return true;
}

/** Trenutna brzina protivnika (stanja iz nadogradnji). */
export function brzinaSada(p: Protivnik): number {
  if (p.omamljen > 0 || p.zaledjen > 0 || p.jede > 0) return 0;
  return p.brzina * (p.usporen > 0 ? 1 - p.uspori : 1);
}

/** Gdje će protivnik biti za `t` s (za nišanjenje pravih projektila). */
function predvidi(st: Stanje, p: Protivnik, t: number) {
  return polozaj(stazeMape(st.mapa)[p.put], p.s + brzinaSada(p) * t);
}

/** Ugao za pravi projektil: tamo gdje će meta biti kad on stigne. */
function nisani(st: Stanje, tw: Toranj, m: Protivnik, brzina: number): number {
  const q = predvidi(st, m, Math.hypot(m.x - tw.x, m.z - tw.z) / brzina);
  return Math.atan2(q.x - tw.x, q.z - tw.z);
}

/** Glavni napad tornja. */
function glavni(st: Stanje, tw: Toranj, s: Statistika, f: number, mn: number, ev: Dogadjaj[]) {
  if (tw.punjenje > 0) tw.punjenje -= DT * f;
  if (tw.punjenje > 0) return;
  const mete = izaberiMete(st, tw, s.meta);
  if (!mete.length) return;
  tw.punjenje = s.interval;
  tw.ugao = Math.atan2(mete[0].x - tw.x, mete[0].z - tw.z);
  if (s.takt) {
    // muzika: čuju je svi u krugu, i nevidljivi; svaki 4. takt je „Dert“
    const plac = !!s.dert && ++tw.ciklus % 4 === 0;
    ev.push({ t: 'napad', toranj: tw.id, cilj: mete[0].id }, { t: 'krug', x: tw.x, z: tw.z, r: s.domet, oblik: plac ? 'suze' : 'nota' });
    for (const p of izaberiMete(st, tw, Infinity, { domet: s.domet, zrak: s.zrak, vidi: true })) {
      primijeni(st, p, s.udar, tw, mn, ev);
      if (plac && p.hp > 0 && !PROTIVNICI[p.vrsta].boss) zadrzi(st, p, s.dert!);
    }
    return;
  }
  if (s.projektil <= 0) {
    // izbliza: meta, ili svi u luku ispred
    const pogodjeni = s.luk > 0
      ? st.protivnici.filter((p) => {
        if (p.hp <= 0 || Math.hypot(p.x - tw.x, p.z - tw.z) > s.domet || !mozeGadjatiD(s, p) || zaklonjen(st, p, tw.x, tw.z)) return false;
        const a = Math.atan2(p.x - tw.x, p.z - tw.z);
        return Math.abs(((a - tw.ugao + Math.PI * 3) % (Math.PI * 2)) - Math.PI) <= s.luk;
      })
      : mete;
    for (const p of pogodjeni) { ev.push({ t: 'napad', toranj: tw.id, cilj: p.id }); primijeni(st, p, s.udar, tw, mn, ev); }
    return;
  }
  if (s.probija > 1 || s.lepeza > 1 || s.somun > 0) {
    // pravo: nišani gdje će meta biti, lepeza oko toga
    const m = mete[0];
    const a0 = nisani(st, tw, m, s.projektil);
    tw.ugao = a0;
    ev.push({ t: 'napad', toranj: tw.id, cilj: m.id });
    const sredina = (s.lepeza - 1) / 2;
    for (let k = 0; k < s.lepeza; k++) {
      const a = a0 + (k - sredina) * LEPEZA;
      if (s.somun > 0 && k === Math.floor(sredina)) baciPravo(st, tw, tw.x, tw.z, a, { ...s.udar, rasprsni: s.somun }, 'somun', s.projektil, s.zrak, s.domet * 1.25, 1);
      else baciPravo(st, tw, tw.x, tw.z, a, s.udar, s.oblik, s.projektil, s.zrak, s.domet * 1.25, s.probija, [], s.skokova);
    }
    if (s.suprotno) {
      // druga na suprotnu stranu: na prvog iza leđa, a kad tamo nema nikoga, samo pravo nazad
      const iza = izaberiMete(st, tw, Infinity).find((p) => Math.cos(Math.atan2(p.x - tw.x, p.z - tw.z) - a0) < 0);
      baciPravo(st, tw, tw.x, tw.z, iza ? nisani(st, tw, iza, s.projektil) : a0 + Math.PI, s.udar, s.oblik, s.projektil, s.zrak, s.domet * 1.25, s.probija, [], s.skokova);
    }
    return;
  }
  for (const p of mete) { ev.push({ t: 'napad', toranj: tw.id, cilj: p.id }); baci(st, tw, p, s.udar, s.oblik, s.projektil, s.zrak); }
}

/** Dodatni napadi (papuča, pite, prskalica, pismo, paket, mangal, tacne). */
function dodatni(st: Stanje, tw: Toranj, s: Statistika, f: number, mn: number, ev: Dogadjaj[]) {
  const lista: [DodatniNapad, Dodatni | undefined][] = [['papuca', s.papuca], ['pite', s.pite], ['prska', s.prska], ['pismo', s.pismo], ['paket', s.paket], ['mangal', s.mangal], ['tacne', s.tacne]];
  for (const [k, d] of lista) {
    if (!d) continue;
    const t = (tw.dodatni[k] ?? 0) - DT * f;
    tw.dodatni[k] = t;
    if (t > 0) continue;
    if (k === 'prska') {
      const u = st.protivnici.filter((p) => p.hp > 0 && Math.hypot(p.x - tw.x, p.z - tw.z) <= d.domet && pogadja(d.zrak, p) && !zaklonjen(st, p, tw.x, tw.z));
      if (!u.length) continue;
      ev.push({ t: 'krug', x: tw.x, z: tw.z, r: d.domet, oblik: 'voda' });
      for (const p of u) primijeni(st, p, d.udar, tw, mn, ev);
    } else if (k === 'tacne') {
      // kruže stalno, pa udare i nevidljive
      const u = izaberiMete(st, tw, Infinity, { domet: d.domet, zrak: d.zrak, vidi: true });
      if (!u.length) continue;
      for (const p of u) primijeni(st, p, d.udar, tw, mn, ev);
    } else {
      const [cilj] = izaberiMete(st, tw, 1, { domet: d.domet, zrak: d.zrak, vidi: s.vidi });
      if (!cilj) continue;
      if (k === 'mangal') {
        const a = Math.atan2(cilj.x - tw.x, cilj.z - tw.z), ispred = s.mangal!.ispred;
        tw.ugao = a;
        const x = tw.x + Math.sin(a) * ispred, z = tw.z + Math.cos(a) * ispred;
        ev.push({ t: 'plamen', toranj: tw.id, x, z });
        for (const p of st.protivnici.slice()) if (p.hp > 0 && Math.hypot(p.x - x, p.z - z) <= d.udar.krug) primijeni(st, p, d.udar, tw, mn, ev);
      } else if (k === 'pite') {
        const pite = s.pite!, i = tw.ciklus % pite.redom.length;
        tw.ciklus++;
        baci(st, tw, cilj, pite.redom[i], pite.oblici[i], d.brzina, d.zrak);
      } else baci(st, tw, cilj, d.udar, d.oblik, d.brzina, d.zrak);
    }
    tw.dodatni[k] = d.interval;
  }
}

// ---------------- Šahisti: figure na putu ----------------

/** Gdje ide sljedeća figura: na put u dometu, što dalje od svih figura; prva što bliže tornju. Ispod krova samo izbliza. */
function mjestoFigure(st: Stanje, tw: Toranj, domet: number): { put: number; s: number; x: number; z: number } | null {
  let naj: { put: number; s: number; x: number; z: number } | null = null, nr = RAZMAK_FIGURA, nd = Infinity;
  stazeMape(st.mapa).forEach((sz, put) => {
    const j = st.mapa.putevi[put].jezgro;
    for (let s = Math.ceil(j[0]); s <= j[1]; s += 1) {
      const q = polozaj(sz, s), d = Math.hypot(q.x - tw.x, q.z - tw.z);
      if (d > domet || (d > POD_KROVOM_R && podKrovom(sz, s))) continue;
      let r = Infinity;
      for (const g of st.figure) r = Math.min(r, Math.hypot(g.x - q.x, g.z - q.z));
      if (r > nr + 1e-6 || (r >= nr - 1e-6 && d < nd)) { naj = { put, s, x: q.x, z: q.z }; nr = Math.max(nr, r); nd = d; }
    }
  });
  return naj;
}

/** Šahisti iznose figure dok ih na putu ne bude dovoljno; dok su sve tamo, sljedeća čeka puno punjenje. */
function iznesi(st: Stanje, tw: Toranj, s: Statistika, f: number, ev: Dogadjaj[]) {
  const { najvise, odjednom } = s.figure!;
  let fali = najvise;
  for (const g of st.figure) if (g.toranj === tw.id) fali--;
  if (fali <= 0) { tw.punjenje = s.interval; return; }
  if (tw.punjenje > 0) tw.punjenje -= DT * f;
  if (tw.punjenje > 0) return;
  tw.punjenje = s.interval;
  for (let k = 0; k < Math.min(odjednom, fali); k++) {
    const m = mjestoFigure(st, tw, s.domet);
    if (!m) return;
    const g: Figura = { id: st.sljedeciId++, toranj: tw.id, ...m, ostalo: s.probija, pogodjeni: [] };
    st.figure.push(g);
    if (!k) tw.ugao = Math.atan2(m.x - tw.x, m.z - tw.z);
    ev.push({ t: 'figura', toranj: tw.id, id: g.id });
  }
}

/** Ko naleti na figuru, primi udarac; kad potroši sve udarce, figura padne (ili skoči na sljedećeg). */
function udarciFigura(st: Stanje, mn: number, ev: Dogadjaj[]) {
  const tornjevi = new Map(st.tornjevi.map((tw) => [tw.id, tw]));
  for (const g of st.figure) {
    const tw = tornjevi.get(g.toranj)!, s = statTornja(tw);
    for (const p of st.protivnici.slice()) {
      if (g.ostalo <= 0) break;
      if (p.hp <= 0 || g.pogodjeni.includes(p.id) || !pogadja(false, p) || Math.hypot(p.x - g.x, p.z - g.z) > FIGURA_R) continue;
      const noviId = st.sljedeciId;
      g.ostalo--;
      g.pogodjeni.push(p.id);
      if (s.udar.krug > 0) udariKrug(st, g.x, g.z, s.udar, tw, mn, ev, false, 'figura', noviId);
      else primijeni(st, p, s.udar, tw, mn, ev);
      for (const q of st.protivnici) if (q.id >= noviId) g.pogodjeni.push(q.id);
      if (g.ostalo > 0) continue;
      ev.push({ t: 'figura-pala', toranj: tw.id, id: g.id, x: g.x, z: g.z });
      if (!s.skokova) continue;
      const skok: Projektil = {
        id: st.sljedeciId++, toranj: tw.id, vrstaTornja: tw.vrsta, oblik: 'figura', x: g.x, z: g.z, cilj: 0, cx: g.x, cz: g.z, brzina: SKOK_FIGURE,
        udar: { ...s.udar, krug: 0 }, zrak: false, ravno: true, dx: 0, dz: 0, preostalo: 0, probija: s.skokova, pogodjeni: [...g.pogodjeni], skokova: s.skokova,
      };
      if (odbij(st, skok, p, tw)) st.projektili.push(skok);
    }
  }
  st.figure = st.figure.filter((g) => g.ostalo > 0);
}

const POCETAK_DAME = new WeakMap<Toranj, { put: number; s: number }>();

/** Gdje je Dama: od mjesta najbližeg tornju krene ka ulazu, pa vidljivim dijelom puta šeta tamo i nazad. */
export function polozajDame(st: Stanje, tw: Toranj, brzina: number): { x: number; z: number; ugao: number } {
  let p = POCETAK_DAME.get(tw);
  if (!p) { p = najblizeNaPutu(st, tw.x, tw.z); POCETAK_DAME.set(tw, p); }
  const [od, doo] = st.mapa.putevi[p.put].jezgro, L = doo - od;
  const krug = (2 * L - (p.s - od) + tw.ciklus * DT * brzina) % (2 * L), naprijed = krug < L;
  const q = polozaj(stazeMape(st.mapa)[p.put], od + (naprijed ? krug : 2 * L - krug));
  return naprijed ? q : { ...q, ugao: q.ugao + Math.PI };
}

/** Dama udari svakoga na zemlji ko joj je blizu, i nevidljive i ispod krova. */
function dama(st: Stanje, tw: Toranj, d: Dodatni, f: number, mn: number, ev: Dogadjaj[]) {
  tw.ciklus++;
  const t = (tw.dodatni.dama ?? 0) - DT * f;
  tw.dodatni.dama = t;
  if (t > 0) return;
  const q = polozajDame(st, tw, d.brzina);
  const u = st.protivnici.filter((p) => p.hp > 0 && pogadja(d.zrak, p) && Math.hypot(p.x - q.x, p.z - q.z) <= d.domet);
  if (!u.length) return;
  tw.dodatni.dama = d.interval;
  ev.push({ t: 'krug', x: q.x, z: q.z, r: d.domet, oblik: 'figura' });
  for (const p of u) primijeni(st, p, d.udar, tw, mn, ev);
}

/** Savjetnici: uz svaku figuru, i uz Damu, protivnici na zemlji uspore. */
function savjetnici(st: Stanje) {
  for (const tw of st.tornjevi) {
    const s = statTornja(tw);
    if (!s.savjetnici) continue;
    const mjesta: { x: number; z: number }[] = st.figure.filter((g) => g.toranj === tw.id);
    if (s.dama && !tw.odnesen) mjesta.push(polozajDame(st, tw, s.dama.brzina));
    for (const p of st.protivnici) if (p.hp > 0 && pogadja(false, p) && mjesta.some((m) => Math.hypot(p.x - m.x, p.z - m.z) <= SAVJETNICI_R)) uspori(p, s.savjetnici, 0.3);
  }
}

function udaljenostDoDuzi(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
  return Math.hypot(ax + dx * t - px, az + dz * t - pz);
}

/** Koji toranj Veliki pauk sada može odnijeti: najbliži u dohvatu, ako poslije toga ostane dovoljno drugih. */
export function zaParking(st: Stanje, p: Protivnik, o: { r: number; najvise: number }): Toranj | undefined {
  const odneseno = st.tornjevi.filter((t) => t.odnesen).length;
  if (odneseno >= Math.min(o.najvise, Math.floor(st.tornjevi.length / 2))) return undefined;
  let naj: Toranj | undefined, dn = o.r;
  for (const t of st.tornjevi) {
    if (t.odnesen || t.placen) continue;
    const d = Math.hypot(t.x - p.x, t.z - p.z);
    if (d <= dn) { naj = t; dn = d; }
  }
  return naj;
}

/** Kraj talasa ili partije: svi odneseni tornjevi se vraćaju na svoja mjesta. */
function vratiSve(st: Stanje, ev: Dogadjaj[]) {
  for (const t of st.tornjevi) {
    if (t.odnesen) { t.odnesen = undefined; ev.push({ t: 'vracen', toranj: t.id }); }
    t.placen = undefined;
  }
}

/** Jedan korak simulacije (1/60 s). Vraća događaje tog koraka. */
/** Put s najdužim vidljivim dijelom (njime idu bossovi, da ih igrač stigne gađati). */
function najduziPut(m: Mapa): number {
  const staze = stazeMape(m);
  let best = 0;
  staze.forEach((s, i) => { if (s.kraj - s.pocetak > staze[best].kraj - staze[best].pocetak) best = i; });
  return best;
}

export function korak(st: Stanje): Dogadjaj[] {
  if (st.faza !== 'talas') return [];
  const ev: Dogadjaj[] = [];
  const tal = trenutniTalas(st), mn = tal.hpMnozilac;
  const staze = stazeMape(st.mapa);
  const t = st.tik * DT;

  // 1. izlazak protivnika po grupama; na mapi s dva ulaza naizmjenično, a bossovi dužim putem
  tal.grupe.forEach((gr, i) => {
    while (st.izaslo[i] < gr.broj && gr.od + st.izaslo[i] * gr.razmak <= t + 1e-9) {
      const put = (gr.put ?? (PROTIVNICI[gr.vrsta].boss ? najduziPut(st.mapa) : st.izlazak)) % staze.length;
      dodaj(st, gr.vrsta, put, staze[put].pocetak, gr, mn, ev);
      st.izaslo[i]++;
      st.izlazak++;
    }
  });

  // 2. sposobnosti protivnika i stanja (vatra, led, omama…)
  for (const tw of st.tornjevi) if (tw.omamljen > 0) tw.omamljen = Math.max(0, tw.omamljen - DT);
  for (const p of st.protivnici.slice()) {
    if (p.hp <= 0) continue;
    const pod = PROTIVNICI[p.vrsta];
    if (p.gori > 0) {
      p.gori -= DT;
      const d = p.goriDps * DT * (pod.steta?.vatra ?? 1) * (p.oznacen > 0 ? p.oznakaMn : 1);
      st.steta.vatra += Math.min(d, p.hp);
      p.hp -= d;
      p.bezObnove = PREKID_OBNOVE;
      if (p.gori <= 0) p.goriDps = 0;
      if (p.hp <= 0) { padni(st, p, undefined, mn, ev); continue; }
    }
    if (p.usporen > 0) p.usporen -= DT;
    if (p.omamljen > 0) p.omamljen -= DT;
    if (p.zaledjen > 0) { p.zaledjen -= DT; if (p.zaledjen <= 0) p.ledImun = LED_IMUN; } else if (p.ledImun > 0) p.ledImun -= DT;
    if (p.oznacen > 0) p.oznacen -= DT;
    if (p.prizemljen > 0) p.prizemljen -= DT;
    if (p.jede > 0) p.jede -= DT;
    if (p.bezObnove > 0) p.bezObnove = Math.max(0, p.bezObnove - DT);
    else if (pod.obnova || p.termosica) p.hp = Math.min(p.maxHp, p.hp + ((pod.obnova ?? 0) + (p.termosica ? p.maxHp * OBNOVA_TERMOSICE : 0)) * DT);
    if (pod.lijeci) {
      for (const q of st.protivnici) if (q !== p && q.hp > 0 && Math.hypot(q.x - p.x, q.z - p.z) <= pod.lijeci.r) q.hp = Math.min(q.maxHp, q.hp + pod.lijeci.hpPoS * DT);
    }
    if (pod.izbacuje) {
      p.tajmer -= DT;
      if (p.tajmer <= 0) { p.tajmer += pod.izbacuje.svakih; dodaj(st, pod.izbacuje.vrsta, p.put, Math.max(staze[p.put].pocetak, p.s - 3), p, mn, ev, p); }
    }
    if (pod.omamljuje) {
      p.tajmer -= DT;
      if (p.tajmer <= 0) {
        p.tajmer += pod.omamljuje.svakih;
        const pogodjeni = st.tornjevi.filter((tw) => !tw.odnesen && Math.hypot(tw.x - p.x, tw.z - p.z) <= pod.omamljuje!.r);
        for (const tw of pogodjeni) tw.omamljen = Math.max(tw.omamljen, pod.omamljuje.trajanje);
        if (pogodjeni.length) ev.push({ t: 'omama', od: p.id, tornjevi: pogodjeni.map((tw) => tw.id) });
      }
    }
    if (pod.odnosi) {
      p.tajmer = Math.max(0, p.tajmer - DT);
      const tw = p.tajmer <= 0 ? zaParking(st, p, pod.odnosi) : undefined;
      if (tw) {
        p.tajmer = pod.odnosi.svakih;
        tw.odnesen = true;
        tw.omamljen = 0;
        // što majstor radi na svom mjestu prestaje; sofra je na putu, pa ostaje
        st.zone = st.zone.filter((z) => z.toranj !== tw.id || z.kod === 'sofra');
        ev.push({ t: 'odnio', od: p.id, toranj: tw.id });
      }
    }
  }

  // 3. sposobnosti koje traju (kiša ćevapa, ljuta nana, sofra)
  if (st.zone.length) {
    const tornjevi = new Map(st.tornjevi.map((tw) => [tw.id, tw]));
    for (const z of st.zone) {
      z.ostalo -= DT;
      const tw = tornjevi.get(z.toranj);
      if (z.kod === 'sofra') {
        for (const p of st.protivnici) {
          const pod = PROTIVNICI[p.vrsta];
          // na mapi s dva puta sofra stoji na jednom, ali služi i one koji istim mjestom idu drugim putem
          const doSofre = p.put === z.put ? Math.abs(p.s - z.s) : Math.hypot(p.x - z.x, p.z - z.z);
          if (!pod.boss && !pod.leti && p.jeo !== z.id && doSofre <= z.r) { p.jede = SPOSOBNOSTI.sofra.jede; p.jeo = z.id; }
        }
        continue;
      }
      z.tajmer -= DT;
      if (z.tajmer > 1e-9 || z.ostalo <= 1e-9) continue;
      const ljuta = z.kod === 'nana-ljuta';
      const sp = ljuta ? SPOSOBNOSTI['nana-ljuta'] : SPOSOBNOSTI['kisa-cevapa'];
      z.tajmer += sp.svakih;
      for (const p of st.protivnici.slice()) {
        if (p.hp <= 0 || Math.hypot(p.x - z.x, p.z - z.z) > z.r || !pogadja(!ljuta, p)) continue;
        const boss = ljuta && PROTIVNICI[p.vrsta].boss;
        pogodi(st, p, sp.steta * (boss ? SPOSOBNOSTI['nana-ljuta'].bossovima : 1), 'udarac', tw, mn, ev);
      }
    }
    st.zone = st.zone.filter((z) => z.ostalo > 0);
  }
  st.protivnici = st.protivnici.filter((p) => p.hp > 0);

  // 4. kretanje; ko prođe kraj puta, oduzme živote
  const prosli = new Set<number>();
  for (const p of st.protivnici) {
    p.s += brzinaSada(p) * DT;
    if (p.s >= staze[p.put].kraj) {
      const z = PROTIVNICI[p.vrsta].zivoti;
      const n = z === 'sve' ? st.zivoti : z;
      st.zivoti = Math.max(0, st.zivoti - n);
      prosli.add(p.id);
      ev.push({ t: 'prosao', id: p.id, zivoti: n });
    } else postaviPolozaj(st, p);
  }
  if (prosli.size) st.protivnici = st.protivnici.filter((p) => !prosli.has(p.id));
  if (st.zivoti <= 0) {
    st.faza = 'poraz';
    st.projektili = [];
    st.zone = [];
    vratiSve(st, ev);
    ev.push({ t: 'poraz' });
    st.tik++;
    return ev;
  }

  // 5. Golubar (i Harmonikaš s „Rasplakanima“): otkriva nevidljive; Golubar i ubrzava tornjeve u dometu
  const ubrzanje = new Map<number, number>();
  for (const p of st.protivnici) p.otkriven = false;
  for (const g of st.tornjevi) {
    if (g.odnesen) continue;
    const s = statTornja(g);
    if (s.otkriva) for (const p of st.protivnici) if (Math.hypot(p.x - g.x, p.z - g.z) <= s.domet) p.otkriven = true;
    if (s.ubrzava > 0) {
      for (const tw of st.tornjevi) {
        if (Math.hypot(tw.x - g.x, tw.z - g.z) <= s.domet) ubrzanje.set(tw.id, Math.max(ubrzanje.get(tw.id) ?? 0, s.ubrzava));
      }
    }
  }

  // 6. tornjevi napadaju; sposobnosti se pune
  for (const tw of st.tornjevi) {
    if (tw.odnesen) continue;
    const s = statTornja(tw);
    if (s.sposobnost && !s.sposobnost.uTalasima && tw.sposobnost > 0) tw.sposobnost = Math.max(0, tw.sposobnost - DT);
    if (tw.omamljen > 0) continue;
    const f = 1 + (ubrzanje.get(tw.id) ?? 0);
    if (s.meta > 0) glavni(st, tw, s, f, mn, ev);
    if (s.figure) iznesi(st, tw, s, f, ev);
    if (s.dama) dama(st, tw, s.dama, f, mn, ev);
    dodatni(st, tw, s, f, mn, ev);
  }
  savjetnici(st);
  if (st.figure.length) udarciFigura(st, mn, ev);

  // 7. projektili: koji prate metu lete do nje (ako padne prije, nestanu ili prsnu na njenom
  //    mjestu); pravi lete pravo i pogađaju svakog na putu dok ne potroše probijanje
  if (st.projektili.length) {
    const stari = st.projektili.slice();
    const stariId = new Set(stari.map((p) => p.id));
    const poId = new Map(st.protivnici.map((p) => [p.id, p]));
    const tornjevi = new Map(st.tornjevi.map((tw) => [tw.id, tw]));
    const ostaju = [];
    for (const pr of stari) {
      const tw = tornjevi.get(pr.toranj);
      const korakM = pr.brzina * DT;
      if (pr.ravno) {
        let gotov = false;
        let x2 = pr.x + pr.dx * korakM, z2 = pr.z + pr.dz * korakM;
        for (const p of st.protivnici) {
          if (p.hp <= 0 || pr.pogodjeni.includes(p.id) || !pogadja(pr.zrak, p)) continue;
          if (udaljenostDoDuzi(p.x, p.z, pr.x, pr.z, x2, z2) > POGODAK_R || (tw && zaklonjen(st, p, tw.x, tw.z))) continue;
          if (pr.udar.rasprsni && tw) {
            // Somun-bomba: raspadne se u ćevape na sve strane
            const { rasprsni, ...osnovni } = pr.udar;
            probij(st, pr, p, osnovni, tw, mn, ev);
            const s = statTornja(tw);
            for (let k = 0; k < rasprsni; k++) baciPravo(st, tw, p.x, p.z, (k / rasprsni) * Math.PI * 2, s.udar, 'cevap', s.projektil * 0.8, s.zrak, 14, s.probija, [...pr.pogodjeni]);
            ev.push({ t: 'krug', x: p.x, z: p.z, r: 3, oblik: 'somun' });
            gotov = true;
          } else if (pr.udar.krug > 0) {
            udariKrug(st, p.x, p.z, pr.udar, tw, mn, ev, pr.zrak, pr.oblik);
            gotov = true;
          } else {
            probij(st, pr, p, pr.udar, tw, mn, ev);
            if (--pr.probija <= 0) gotov = true;
            else if (pr.skokova && odbij(st, pr, p, tw)) { x2 = pr.x; z2 = pr.z; break; }
          }
          if (gotov) break;
        }
        pr.x = x2; pr.z = z2; pr.preostalo -= korakM;
        if (!gotov && pr.preostalo > 0) ostaju.push(pr);
        continue;
      }
      const cilj = poId.get(pr.cilj);
      if (cilj && cilj.hp > 0) { pr.cx = cilj.x; pr.cz = cilj.z; }
      const d = Math.hypot(pr.cx - pr.x, pr.cz - pr.z);
      if (d <= korakM) {
        const noviId = st.sljedeciId;
        if (pr.udar.sredina && cilj) primijeni(st, cilj, { ...pr.udar, steta: pr.udar.sredina - pr.udar.steta, krug: 0 }, tw, mn, ev);
        if (pr.udar.krug > 0) udariKrug(st, pr.cx, pr.cz, pr.udar, tw, mn, ev, pr.zrak, pr.oblik, noviId);
        else if (cilj && cilj.hp > 0) primijeni(st, cilj, pr.udar, tw, mn, ev);
        continue;
      }
      pr.x += ((pr.cx - pr.x) / d) * korakM;
      pr.z += ((pr.cz - pr.z) / d) * korakM;
      ostaju.push(pr);
    }
    // novi projektili (ćevapi iz somuna) nastali u ovoj petlji kreću u sljedećem koraku
    st.projektili = [...ostaju, ...st.projektili.filter((p) => !stariId.has(p.id))];
  }
  st.protivnici = st.protivnici.filter((p) => p.hp > 0);

  // 8. kraj talasa: svi izašli i nikog nema
  st.tik++;
  if (tal.grupe.every((gr, i) => st.izaslo[i] >= gr.broj)) {
    if (st.protivnici.length === 0) zavrsiTalas(st, ev);
    else if (pravila(st).bezPauze && st.talas < st.brojTalasa && st.tik * DT >= trajanjeIzlaska(tal) + RAZMAK_BEZ_PAUZE) preklopi(st, ev);
  }
  return ev;
}

/** Bez pauze: sljedeći talas krene dok su protivnici iz prethodnog još na putu. */
function preklopi(st: Stanje, ev: Dogadjaj[]) {
  isplati(st, ev);
  // koraci talasa se broje iznova, pa se pomjera i ono što se po njima računa
  for (const p of st.protivnici) {
    if (p.slobodanDo) p.slobodanDo -= st.tik;
    if (p.bezStitaDo) p.bezStitaDo -= st.tik;
  }
  sljedeciTalas(st);
}

/** Kraj talasa: svi su pali ili prošli. */
function zavrsiTalas(st: Stanje, ev: Dogadjaj[]) {
  st.projektili = [];
  st.zone = [];
  vratiSve(st, ev);
  for (const g of st.figure) g.pogodjeni = [];
  // tornjevi kreću u sljedeći talas napunjeni, pa sačuvana partija ide isto kao nesačuvana
  for (const tw of st.tornjevi) { tw.punjenje = 0; tw.omamljen = 0; tw.dodatni = {}; tw.ciklus = 0; }
  isplati(st, ev);
  if (st.talas < st.brojTalasa || st.slobodna) {
    if (pravila(st).bezPauze) sljedeciTalas(st);
    else st.faza = 'priprema';
  } else if (ciljIspunjen(st)) { st.faza = 'pobjeda'; ev.push({ t: 'pobjeda' }); } else { st.faza = 'poraz'; ev.push({ t: 'poraz' }); }
}

/** Bonus za talas, zarada Suvenirnica (ili u kasu), punjenje Pazarnog dana. */
function isplati(st: Stanje, ev: Dogadjaj[]) {
  const bonus = bonusTalasa(st.talas);
  let zarada = 0;
  for (const tw of st.tornjevi) {
    const s = statTornja(tw), { iznos } = zaradaTornja(st, tw);
    if (iznos > 0) {
      if (s.kasa) tw.kasa = Math.min(s.kasa.max, Math.round(tw.kasa * (1 + s.kasa.rast)) + iznos);
      else zarada += iznos;
    }
    if (s.sposobnost?.uTalasima && tw.sposobnost > 0) tw.sposobnost--;
  }
  zaradi(st, bonus + zarada);
  ev.push({ t: 'kraj-talasa', talas: st.talas, bonus, zarada });
}

/** Odigraj trenutni talas do kraja (za testove i bota za balans). Vraća sve događaje. */
export function doKrajaTalasa(st: Stanje, maxSekundi = 900): Dogadjaj[] {
  const sve: Dogadjaj[] = [];
  for (let i = 0; i < maxSekundi / DT && st.faza === 'talas'; i++) for (const e of korak(st)) sve.push(e);
  return sve;
}

// ---------------- čuvanje (na početku svakog talasa, plan §3) ----------------

export interface Snimak {
  verzija: 1;
  mapa: string;
  tezina: Tezina;
  dostupni: VrstaTornja[];
  talas: number;
  slobodna: boolean;
  novac: number;
  zivoti: number;
  rng: number;
  tornjevi: Pick<Toranj, 'vrsta' | 'x' | 'z' | 'meta' | 'ulozeno' | 'pobijedio' | 'grane' | 'sposobnost' | 'kasa'>[];
  /** Figure na putu: `t` je redni broj tornja u `tornjevi`. */
  figure?: { t: number; put: number; s: number; ostalo: number }[];
  /** Partija je počela (ili se već nastavila) sa slojevitim protivnicima; starije nemaju ovo polje. */
  slojevi?: true;
  /** Samo u starim snimcima: novčići s mape, kojih više nema; `ucitaj` ih isplati. */
  sitnis?: { iznos: number }[];
}

/** Snimak partije; samo između talasa (inače null). Zadatak je kratak, pa se ne čuva. */
export function sacuvaj(st: Stanje): Snimak | null {
  if (st.faza !== 'priprema' || st.zadatak) return null;
  return {
    verzija: 1, slojevi: true, mapa: st.mapa.id, tezina: st.tezina, dostupni: [...st.dostupni], talas: st.talas, slobodna: st.slobodna,
    novac: st.novac, zivoti: st.zivoti, rng: st.rng,
    tornjevi: st.tornjevi.map(({ vrsta, x, z, meta, ulozeno, pobijedio, grane, sposobnost, kasa }) => ({ vrsta, x, z, meta, ulozeno, pobijedio, grane: [grane[0], grane[1]], sposobnost, kasa })),
    ...(st.figure.length && { figure: st.figure.map(({ toranj, put, s, ostalo }) => ({ t: st.tornjevi.findIndex((t) => t.id === toranj), put, s, ostalo })) }),
  };
}

export function ucitaj(mapa: Mapa, s: Snimak): Stanje {
  if (s.verzija !== 1) throw new Error(`nepoznata verzija snimka ${s.verzija}`);
  if (s.mapa !== mapa.id) throw new Error(`snimak je za mapu ${s.mapa}, ne ${mapa.id}`);
  const st = novaIgra(mapa, s.tezina, { seed: s.rng, dostupni: s.dostupni });
  st.talas = s.talas; st.slobodna = s.slobodna; st.novac = (s.sitnis ?? []).reduce((n, c) => n + c.iznos, s.novac); st.zivoti = s.zivoti;
  st.tornjevi = s.tornjevi.map((t) => ({
    ...t, grane: [t.grane[0], t.grane[1]], sposobnost: t.sposobnost ?? 0, kasa: t.kasa ?? 0,
    id: st.sljedeciId++, punjenje: 0, omamljen: 0, ugao: 0, dodatni: {}, ciklus: 0,
  }));
  for (const { t, put, s: ps, ostalo } of s.figure ?? []) {
    const tw = st.tornjevi[t], staza = stazeMape(mapa)[put];
    if (!tw || !staza) continue;
    const { x, z } = polozaj(staza, ps);
    st.figure.push({ id: st.sljedeciId++, toranj: tw.id, put, s: ps, x, z, ostalo, pogodjeni: [] });
  }
  return st;
}
