import {
  CLANOVI, LIDERSKE, SALTERI,
  type Akcija, type ClanId, type FazaVrha, type Jezik, type SignalSjednice, type StanjeClana, type StanjeSjednice, type StanjeVrha,
} from '../ugovor';
import { ponudaVrha } from './ekonomija';
import { zapocniMjesto } from './karijera';
import { cijeli, izmedju, javi, noviPapir, promijeni, type Partija, type TrenSjednice } from './partija';
import { korakDrzanja } from './pecat';
import { broj, cio, jedanOd, obj } from './provjera';

/**
 * Vrh mandata (plan §6 i §8): sjednica Predsjedništva, izborna noć, pregovori i kraj. `Stanje.vrh` stoji preko
 * mjesta, koje ispod miruje.
 *
 * Pravilo iz §2: skala, brzine, šanse i pauze su svima iste. Brzine i predsjedavanje idu ukrug, a ko prvi
 * predsjedava, ko traži pauzu i ko nađe zapetu uvijek se izvlači.
 */
const JEZICI: readonly Jezik[] = ['bs', 'hr', 'sr'];
const FAZE = ['sjednica', 'izbori', 'koalicija', 'kraj'] as const;

/* ───────────── Sjednica: brojke ───────────── */

/** Igla ide lijevo-desno oko sredine kao klatno; otklon 0–0,5. */
const OTKLON = 0.42;
/** Tri brzine (radijana u sekundi): jedan prolaz kroz cijelu skalu traje 2,5 do 4 s. */
const BRZINE = [0.8, 1, 1.25] as const;
/** Pola širine zelenog polja: član i predsjedavajući. */
const POLA_ZELENOG = 0.26;
const POLA_PREDSJEDAVAJUCEM = 0.32;
/** Drugi mandat je malo zahtjevniji. */
const DRUGI = { brzina: 1.15, uze: 0.02 } as const;
/** Važećih pečata u jednom krugu. */
const TREBA = 15;

/** Toliko poslije izlaska igle lampica još gori, a pečat važi još malo duže: dok prst i ekran stignu. */
const PRASTA_MS = 200;
const PRASTA_PECAT_MS = 300;
/** Papir obiđe trojicu: toliko prođe do sljedećeg pečata. Raniji dodir se ne računa ni kao greška. */
const RAZMAK_PECATA_MS = 350;
/** Ispravka zapete; za svaku novu grešku zaredom duža, pa se lupanje bez gledanja ne isplati. */
const ZAPETA_MS = 1_200;
const ZAPETA_VISE_MS = 600;
const NAJVISE_GRESAKA = 3;
const ZAPETA_KRUGA_MS = 2_400;

const ROTACIJA_MS = 30_000;
const PAUZA_MS = 7_000;
const RAZMAK_PAUZA_MS = [25_000, 40_000] as const;
const KAFA_MS = 12_000;
const KAFA_SMIRI_MS = 2_000;
/** Koliko pauze ostane kad onaj ko ju je tražio dobije kafu. */
const PAUZA_UZ_KAFU_MS = 700;

/* ───────────── Izborna noć ───────────── */

const NOC_MS = 24_000;
const LISTIC_UBRZA_MS = 250;

/* ───────────── Faze ───────────── */

const svima = <T>(f: (c: ClanId) => T) => Object.fromEntries(CLANOVI.map((c) => [c, f(c)])) as Record<ClanId, T>;
const jedan = (p: Partija): ClanId => CLANOVI[cijeli(p.tajno, CLANOVI.length)];

function zeleno(mandat: number, predsjedava: boolean): Pick<StanjeClana, 'od' | 'do'> {
  const pola = (predsjedava ? POLA_PREDSJEDAVAJUCEM : POLA_ZELENOG) - (mandat > 1 ? DRUGI.uze : 0);
  return { od: 0.5 - pola, do: 0.5 + pola };
}

const noviTrenSjednice = (p: Partija): TrenSjednice => ({
  ugao: svima(() => cijeli(p.tajno, 2) * Math.PI), van: svima(() => 0),
  red: cijeli(p.tajno, 3), odPecata: Infinity, gresaka: 0, doPauze: izmedju(p.tajno, ...RAZMAK_PAUZA_MS),
});

