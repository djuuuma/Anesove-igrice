/**
 * Merak na nalogu (migracija 0055). Jedan RPC šalje merak po pjesmi s uređaja i vraća bolji od dva; vez ostaje na
 * uređaju. Kad se šalje: `logic/uskladjivanje.ts`.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { withTimeout } from '../../../lib/async';
import { izOdgovora, uRedove, type Napredak } from '../logic/napredak';

const ROK_MS = 8000;

export async function uskladiNapredak(sb: SupabaseClient, igrac: string, lokalni: Napredak): Promise<Napredak> {
  const zahtjev = async () => {
    // u drugom prozoru se mogao prijaviti neko drugi, a baza upisuje onome ko je sada prijavljen
    const { data } = await sb.auth.getSession();
    if (data.session?.user.id !== igrac) throw new Error('prijavljen je drugi igrač');
    return sb.rpc('sevdah_sync', { p_pjesme: uRedove(lokalni) });
  };
  const { data, error } = await withTimeout(zahtjev(), ROK_MS);
  if (error) throw error;
  return izOdgovora(data);
}
