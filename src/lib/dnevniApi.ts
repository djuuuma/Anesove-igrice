/**
 * Dnevni izazov: poziv baze (0050) i zadnji poznati izazov na telefonu, da se kartica odmah
 * pokaže i kad nema interneta. Čista logika je u dnevni.ts.
 */
import { withTimeout } from './async';
import { parseIzazov, type Izazov } from './dnevni';
import { supabase } from './supabase';

const TIMEOUT_MS = 8000;

/** Izazov za dan (bez dana = danas); null = za taj dan nema cilja (ili je gost). */
export async function fetchIzazov(dan: string | null = null): Promise<Izazov | null> {
  if (!supabase) return null;
  const { data, error } = await withTimeout(supabase.rpc('dnevni_izazov', { p_dan: dan }), TIMEOUT_MS);
  if (error) throw error;
  return parseIzazov(data);
}

const kljuc = (uid: string) => `igrice.dnevni.${uid}`;

/** Izazov sačuvan na telefonu, samo ako je za `dan`. */
export function zapamcenIzazov(uid: string, dan: string): Izazov | null {
  try {
    const i = parseIzazov(JSON.parse(localStorage.getItem(kljuc(uid)) ?? 'null'));
    return i?.dan === dan ? i : null;
  } catch {
    return null;
  }
}

export function zapamtiIzazov(uid: string, izazov: Izazov): void {
  try {
    localStorage.setItem(kljuc(uid), JSON.stringify(izazov));
  } catch {
    /* privatni prozor */
  }
}
