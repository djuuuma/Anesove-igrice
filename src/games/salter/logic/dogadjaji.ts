import { DOGADJAJI, type DogadjajId, type Stanje, type StanjeDogadjaja } from '../ugovor';
import { tempo } from './ekonomija';
import { cijeli, dodajKm, izmedju, izvuci, javi, pojacaj, promijeni, type Partija } from './partija';
import { ucinci } from './stele';

/**
 * Događaji (plan §7). Ponuda stoji 15 s i propuštena nema kaznu. Svaki događaj završi tačno jednim
 * signalom: `propusten`, `uspjeh` (nagrada u KM ili pojačanje koje tek počinje) ili `kraj`. Pojačanje
 * može trajati duže od događaja: kafa se pije 8 s, a radi se bolje još 40.
 */
export const PONUDA_MS = 15_000;
const RAZMAK_MS = [60_000, 90_000] as const;
/** Poslije dugog događaja sljedeći ipak malo pričeka. */
const PREDAH_MS = 10_000;
/** Koliko zadnjih se ne ponavlja. */
const BEZ_PONAVLJANJA = 3;

interface Tok {
  /** Pojavljuje li se u ovom trenutku; bez toga uvijek. */
  moze?(st: Stanje): boolean;
  /** Koliko traje kad ga igrač prihvati. */
  ms(st: Stanje): number;
  /** Dodatna polja, izvučena već za ponudu. */
  polja?(p: Partija): Partial<StanjeDogadjaja>;
  pocetak?(p: Partija, ms: number): void;
  /** Dodir dok traje; false ako tada nema šta da se dodirne. */
  dodir?(p: Partija, d: StanjeDogadjaja, izbor?: number): boolean;
  istek?(p: Partija): void;
}

/** Štela „Strpljive stranke“: pojačanja traju duže, a nagrade u KM su veće. */
const nagrade = (st: Stanje) => ucinci(st.karijera.koraci).nagrade;

/** Nagrada raste s mjestom: toliko sekundi prihoda i 20 golih pečata (da i na početku nešto znači). */
const nagradaKm = (st: Stanje, sekundi: number) => (sekundi * tempo(st).redovno + 20 * tempo(st).goliPecat) * nagrade(st);

const KAFA_PAUZA_MS = 8_000;
const KAFA_MS = 40_000;
const SANSA_DOGOVORA = 0.1;
const DOGOVOR_MS = 20_000;

/** Skupljanje dodira do cilja (inspekcija, kolona). */
const sakupi = (sekundi: number) => (p: Partija, d: StanjeDogadjaja) => {
  const dodira = (d.dodira ?? 0) + 1;
  promijeni(p, { dogadjaj: { ...d, dodira } });
  if (dodira >= (d.trebaDodira ?? 1)) uspjeh(p, sekundi);
  return true;
};

const TOK: Readonly<Record<DogadjajId, Tok>> = {
  kafa: {
    ms: () => KAFA_PAUZA_MS,
    pocetak: (p, ms) => pojacaj(p, 'kafa', 'salteri', 0, ms),
    istek(p) {
      pojacaj(p, 'kafa', 'sve', ucinci(p.st.karijera.koraci).kafa, KAFA_MS * nagrade(p.st));
      zavrsi(p, 'uspjeh');
    },
  },
  'pao-sistem': {
    // Štela ovdje jača pečat, a ne produžava: duže bi i šalteri duže stajali.
    ms: () => 20_000,
    pocetak(p, ms) {
      pojacaj(p, 'pao-sistem', 'salteri', 0, ms);
      pojacaj(p, 'pao-sistem', 'pecat', 6 * nagrade(p.st), ms);
    },
  },
  'nestalo-papira': {
    ms: (st) => 40_000 * nagrade(st),
    pocetak: (p, ms) => pojacaj(p, 'nestalo-papira', 'cijena', 0.7, ms),
  },
  inspekcija: {
    ms: () => 10_000,
    polja: () => ({ dodira: 0, trebaDodira: 30 }),
    dodir: sakupi(45),
  },
  'fali-papir': {
    ms: () => PONUDA_MS,
    polja: (p) => ({ izbora: 3, tacan: cijeli(p.tajno, 3) }),
    dodir(p, d, izbor) {
      if (izbor === undefined || izbor < 0 || izbor >= (d.izbora ?? 0)) return false;
      if (izbor === d.tacan) uspjeh(p, 45);
      else zavrsi(p, 'kraj');
      return true;
    },
  },
  rodjendan: {
    ms: (st) => 30_000 * nagrade(st),
    pocetak: (p, ms) => pojacaj(p, 'rodjendan', 'cijena', 0.75, ms),
  },
  strucnjak: {
    ms: (st) => 20_000 * nagrade(st),
    pocetak: (p, ms) => pojacaj(p, 'strucnjak', 'pecat', 2, ms),
  },
  // Sastanak i vrpca traže čelnika u uredu, pa se u Varešu jave tek ako igrač otvori Kabinet.
  'sastanak-lidera': {
    moze: (st) => st.salteri.kabinet.zaposleni > 0,
    ms: () => 30_000,
    pocetak: (p) => promijeni(p, { karijera: { ...p.st.karijera, lideri: true } }),
    istek(p) {
      // „Nastavak u utorak“ je pravilo, a dogovor izuzetak.
      if (izvuci(p.tajno) >= SANSA_DOGOVORA) return zavrsi(p, 'kraj', nagradaKm(p.st, 15));
      pojacaj(p, 'sastanak-lidera', 'sve', 10, DOGOVOR_MS * nagrade(p.st));
      zavrsi(p, 'uspjeh');
    },
  },
  kolona: {
    moze: (st) => st.salteri.prijemna.zaposleni > 0,
    ms: () => 10_000,
    polja: () => ({ dodira: 0, trebaDodira: 8 }),
    dodir: sakupi(40),
  },
  vrpca: {
    moze: (st) => st.salteri.kabinet.zaposleni > 0,
    ms: () => 10_000,
    dodir(p) {
      uspjeh(p, 30);
      return true;
    },
  },
};

