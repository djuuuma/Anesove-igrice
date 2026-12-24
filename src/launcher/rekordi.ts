import { fetchPersonalBests } from '../lib/scores';

type Rekordi = Record<string, number>;

/** Toliko dugo se povučeni rekordi smiju iskoristiti. */
const VAZI_MS = 10_000;

let povuceni: { uid: string; kad: number; p: Promise<Rekordi> } | null = null;

/** Klik na pločicu: rekordi se učitavaju već dok se scena širi, pa ulaz ne produžava čekanje. */
export function povuciRekorde(uid: string): void {
  const p = fetchPersonalBests(uid);
  p.catch(() => {}); // grešku vidi Play
  povuceni = { uid, kad: Date.now(), p };
}

/** Rekordi prije pokretanja igre: već povučeni (jednom), inače novi poziv. */
export function rekordiZaIgru(uid: string): Promise<Rekordi> {
  const r = povuceni;
  povuceni = null;
  return r && r.uid === uid && Date.now() - r.kad < VAZI_MS ? r.p : fetchPersonalBests(uid);
}
