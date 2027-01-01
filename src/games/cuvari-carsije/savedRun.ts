/**
 * „Nastavi“ na kartici igre (`GameModule.hasSavedRun`): ima li igrač (null = gost) sačuvanu
 * partiju na bilo kojoj mapi. Ovaj fajl se učitava s launcherom, pa ne uvozi mape ni three.js.
 * Ključ i provjera zapisa su isti kao u igri (`view/cuvanje.ts` ih koristi).
 */
import type { Snimak } from './logic/igra';
import { TEZINE, VRSTE_TORNJEVA } from './logic/types';

/** Nedovršena partija: snimak s početka posljednjeg talasa. */
export interface SacuvanaPartija {
  snimak: Snimak;
  /** „Probaj od talasa“ je već iskorišten u ovoj partiji. */
  povratak: boolean;
  /** Partija je izgubljena u tom talasu; nastavak je jedini povratak (plan §3). */
  poraz: boolean;
}

/**
 * Partija započeta prije slojevitih protivnika nastavlja se po novim pravilima, koja su teža: zato dobije nov
 * povratak, i kad je stari već iskorišten. `stara` = igraču treba reći šta se promijenilo.
 */
export function uSlojeve(p: SacuvanaPartija): SacuvanaPartija & { stara: boolean } {
  if (p.snimak.slojevi) return { ...p, stara: false };
  return { snimak: { ...p.snimak, slojevi: true }, povratak: false, poraz: false, stara: true };
}

const PREFIKS = 'cuvari-carsije.partija.';
export const kljucPartije = (id: string | null, mapa: string) => `${PREFIKS}${mapa}.${id ?? 'gost'}`;

/** Sačuvana partija za mapu ili null (i kad je zapis oštećen). */
export function procitajPartiju(tekst: string | null, mapa: string): SacuvanaPartija | null {
  try {
    const p = JSON.parse(tekst ?? 'null') as SacuvanaPartija | null;
    const s = p?.snimak;
    if (!s || s.verzija !== 1 || s.mapa !== mapa || !TEZINE.includes(s.tezina) || !Number.isInteger(s.talas) || s.talas < 0) return null;
    if (!Array.isArray(s.tornjevi) || !s.tornjevi.every((t) => VRSTE_TORNJEVA.includes(t.vrsta))) return null;
    return { snimak: s, povratak: !!p.povratak, poraz: !!p.poraz };
  } catch {
    return null;
  }
}

/** Ima li među ključevima ispravna partija ovog igrača, na bilo kojoj mapi (testovi daju svoje). */
export function imaPartiju(kljucevi: readonly string[], citaj: (k: string) => string | null, id: string | null): boolean {
  const kraj = `.${id ?? 'gost'}`;
  return kljucevi.some((k) => {
    if (!k.startsWith(PREFIKS) || !k.endsWith(kraj)) return false;
    const mapa = k.slice(PREFIKS.length, k.length - kraj.length);
    return /^[a-z0-9-]+$/.test(mapa) && procitajPartiju(citaj(k), mapa) !== null;
  });
}

/** Sinhrono i brzo; nikad ne baca grešku (privatni prozor, blokiran localStorage…). */
export function hasSavedRun(playerId: string | null): boolean {
  try {
    const kljucevi: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k) kljucevi.push(k);
    }
    return imaPartiju(kljucevi, (k) => localStorage.getItem(k), playerId);
  } catch {
    return false;
  }
}
