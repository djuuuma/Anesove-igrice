/** Jedna partija: upis, bilješke, poništavanje, greške, savjeti i zapis na uređaju. Bez DOM-a. */
import { SUSJEDI, bit, brojeviIz } from './tabla';

export interface Nivo {
  /** Redni broj, 1–20. */
  broj: number;
  zadato: readonly number[];
  rjesenje: readonly number[];
}

/** Šta je bilo na promijenjenim poljima prije poteza: [polje, broj, bilješke]. */
type Prije = [polje: number, broj: number, biljeske: number][];

export interface Partija {
  polja: readonly number[];
  /** Maska bilješki po polju. */
  biljeske: readonly number[];
  istorija: readonly Prije[];
  greske: number;
  savjeti: number;
  /** Vrijeme igranja u milisekundama. */
  ms: number;
}

export type Zvjezdice = 1 | 2 | 3;

export const novaPartija = (n: Nivo): Partija => ({ polja: n.zadato, biljeske: new Array<number>(81).fill(0), istorija: [], greske: 0, savjeti: 0, ms: 0 });

/** Tačan broj (zadat ili upisan) se više ne mijenja, osim dugmetom „Poništi“. */
export const zakljucano = (n: Nivo, p: Partija, i: number) => p.polja[i] === n.rjesenje[i];
export const jeGreska = (n: Nivo, p: Partija, i: number) => p.polja[i] !== 0 && p.polja[i] !== n.rjesenje[i];
export const rijesena = (n: Nivo, p: Partija) => p.polja.every((d, i) => d === n.rjesenje[i]);
/** Ima li šta da se nastavi (samo otvoren nivo se ne pamti). */
export const zapoceta = (p: Partija) => p.istorija.length > 0 || p.greske > 0 || p.savjeti > 0;

function promijeni(p: Partija, nova: readonly (readonly [polje: number, broj: number, biljeske: number])[]): Partija {
  const polja = [...p.polja], biljeske = [...p.biljeske];
  const prije: Prije = nova.map(([i]) => [i, polja[i], biljeske[i]]);
  for (const [i, d, b] of nova) { polja[i] = d; biljeske[i] = b; }
  return { ...p, polja, biljeske, istorija: [...p.istorija, prije] };
}

/** Upiši broj. Tačan broj obriše tu bilješku u svom redu, koloni i kutiji. Ista partija = nema promjene. */
export function upisi(n: Nivo, p: Partija, i: number, d: number): Partija {
  if (zakljucano(n, p, i) || p.polja[i] === d) return p;
  if (d !== n.rjesenje[i]) return { ...promijeni(p, [[i, d, 0]]), greske: p.greske + 1 };
  const uz = SUSJEDI[i].filter((j) => p.biljeske[j] & bit(d)).map((j) => [j, p.polja[j], p.biljeske[j] & ~bit(d)] as const);
  return promijeni(p, [[i, d, 0], ...uz]);
}

/** Dodaj ili skini bilješku na praznom polju. */
export function zabiljezi(p: Partija, i: number, d: number): Partija {
  return p.polja[i] ? p : promijeni(p, [[i, 0, p.biljeske[i] ^ bit(d)]]);
}

export const mozeObrisati = (n: Nivo, p: Partija, i: number) => !zakljucano(n, p, i) && (p.polja[i] !== 0 || p.biljeske[i] !== 0);
export const obrisi = (n: Nivo, p: Partija, i: number): Partija => (mozeObrisati(n, p, i) ? promijeni(p, [[i, 0, 0]]) : p);

/** Vrati zadnji potez. Greške i savjeti ostaju izbrojani. */
export function ponisti(p: Partija): Partija {
  const prije = p.istorija.at(-1);
  if (!prije) return p;
  const polja = [...p.polja], biljeske = [...p.biljeske];
  for (const [i, d, b] of prije) { polja[i] = d; biljeske[i] = b; }
  return { ...p, polja, biljeske, istorija: p.istorija.slice(0, -1) };
}

/** Brojevi kojih je svih devet tačno upisano. */
export function gotoviBrojevi(n: Nivo, p: Partija): number[] {
  const mjesta = new Array<number>(10).fill(0);
  p.polja.forEach((d, i) => { if (d && d === n.rjesenje[i]) mjesta[d]++; });
  return brojeviIz(511).filter((d) => mjesta[d] === 9);
}

export function zvjezdice(p: Pick<Partija, 'greske' | 'savjeti'>): Zvjezdice {
  if (p.greske === 0 && p.savjeti === 0) return 3;
  return p.greske <= 2 && p.savjeti <= 2 ? 2 : 1;
}

// ---------- zapis na uređaju ----------
export const NAJVISE_MS = 24 * 3600 * 1000;

export interface ZapisPartije {
  /** Zadati brojevi: zapis drugačijeg nivoa se odbacuje. */
  z: string;
  p: string;
  b: number[];
  i: Prije[];
  g: number;
  s: number;
  ms: number;
}

export const uZapis = (n: Nivo, p: Partija): ZapisPartije => ({
  z: n.zadato.join(''), p: p.polja.join(''), b: [...p.biljeske], i: p.istorija.map((x) => [...x]), g: p.greske, s: p.savjeti, ms: Math.round(p.ms),
});

const cijeli = (v: unknown, od: number, doo: number): v is number => Number.isInteger(v) && (v as number) >= od && (v as number) <= doo;

/** null za tuđ, pokvaren, prazan ili već riješen zapis. */
export function izZapisa(n: Nivo, v: unknown): Partija | null {
  if (!v || typeof v !== 'object') return null;
  const { z, p, b, i, g, s, ms } = v as Record<string, unknown>;
  if (z !== n.zadato.join('') || typeof p !== 'string' || !/^[0-9]{81}$/.test(p)) return null;
  if (!Array.isArray(b) || b.length !== 81 || !b.every((m) => cijeli(m, 0, 511))) return null;
  if (!cijeli(g, 0, 1e6) || !cijeli(s, 0, 1e6) || !cijeli(ms, 0, NAJVISE_MS)) return null;
  const dobar = (x: unknown) => Array.isArray(x) && x.length === 3 && cijeli(x[0], 0, 80) && !n.zadato[x[0]] && cijeli(x[1], 0, 9) && cijeli(x[2], 0, 511);
  if (!Array.isArray(i) || !i.every((x) => Array.isArray(x) && x.length > 0 && x.every(dobar))) return null;
  const partija: Partija = { polja: Array.from(p, Number), biljeske: b as number[], istorija: i as Prije[], greske: g, savjeti: s, ms };
  if (n.zadato.some((d, k) => d && partija.polja[k] !== d)) return null;
  return zapoceta(partija) && !rijesena(n, partija) ? partija : null;
}