function pocetakFaze(p: Partija, faza: FazaVrha): StanjeVrha {
  const { mandat, karijera } = p.st;
  switch (faza) {
    case 'sjednica': {
      const predsjedava = jedan(p);
      p.tren.sjednica = null;
      return {
        faza, clanovi: svima((c) => ({ igla: 0.5, ...zeleno(mandat, c === predsjedava), uZelenom: true, kafa: 1, smirenMs: 0 })),
        predsjedava, doRotacijeMs: ROTACIJA_MS, treba: TREBA, zastoj: null,
        // Saglasnost se ne gubi: ko ju je već dobio, nastavlja od gotovog papira.
        ...(karijera.saglasnost ? { krug: JEZICI.length - 1, pecata: TREBA, saglasni: true } : { krug: 0, pecata: 0, saglasni: false }),
      };
    }
    case 'izbori':
      return { faza, protekloMs: 0, ukupnoMs: NOC_MS, listica: 0 };
    case 'koalicija': {
      p.tajno.pregovori ||= 1 + cijeli(p.tajno, 1e9);
      const t = { sjeme: p.tajno.pregovori };
      const resori = [...SALTERI];
      return { faza, ponuda: LIDERSKE.map((lider) => ({ lider, resor: resori.splice(cijeli(t, resori.length), 1)[0] })) };
    }
    case 'kraj':
      return { faza };
  }
}

function papirVrha(p: Partija) {
  const { vrh, papir } = p.st;
  const novi = noviPapir(p.tajno, papir.broj + 1);
  if (vrh?.faza === 'sjednica') promijeni(p, { papir: { ...novi, jezik: JEZICI[vrh.krug], vrsta: 'saglasnost' } });
  else if (vrh?.faza === 'izbori') promijeni(p, { papir: { ...novi, vrsta: 'listic' } });
  else if (papir.vrsta) promijeni(p, { papir: novi });
}

function udji(p: Partija, faza: FazaVrha) {
  promijeni(p, { vrh: pocetakFaze(p, faza) });
  papirVrha(p);
  javi(p, { tip: 'vrh', faza });
  const { vrh } = p.st;
  if (vrh?.faza === 'sjednica' && !vrh.saglasni) sjednica(p, vrh, 'pocetak', vrh.predsjedava);
}
function izadji(p: Partija) {
  promijeni(p, { vrh: null });
  papirVrha(p);
  javi(p, { tip: 'vrh', faza: null });
}

/** Faza iz zapisa: izborna noć nastavlja gdje je stala, sjednica kreće iznova, a ponuda na pregovorima ostaje ista. */
export function vrhIzZapisa(p: Partija, x: unknown) {
  const z = obj(x);
  const faza = jedanOd(z.faza, FAZE);
  if (!faza || (p.st.mandat > 1 && (faza === 'izbori' || faza === 'koalicija'))) return;
  const vrh = pocetakFaze(p, faza);
  promijeni(p, { vrh: vrh.faza === 'izbori' ? { ...vrh, protekloMs: broj(z.protekloMs, 0, 0, vrh.ukupnoMs), listica: cio(z.listica, 0) } : vrh });
  papirVrha(p);
}

/* ───────────── Pečat ───────────── */

const sjednica = (p: Partija, s: StanjeSjednice, sta: SignalSjednice['sta'], clan?: ClanId) => {
  promijeni(p, { vrh: s });
  javi(p, { tip: 'sjednica', sta, krug: s.krug, pecata: s.pecata, ...(clan && { clan }) });
};
const zastani = (p: Partija, s: StanjeSjednice, zbog: 'zapeta' | 'pauza', clan: ClanId, ms: number) =>
  sjednica(p, { ...s, zastoj: { zbog, clan, preostaloMs: ms, ukupnoMs: ms } }, zbog, clan);

/** Otisak na papiru koji ne donosi KM, ali se broji u karijeri. */
function otisak(p: Partija) {
  const { papir, karijera } = p.st;
  promijeni(p, { karijera: { ...karijera, pecata: karijera.pecata + 1 } });
  papirVrha(p);
  javi(p, { tip: 'pecat', vrijednost: 0, tinta: false, izHrpe: false, triVerzije: false, papir });
}

