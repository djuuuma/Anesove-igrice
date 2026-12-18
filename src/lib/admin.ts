import { withTimeout } from './async';
import { supabase } from './supabase';
import { validatePassword } from './username';

const TIMEOUT_MS = 6000;
/** Edge Function se ponekad prvo „probudi“, pa joj treba više vremena. */
const FUNCTION_TIMEOUT_MS = 15000;

/** Igrač na admin ekranu (RPC admin_igraci, migracija 0043). */
export interface AdminPlayer {
  userId: string;
  username: string;
  /** Skriven s rang-lista (skriveni_nalozi). */
  hidden: boolean;
  admin: boolean;
}

/** Da li je prijavljeni igrač admin. Bez migracije 0043 ili bez veze: greška (ekran se ne pokaže). */
export async function fetchIsAdmin(): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await withTimeout(supabase.rpc('admin_je_li'), TIMEOUT_MS);
  if (error) throw error;
  return data === true;
}

export async function fetchAdminPlayers(): Promise<AdminPlayer[]> {
  if (!supabase) return [];
  const { data, error } = await withTimeout(supabase.rpc('admin_igraci'), TIMEOUT_MS);
  if (error) throw error;
  return ((data ?? []) as { user_id: string; username: string; skriven: boolean; admin: boolean }[]).map((r) => ({
    userId: r.user_id,
    username: r.username,
    hidden: r.skriven === true,
    admin: r.admin === true,
  }));
}

/** Sakrij igrača s rang-lista (true) ili ga vrati (false). */
export async function setPlayerHidden(userId: string, hidden: boolean): Promise<void> {
  if (!supabase) throw new Error('not_configured');
  const { error } = await withTimeout(
    supabase.rpc('admin_sakrij', { p_user_id: userId, p_skriven: hidden }),
    TIMEOUT_MS,
  );
  if (error) throw error;
}

/** Igrači čije ime sadrži upit (bez obzira na velika i mala slova). */
export function filterPlayers(players: readonly AdminPlayer[], query: string): AdminPlayer[] {
  const q = query.trim().toLowerCase();
  return q ? players.filter((p) => p.username.toLowerCase().includes(q)) : [...players];
}

/** Kod greške iz Edge Functiona admin-lozinka (logic.ts) → poruka na bosanskom. */
export function adminPasswordMessage(code: string | null): string {
  switch (code) {
    case 'not_signed_in':
      return 'Prijava je istekla. Odjavi se i prijavi ponovo.';
    case 'not_admin':
      return 'Samo admin može postaviti lozinku drugom igraču.';
    case 'target_admin':
      return 'Lozinka admina se mijenja u „Nalog“ → „Promijeni lozinku“.';
    case 'weak_password':
      return 'Lozinka mora imati od 6 do 72 znaka.';
    case 'unknown_user':
      return 'Taj igrač više ne postoji.';
    case 'not_deployed':
      return 'Funkcija za lozinke još nije postavljena na serveru (README → „Admin ekran“).';
    case 'network':
      return 'Nema veze sa serverom. Provjeri internet.';
    default:
      return 'Lozinka nije promijenjena. Probaj ponovo.';
  }
}

/** Iz greške `supabase.functions.invoke` izvuci kod (tijelo odgovora ili vrsta greške). */
export async function functionErrorCode(error: { name?: string; context?: unknown }): Promise<string | null> {
  if (error.name === 'FunctionsFetchError') return 'network';
  if (error.name !== 'FunctionsHttpError' || !(error.context instanceof Response)) return null;
  const res = error.context;
  try {
    const body = (await res.json()) as { error?: unknown };
    if (typeof body?.error === 'string') return body.error;
  } catch {
    /* tijelo nije JSON */
  }
  // 404 bez našeg koda = funkcija nije postavljena (odgovara sam Supabase).
  return res.status === 404 ? 'not_deployed' : null;
}

/** Postavi novu lozinku igraču (Edge Function admin-lozinka). Vraća poruku o grešci ili null. */
export async function setPlayerPassword(userId: string, password: string): Promise<string | null> {
  const invalid = validatePassword(password);
  if (invalid) return invalid;
  if (!supabase) return 'Prijava nije podešena na ovom uređaju.';
  try {
    const { error } = await withTimeout(
      supabase.functions.invoke('admin-lozinka', { body: { userId, password } }),
      FUNCTION_TIMEOUT_MS,
    );
    if (!error) return null;
    return adminPasswordMessage(await functionErrorCode(error as { name?: string; context?: unknown }));
  } catch {
    return adminPasswordMessage('network');
  }
}
