/**
 * Poziv linkom: dijeljenje koda sobe šalje i link `/sestoboj?kod=ABCD`, a igra pri pokretanju
 * pročita `kod` i uđe u sobu kao „Uđi“ (prvo dvoboj, pa grupa).
 */
import { normalizeCode } from './duel';

/** Adresa igre; mora odgovarati `slug` u index.ts (ne mijenja se s imenom igre). */
export const GAME_PATH = '/sestoboj';
/** Parametar u adresi koji nosi kod sobe. */
export const INVITE_PARAM = 'kod';

/** Link za poziv u sobu, npr. https://…/sestoboj?kod=ABCD. */
export function inviteUrl(origin: string, code: string): string {
  return `${origin}${GAME_PATH}?${INVITE_PARAM}=${encodeURIComponent(code)}`;
}

/**
 * Kod iz adrese (`location.search`), velikim slovima i bez razmaka; null ako ga nema.
 * Neispravan kod se vraća takav kakav je, da igrač dobije istu poruku kao kod „Uđi“.
 */
export function inviteCode(search: string): string | null {
  const raw = new URLSearchParams(search).get(INVITE_PARAM);
  if (raw === null || !raw.trim()) return null;
  return normalizeCode(raw);
}

/** Adresa bez parametra `kod` (putanja, ostali parametri i # ostaju), za history.replaceState. */
export function withoutInvite(href: string): string {
  const u = new URL(href);
  u.searchParams.delete(INVITE_PARAM);
  return u.pathname + u.search + u.hash;
}