/** Pečat dok traje vrh. Vraća false kad papir nije udaren. */
export function pecatVrha(p: Partija): boolean {
  const v = p.st.vrh;
  if (v?.faza === 'izbori') return listic(p);
  if (v?.faza !== 'sjednica' || v.zastoj || v.saglasni) return false;
  const t = (p.tren.sjednica ??= noviTrenSjednice(p));
  if (t.odPecata < RAZMAK_PECATA_MS) return false;

  const protiv = CLANOVI.filter((c) => t.van[c] > PRASTA_PECAT_MS);
  if (protiv.length) {
    const ms = ZAPETA_MS + ZAPETA_VISE_MS * Math.min(NAJVISE_GRESAKA, t.gresaka++);
    zastani(p, v, 'zapeta', protiv[cijeli(p.tajno, protiv.length)], ms);
    return true;
  }
  t.gresaka = 0;
  t.odPecata = 0;
  const pecata = v.pecata + 1;
  const gotovKrug = pecata >= v.treba;
  const saglasni = gotovKrug && v.krug === JEZICI.length - 1;
  const novi = gotovKrug && !saglasni;
  sjednica(p, { ...v, pecata: novi ? 0 : pecata, krug: novi ? v.krug + 1 : v.krug, saglasni }, 'valjan');
  otisak(p);
  if (saglasni) promijeni(p, { karijera: { ...p.st.karijera, saglasnost: true } });
  if (gotovKrug) sjednica(p, p.st.vrh as StanjeSjednice, saglasni ? 'saglasni' : 'krug');
  // Na kraju kruga uvijek neko nađe istu zapetu.
  if (novi) zastani(p, p.st.vrh as StanjeSjednice, 'zapeta', jedan(p), ZAPETA_KRUGA_MS);
  return true;
}

function listic(p: Partija): boolean {
  const v = p.st.vrh;
  if (v?.faza !== 'izbori' || v.protekloMs >= v.ukupnoMs || p.tren.zetoni < 1) return false;
  p.tren.zetoni--;
  const listica = v.listica + 1;
  promijeni(p, { vrh: { ...v, listica } });
  otisak(p);
  javi(p, { tip: 'listic', listica });
  protekni(p, LISTIC_UBRZA_MS);
  return true;
}
function protekni(p: Partija, ms: number) {
  const v = p.st.vrh;
  if (v?.faza !== 'izbori' || v.protekloMs >= v.ukupnoMs) return;
  const protekloMs = Math.min(v.ukupnoMs, v.protekloMs + ms);
  promijeni(p, { vrh: { ...v, protekloMs } });
  if (protekloMs === v.ukupnoMs) javi(p, { tip: 'izbori', sta: 'gotovo' });
}

/* ───────────── Akcije ───────────── */

