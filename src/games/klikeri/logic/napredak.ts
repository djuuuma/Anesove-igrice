/**
 * Napredak: najbolji rezultat svakog izazova i broj pobjeda protiv komšije. Spaja se uvijek uzimanjem boljeg, pa se
 * isti podaci mogu spojiti više puta i dva uređaja ne brišu jedan drugom napredak.
 */
import { countWord } from '../../../lib/rijeci';
import type { Zvjezdice } from './izazov';

export const BROJ_NIVOA = 40;
export const PO_DVORISTU = 10;
/** Uvijek je otvoreno ovoliko prvih neriješenih nivoa. */
export const OTVORENIH = 3;
const NAJVISE_UDARACA = 20;
const VERZIJA = 1;

export interface Najbolje {
  zvjezdice: Zvjezdice;
  udarci: number;
}
export interface Napredak {
  /** Po rednom broju nivoa (1–40); nivo kojeg nema nije riješen. */
  readonly nivoi: Readonly<Partial<Record<number, Najbolje>>>;
  readonly pobjede: number;
}
export const PRAZAN: Napredak = { nivoi: {}, pobjede: 0 };

const cijeli = (n: unknown, od: number, doo: number): n is number => Number.isInteger(n) && (n as number) >= od && (n as number) <= doo;

/** Iste granice ima i baza (0054). */
function ispravno(v: unknown): Najbolje | null {
  const { zvjezdice, udarci } = (v ?? {}) as Record<string, unknown>;
  return cijeli(zvjezdice, 1, 3) && cijeli(udarci, 1, NAJVISE_UDARACA) ? { zvjezdice: zvjezdice as Zvjezdice, udarci } : null;
}
const ispravnePobjede = (n: unknown) => (cijeli(n, 0, 1e6) ? n : 0);

const brojevi = Array.from({ length: BROJ_NIVOA }, (_, k) => k + 1);

export function procitajNapredak(tekst: string | null): Napredak {
  const nivoi: Partial<Record<number, Najbolje>> = {};
  try {
    const zapis = JSON.parse(tekst ?? 'null') as { v?: unknown; nivoi?: Record<string, unknown>; pobjede?: unknown } | null;
    if (zapis?.v !== VERZIJA) return PRAZAN;
    for (const n of brojevi) {
      const r = ispravno(zapis.nivoi?.[n]);
      if (r) nivoi[n] = r;
    }
    return { nivoi, pobjede: ispravnePobjede(zapis.pobjede) };
  } catch {
    return PRAZAN; // pokvaren zapis
  }
}
export const napisiNapredak = (n: Napredak) => JSON.stringify({ v: VERZIJA, ...n });

const bolje = (a: Najbolje | undefined, b: Najbolje): Najbolje =>
  a ? { zvjezdice: Math.max(a.zvjezdice, b.zvjezdice) as Zvjezdice, udarci: Math.min(a.udarci, b.udarci) } : b;

export const upisiNivo = (n: Napredak, nivo: number, r: Najbolje): Napredak => ({ ...n, nivoi: { ...n.nivoi, [nivo]: bolje(n.nivoi[nivo], r) } });
export const upisiPobjedu = (n: Napredak): Napredak => ({ ...n, pobjede: n.pobjede + 1 });

export const spoji = (a: Napredak, b: Napredak): Napredak =>
  brojevi.reduce<Napredak>((n, k) => (b.nivoi[k] ? upisiNivo(n, k, b.nivoi[k]) : n), { nivoi: a.nivoi, pobjede: Math.max(a.pobjede, b.pobjede) });

const nerijeseni = (n: Napredak) => brojevi.filter((k) => !n.nivoi[k]);
export const prviNerijesen = (n: Napredak): number | null => nerijeseni(n)[0] ?? null;
export const otvoren = (n: Napredak, nivo: number) => !!n.nivoi[nivo] || nerijeseni(n).slice(0, OTVORENIH).includes(nivo);
export const ukupnoZvjezdica = (n: Napredak) => brojevi.reduce((zbir, k) => zbir + (n.nivoi[k]?.zvjezdice ?? 0), 0);
export const NAJVISE_ZVJEZDICA = BROJ_NIVOA * 3;

export const pobjedaTekst = (n: number) => `${n} ${countWord(n, ['pobjeda', 'pobjede', 'pobjeda'])}`;
export const zvjezdicaTekst = (n: number) => `${n} ${countWord(n, ['zvjezdica', 'zvjezdice', 'zvjezdica'])}`;
export const udaracTekst = (n: number) => `${n} ${countWord(n, ['udarac', 'udarca', 'udaraca'])}`;

// ---------- nalog (`klikeri_sync`, migracija 0054) ----------
/** Samo ispravni redovi: baza prima sve ili ništa, pa bi jedan loš zaustavio cijeli napredak. */
export const uRedove = (n: Napredak) =>
  brojevi.flatMap((nivo) => {
    const r = ispravno(n.nivoi[nivo]);
    return r ? [{ nivo, ...r }] : [];
  });

/** Odgovor baze `{ nivoi: [{ nivo, zvjezdice, udarci }], pobjede }`; loši redovi se preskaču. */
export function izOdgovora(odgovor: unknown): Napredak {
  const o = (odgovor ?? {}) as { nivoi?: unknown; pobjede?: unknown };
  let n: Napredak = { nivoi: {}, pobjede: ispravnePobjede(o.pobjede) };
  for (const red of Array.isArray(o.nivoi) ? (o.nivoi as ({ nivo?: unknown } | null)[]) : []) {
    const r = ispravno(red), nivo = red?.nivo;
    if (r && cijeli(nivo, 1, BROJ_NIVOA)) n = upisiNivo(n, nivo, r);
  }
  return n;
}
