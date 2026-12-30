/**
 * Čuvanje na uređaju (localStorage), posebno za svakog igrača i za gosta: napredak (medalje,
 * otključano) i po jedna nedovršena partija za svaku mapu. Kvalitet grafike i tempo su jedni za cijeli
 * uređaj. Ako zapis ne uspije (privatni prozor, puna memorija), vrijedi dok je igra otvorena.
 */
import { type Napredak, noviNapredak, procitajNapredak } from '../logic/napredak';
import { type Tempo, procitajTempo } from '../logic/tempo';
import { kljucPartije, procitajPartiju, type SacuvanaPartija } from '../savedRun';

export type { SacuvanaPartija };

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

/** Napredak igrača koji sada igra: posljednji pročitan ili upisan (čita ga Priručnik). */
let trenutni: Napredak | null = null;
export const trenutniNapredak = (): Napredak => trenutni ?? noviNapredak();

export function citajNapredak(id: string | null): Napredak {
  try { trenutni = procitajNapredak(JSON.parse(citaj(kNapredak(id)) ?? 'null')); } catch { trenutni = noviNapredak(); }
  return trenutni;
}

export function pisiNapredak(id: string | null, n: Napredak): void {
  trenutni = n;
  pisi(kNapredak(id), JSON.stringify(n));
}

/** Sačuvana partija za mapu ili null (i kad je zapis oštećen); provjera je u `savedRun.ts`. */
export const citajPartiju = (id: string | null, mapa: string): SacuvanaPartija | null =>
  procitajPartiju(citaj(kljucPartije(id, mapa)), mapa);

export const pisiPartiju = (id: string | null, mapa: string, p: SacuvanaPartija | null) =>
  pisi(kljucPartije(id, mapa), p ? JSON.stringify(p) : null);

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

const kSlojevi = 'cuvari-carsije.savjet-slojevi';
/** Je li na ovom uređaju već pokazan savjet o slojevima (kad prvi put iz nekoga izađe slabiji). */
export const vidioSlojeve = (): boolean => citaj(kSlojevi) === '1';
export const upisiSlojeve = () => pisi(kSlojevi, '1');

const kTempo = 'cuvari-carsije.tempo';

/** Brzina i „Sam pusti talase“, kako ih je igrač posljednji put ostavio. */
export function citajTempo(): Tempo {
  try { return procitajTempo(JSON.parse(citaj(kTempo) ?? 'null')); } catch { return procitajTempo(null); }
}

export const pisiTempo = (t: Tempo) => pisi(kTempo, JSON.stringify(t));
