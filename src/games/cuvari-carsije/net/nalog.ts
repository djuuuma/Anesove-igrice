/**
 * Napredak na nalogu (migracije 0040 i 0056, plan §9). Jedan RPC šalje napredak s uređaja i vraća
 * spojeni napredak iz baze; baza medalje i pečate samo dodaje, a talas pamti najveći, pa je ponavljanje
 * bezbjedno. Rang-lista je u `rangLista.ts`.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { withTimeout } from '../../../lib/async';
import { type Napredak, izRedova, uRedove } from '../logic/napredak';

const SYNC_MS = 8000;

export async function uskladiNapredak(sb: SupabaseClient, n: Napredak): Promise<Napredak> {
  const { data, error } = await withTimeout(sb.rpc('cuvari_carsije_sync', { p_maps: uRedove(n) }), SYNC_MS);
  if (error) throw error;
  return izRedova(data);
}
