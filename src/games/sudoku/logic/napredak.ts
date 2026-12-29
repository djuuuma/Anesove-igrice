/**
 * Napredak: najviše zvjezdica i najkraće vrijeme po nivou. Spaja se uvijek uzimanjem boljeg, pa se
 * isti podaci mogu spojiti više puta i dva uređaja ne brišu jedan drugom napredak.
 */
import { countWord } from '../../../lib/rijeci';
import { NAJVISE_MS, type Zvjezdice } from './partija';

export const BROJ_NIVOA = 20;
/** Uvijek je otvoreno ovoliko prvih neriješenih nivoa. */
export const OTVORENIH = 3;
const VERZIJA = 1;

export interface Najbolje {
  zvjezdice: Zvjezdice;
  ms: number;
}
/** Po rednom broju nivoa (1–20); nivo kojeg nema nije riješen. */
export type Napredak = Readonly<Partial<Record<number, Najbolje>>>;

/** Zvjezdice 1–3 i cijele milisekunde do 24 h; sve drugo je null. Iste granice ima i baza. */
function ispravno(v: unknown): Najbolje | null {
  const { zvjezdice, ms } = (v ?? {}) as Record<string, unknown>;
  if (zvjezdice !== 1 && zvjezdice !== 2 && zvjezdice !== 3) return null;
  return Number.isInteger(ms) && (ms as number) > 0 && (ms as number) <= NAJVISE_MS ? { zvjezdice, ms: ms as number } : null;
}

export function procitajNapredak(tekst: string | null): Napredak {
  const napredak: Partial<Record<number, Najbolje>> = {};
  try {
    const zapis = JSON.parse(tekst ?? 'null') as { v?: unknown; nivoi?: Record<string, unknown> } | null;
    if (zapis?.v !== VERZIJA) return napredak;
    for (let n = 1; n <= BROJ_NIVOA; n++) {
      const r = ispravno(zapis.nivoi?.[n]);
      if (r) napredak[n] = r;
    }
  } catch {
    /* pokvaren zapis = prazan napredak */
  }
  return napredak;
}

export const napisiNapredak = (n: Napredak) => JSON.stringify({ v: VERZIJA, nivoi: n });

export function bolje(a: Najbolje | undefined, b: Najbolje): Najbolje {
  return a ? { zvjezdice: Math.max(a.zvjezdice, b.zvjezdice) as Zvjezdice, ms: Math.min(a.ms, b.ms) } : b;
}

export const upisiRezultat = (n: Napredak, nivo: number, r: Najbolje): Napredak => ({ ...n, [nivo]: bolje(n[nivo], r) });

const nivoi = Array.from({ length: BROJ_NIVOA }, (_, k) => k + 1);
const nerijeseni = (n: Napredak) => nivoi.filter((k) => !n[k]);

/** Prvi neriješen nivo; null kad je riješeno svih 20. */
export const prviNerijesen = (n: Napredak): number | null => nerijeseni(n)[0] ?? null;
/** Riješen nivo ili jedan od prva tri neriješena. */
export const otvoren = (n: Napredak, nivo: number) => !!n[nivo] || nerijeseni(n).slice(0, OTVORENIH).includes(nivo);
export const ukupnoZvjezdica = (n: Napredak, od = 1, doo = BROJ_NIVOA) =>
  nivoi.filter((k) => k >= od && k <= doo).reduce((zbir, k) => zbir + (n[k]?.zvjezdice ?? 0), 0);
/** „1 zvjezdica“, „22 zvjezdice“, „45 zvjezdica“. */
export const zvjezdicaTekst = (broj: number) => `${broj} ${countWord(broj, ['zvjezdica', 'zvjezdice', 'zvjezdica'])}`;

// ---------- nalog (`sudoku_sync`, migracija 0052) ----------
export interface RedNapretka extends Najbolje {
  nivo: number;
}

/** Bolje od oba po nivou, npr. s uređaja i s naloga. */
export const spoji = (a: Napredak, b: Napredak): Napredak =>
  nivoi.reduce<Napredak>((n, k) => (b[k] ? upisiRezultat(n, k, b[k]) : n), a);

/** Samo ispravni redovi: baza prima sve ili ništa, pa bi jedan loš zaustavio cijeli napredak. */
export const uRedove = (n: Napredak): RedNapretka[] =>
  nivoi.flatMap((nivo) => {
    const r = ispravno(n[nivo]);
    return r ? [{ nivo, ...r }] : [];
  });

/** Odgovor baze; loši redovi se preskaču. */
export function izRedova(redovi: unknown): Napredak {
  let n: Napredak = {};
  for (const red of Array.isArray(redovi) ? (redovi as (Partial<RedNapretka> | null)[]) : []) {
    const r = ispravno(red), nivo = nivoi.find((k) => k === red?.nivo);
    if (r && nivo) n = upisiRezultat(n, nivo, r);
  }
  return n;
}
