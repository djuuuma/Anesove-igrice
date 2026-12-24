/**
 * Šta početni ekran zna o igraču od prošlog puta (na telefonu, po igraču), da se nivo, rekordi i
 * avatar pokažu odmah i bez interneta. Svježe stanje stiže iz baze. Odjava briše zapis.
 */
import type { AvatarPodaci } from './dostignucaApi';

export interface ZapisPocetne {
  /** Avatar i XP (`bodovi`); null = još nepoznato. */
  ja: AvatarPodaci | null;
  /** Rekordi po ID-u rezultata; null = još nepoznato. */
  rekordi: Record<string, number> | null;
  /** Igre s vlastitom rang-listom: { slug: tekst, npr. „Nivo 26“, ili null = još nije igrao }. */
  rang: Record<string, string | null>;
  /** Zadnji igrani mod: { slug: ID moda }. */
  modovi: Record<string, string>;
}

export const PRAZAN_ZAPIS: ZapisPocetne = { ja: null, rekordi: null, rang: {}, modovi: {} };

const kljuc = (uid: string) => `igrice.pocetna.${uid}`;

const objekat = (v: unknown): Record<string, unknown> | null =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;

function samo<T>(v: unknown, je: (x: unknown) => x is T): Record<string, T> {
  return Object.fromEntries(Object.entries(objekat(v) ?? {}).filter((e): e is [string, T] => je(e[1])));
}

const tekst = (x: unknown): x is string => typeof x === 'string';
const tekstIliNull = (x: unknown): x is string | null => x === null || tekst(x);
const konacan = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

/** Zapis s telefona; sve neispravno se preskoči. */
export function parseZapis(raw: string | null, uid: string): ZapisPocetne {
  let d: Record<string, unknown> | null = null;
  try {
    d = objekat(JSON.parse(raw ?? 'null'));
  } catch {
    /* pokvaren zapis */
  }
  if (!d) return PRAZAN_ZAPIS;
  const ja = objekat(d.ja);
  return {
    ja:
      ja && konacan(ja.bodovi)
        ? {
            userId: uid,
            avatar: tekst(ja.avatar) ? ja.avatar : null,
            boja: tekst(ja.boja) ? ja.boja : null,
            okvir: konacan(ja.okvir) ? ja.okvir : 0,
            bodovi: ja.bodovi,
            najnovija: tekst(ja.najnovija) ? ja.najnovija : null,
          }
        : null,
    rekordi: objekat(d.rekordi) ? samo(d.rekordi, konacan) : null,
    rang: samo(d.rang, tekstIliNull),
    modovi: samo(d.modovi, tekst),
  };
}

export function zapamcenaPocetna(uid: string): ZapisPocetne {
  try {
    return parseZapis(localStorage.getItem(kljuc(uid)), uid);
  } catch {
    return PRAZAN_ZAPIS;
  }
}

/** Zapis s novim dijelom (`rang` i `modovi` se spajaju s postojećim). */
export function spojiZapis(prije: ZapisPocetne, dio: Partial<ZapisPocetne>): ZapisPocetne {
  return {
    ...prije,
    ...dio,
    rang: { ...prije.rang, ...dio.rang },
    modovi: { ...prije.modovi, ...dio.modovi },
  };
}

export function zapamtiPocetnu(uid: string, dio: Partial<ZapisPocetne>): void {
  try {
    localStorage.setItem(kljuc(uid), JSON.stringify(spojiZapis(zapamcenaPocetna(uid), dio)));
  } catch {
    /* privatni prozor */
  }
}

/** Odjava: na zajedničkom telefonu ne ostaje ništa s početne tog igrača. */
export function zaboraviPocetnu(uid: string): void {
  try {
    localStorage.removeItem(kljuc(uid));
  } catch {
    /* privatni prozor */
  }
}