export function akcijaVrha(p: Partija, a: Extract<Akcija, { tip: 'vrh' | 'napusti' | 'dalje' | 'clan' | 'koalicija' }>): boolean {
  const v = p.st.vrh;
  if (a.tip === 'vrh') {
    const faza = ponudaVrha(p.st);
    if (v || !faza) return false;
    udji(p, faza);
    return true;
  }
  if (!v) return false;
  switch (a.tip) {
    case 'napusti':
      izadji(p);
      return true;
    case 'dalje':
      if (v.faza === 'sjednica' && v.saglasni) udji(p, p.st.mandat === 1 ? 'izbori' : 'kraj');
      else if (v.faza === 'izbori') udji(p, 'koalicija');
      else if (v.faza === 'kraj') {
        promijeni(p, { karijera: { ...p.st.karijera, kraj: true } });
        izadji(p);
      } else return false;
      return true;
    case 'clan': {
      if (v.faza !== 'sjednica' || v.saglasni || v.clanovi[a.clan].kafa < 1) return false;
      const t = (p.tren.sjednica ??= noviTrenSjednice(p));
      // Igla stane na sredinu i odatle nastavi na istu stranu.
      t.ugao[a.clan] = Math.round(t.ugao[a.clan] / Math.PI) * Math.PI;
      t.van[a.clan] = 0;
      const { zastoj } = v;
      const pauza = zastoj?.zbog === 'pauza' && zastoj.clan === a.clan;
      sjednica(p, {
        ...v, clanovi: { ...v.clanovi, [a.clan]: { ...v.clanovi[a.clan], igla: 0.5, uZelenom: true, kafa: 0, smirenMs: KAFA_SMIRI_MS } },
        zastoj: pauza ? { ...zastoj, preostaloMs: Math.min(zastoj.preostaloMs, PAUZA_UZ_KAFU_MS) } : zastoj,
      }, 'kafa', a.clan);
      return true;
    }
    case 'koalicija': {
      if (v.faza !== 'koalicija' || a.lideri[0] === a.lideri[1]) return false;
      const koalicija = v.ponuda.filter((x) => a.lideri.includes(x.lider));
      if (koalicija.length !== 2) return false;
      const { karijera, mandat } = p.st;
      promijeni(p, {
        vrh: null, mandat: mandat + 1,
        karijera: { ...karijera, prosli: [...karijera.prosli, karijera.pecati], pecati: {}, saglasnost: false, koalicija },
      });
      p.tajno.pregovori = 0;
      javi(p, { tip: 'mandat', mandat: mandat + 1, koalicija });
      zapocniMjesto(p, 'vares');
      return true;
    }
  }
}

/* ───────────── Vrijeme ───────────── */

/** Jedan korak dok traje vrh; mjesto ispod za to vrijeme stoji. */
export function korakVrha(p: Partija, ms: number) {
  const v = p.st.vrh;
  if (v?.faza === 'izbori') {
    p.tren.zetoni = Math.min(2, p.tren.zetoni + ms / 100);
    korakDrzanja(p, ms, listic);
    protekni(p, ms);
  } else if (v?.faza === 'sjednica' && !v.saglasni) korakSjednice(p, v, ms);
}

function korakSjednice(p: Partija, v: StanjeSjednice, ms: number) {
  const t = (p.tren.sjednica ??= noviTrenSjednice(p));
  const { mandat } = p.st;
  t.odPecata += ms;
  const clanovi = Object.fromEntries(CLANOVI.map((c, n): [ClanId, StanjeClana] => {
    const x = v.clanovi[c];
    const smirenMs = Math.max(0, x.smirenMs - ms);
    if (!smirenMs) t.ugao[c] += (BRZINE[(n + t.red) % BRZINE.length] * (mandat > 1 ? DRUGI.brzina : 1) * ms) / 1000;
    const igla = 0.5 + OTKLON * Math.sin(t.ugao[c]);
    t.van[c] = igla >= x.od && igla <= x.do ? 0 : t.van[c] + ms;
    return [c, { ...x, igla, smirenMs, uZelenom: t.van[c] <= PRASTA_MS, kafa: Math.min(1, x.kafa + ms / KAFA_MS) }];
  })) as StanjeSjednice['clanovi'];
  const { zastoj } = v;
  const traje = zastoj && zastoj.preostaloMs > ms;
  let s: StanjeSjednice = { ...v, clanovi, zastoj: traje ? { ...zastoj, preostaloMs: zastoj.preostaloMs - ms } : null, doRotacijeMs: v.doRotacijeMs - ms };
  promijeni(p, { vrh: s });
  if (zastoj && !traje) sjednica(p, s, 'nastavak', zastoj.clan);

  if (s.doRotacijeMs <= 0) {
    t.red++;
    const predsjedava = CLANOVI[(CLANOVI.indexOf(s.predsjedava) + 1) % CLANOVI.length];
    s = { ...s, predsjedava, doRotacijeMs: ROTACIJA_MS, clanovi: svima((c) => ({ ...clanovi[c], ...zeleno(mandat, c === predsjedava) })) };
    sjednica(p, s, 'rotacija', predsjedava);
  }
  if (s.zastoj) return;
  t.doPauze -= ms;
  if (t.doPauze > 0) return;
  t.doPauze = izmedju(p.tajno, ...RAZMAK_PAUZA_MS);
  zastani(p, s, 'pauza', jedan(p), PAUZA_MS);
}
