/**
 * Čuvanje na uređaju (localStorage), posebno za svakog igrača i za gosta: napredak (medalje,
 * otključano) i po jedna nedovršena partija za svaku mapu. Kvalitet grafike je jedan za cijeli
 * uređaj. Ako zapis ne uspije (privatni prozor, puna memorija), vrijedi dok je igra otvorena.
 */
import type { Snimak } from '../logic/igra';
import { type Napredak, procitajNapredak } from '../logic/napredak';
import { TEZINE, VRSTE_TORNJEVA } from '../logic/types';

const nesacuvano = new Map<string, string | null>();

function citaj(k: string): string | null {
  const n = nesacuvano.get(k);
  if (n !== undefined) return n;
  try { return localStorage.getItem(k); } catch { return null; }
}

function pisi(k: string, v: string | null): void {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
    nesacuvano.delete(k);
  } catch {
    nesacuvano.set(k, v);
  }
}

const igrac = (id: string | null) => id ?? 'gost';
const kNapredak = (id: string | null) => `cuvari-carsije.napredak.${igrac(id)}`;
const kPartija = (id: string | null, mapa: string) => `cuvari-carsije.partija.${mapa}.${igrac(id)}`;

export function citajNapredak(id: string | null): Napredak {
  try { return procitajNapredak(JSON.parse(citaj(kNapredak(id)) ?? 'null')); } catch { return procitajNapredak(null); }
}

export const pisiNapredak = (id: string | null, n: Napredak) => pisi(kNapredak(id), JSON.stringify(n));

/** Nedovršena partija: snimak s početka posljednjeg talasa. */
export interface SacuvanaPartija {
  snimak: Snimak;
  /** „Probaj od talasa“ je već iskorišten u ovoj partiji. */
  povratak: boolean;
  /** Partija je izgubljena u tom talasu; nastavak je jedini povratak (plan §3). */
  poraz: boolean;
}

/** Sačuvana partija za mapu ili null (i kad je zapis oštećen). */
export function citajPartiju(id: string | null, mapa: string): SacuvanaPartija | null {
  try {
    const p = JSON.parse(citaj(kPartija(id, mapa)) ?? 'null') as SacuvanaPartija | null;
    const s = p?.snimak;
    if (!s || s.verzija !== 1 || s.mapa !== mapa || !TEZINE.includes(s.tezina) || !Number.isInteger(s.talas) || s.talas < 0) return null;
    if (!Array.isArray(s.tornjevi) || !s.tornjevi.every((t) => VRSTE_TORNJEVA.includes(t.vrsta))) return null;
    return { snimak: s, povratak: !!p.povratak, poraz: !!p.poraz };
  } catch {
    return null;
  }
}

export const pisiPartiju = (id: string | null, mapa: string, p: SacuvanaPartija | null) =>
  pisi(kPartija(id, mapa), p ? JSON.stringify(p) : null);

/**
 * Kvalitet grafike na ovom uređaju. `null` = igrač još nije birao: igra počne s visokom i sama
 * pređe na nisku ako je sporo (to se onda zapamti).
 */
export type Grafika = 'visoka' | 'niska';
const kGrafika = 'cuvari-carsije.grafika';

export function citajGrafiku(): Grafika | null {
  const v = citaj(kGrafika);
  return v === 'visoka' || v === 'niska' ? v : null;
}

export const pisiGrafiku = (g: Grafika) => pisi(kGrafika, g);