function zavrsi(p: Partija, faza: 'uspjeh' | 'kraj' | 'propusten', nagrada?: number) {
  const id = p.st.dogadjaj!.id;
  promijeni(p, { dogadjaj: null });
  if (nagrada !== undefined) dodajKm(p, nagrada);
  p.tajno.doDogadjaja = Math.max(p.tajno.doDogadjaja, PREDAH_MS);
  javi(p, { tip: 'dogadjaj', id, faza, ...(nagrada !== undefined && { nagradaKm: nagrada }) });
}
const uspjeh = (p: Partija, sekundi: number) => zavrsi(p, 'uspjeh', nagradaKm(p.st, sekundi));

/** Vrijeme do sljedeće ponude. */
export const doDogadjaja = (t: { sjeme: number }, cesce: number) => izmedju(t, ...RAZMAK_MS) / cesce;

function ponudi(p: Partija) {
  const { tajno, st } = p;
  const mogu = DOGADJAJI.filter((id) => !tajno.nedavni.includes(id) && (TOK[id].moze?.(st) ?? true));
  // Prvi događaj je uvijek kafa: najlakše se shvati.
  const id = tajno.brojDogadjaja === 0 ? 'kafa' : mogu[cijeli(tajno, mogu.length)];
  tajno.brojDogadjaja++;
  tajno.nedavni = [...tajno.nedavni, id].slice(-BEZ_PONAVLJANJA);
  tajno.doDogadjaja = doDogadjaja(tajno, ucinci(st.karijera.koraci).cesce);
  promijeni(p, {
    dogadjaj: {
      id, faza: 'ponuda', preostaloMs: PONUDA_MS, ukupnoMs: PONUDA_MS, broj: tajno.brojDogadjaja, sjeme: cijeli(tajno, 1e6), ...TOK[id].polja?.(p),
    },
  });
  javi(p, { tip: 'dogadjaj', id, faza: 'ponuda' });
}

/** Dodir na događaj: prihvata ponudu, a dok traje broji se ili bira. Izbor smije stići i odmah uz ponudu. */
export function dodirniDogadjaj(p: Partija, izbor?: number): boolean {
  const d = p.st.dogadjaj;
  if (!d) return false;
  const tok = TOK[d.id];
  if (d.faza === 'traje') return tok.dodir?.(p, d, izbor) ?? false;
  const ms = tok.ms(p.st);
  promijeni(p, { dogadjaj: { ...d, faza: 'traje', preostaloMs: ms, ukupnoMs: ms } });
  p.tajno.zamjenska = false;
  javi(p, { tip: 'dogadjaj', id: d.id, faza: 'pocetak' });
  tok.pocetak?.(p, ms);
  if (izbor !== undefined) tok.dodir?.(p, p.st.dogadjaj!, izbor);
  return true;
}

/** Za inspekciju se računa i svaki pečat: bitno je da izgleda kao da se radi. */
export function dodirNaPecat(p: Partija) {
  const d = p.st.dogadjaj;
  if (d?.id === 'inspekcija' && d.faza === 'traje') TOK.inspekcija.dodir!(p, d);
}

export function korakDogadjaja(p: Partija, ms: number) {
  const { tajno } = p;
  if (p.st.pojacanja.length) {
    promijeni(p, { pojacanja: p.st.pojacanja.map((x) => ({ ...x, preostaloMs: x.preostaloMs - ms })).filter((x) => x.preostaloMs > 0) });
  }
  // Dok traje Sabinina uputa, ništa drugo ne traži pažnju.
  if (p.st.uputa < 5) return;
  tajno.doDogadjaja -= ms;
  const d = p.st.dogadjaj;
  if (!d) {
    if (tajno.doDogadjaja <= 0) ponudi(p);
    return;
  }
  promijeni(p, { dogadjaj: { ...d, preostaloMs: Math.max(0, d.preostaloMs - ms) } });
  if (d.preostaloMs > ms) return;
  if (d.faza === 'traje') {
    const { istek } = TOK[d.id];
    if (istek) istek(p);
    else zavrsi(p, 'kraj');
    return;
  }
  zavrsi(p, 'propusten');
  // „Pita za komisiju“: umjesto propuštene ponude odmah stiže još jedna, ali ne beskonačno.
  tajno.zamjenska = !tajno.zamjenska && ucinci(p.st.karijera.koraci).drugaPonuda;
  if (tajno.zamjenska) tajno.doDogadjaja = 1_000;
}
