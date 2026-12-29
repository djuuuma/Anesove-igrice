/**
 * Napredak na nalogu (migracija 0052). Jedan RPC šalje napredak s uređaja i vraća spojeni iz baze; baza po nivou
 * uzima više zvjezdica i kraće vrijeme, pa je ponavljanje bezbjedno. Kad se šalje: `logic/uskladjivanje.ts`.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { withTimeout } from '../../../lib/async';
import { izRedova, uRedove, type Napredak } from '../logic/napredak';

const ROK_MS = 8000;

export async function uskladiNapredak(sb: SupabaseClient, igrac: string, lokalni: Napredak): Promise<Napredak> {
  const zahtjev = async () => {
    // u drugom prozoru se mogao prijaviti neko drugi, a baza upisuje onome ko je sada prijavljen
    const { data } = await sb.auth.getSession();
    if (data.session?.user.id !== igrac) throw new Error('prijavljen je drugi igrač');
    return sb.rpc('sudoku_sync', { p_rezultati: uRedove(lokalni) });
  };
  const { data, error } = await withTimeout(zahtjev(), ROK_MS);
  if (error) throw error;
  return izRedova(data);
}
