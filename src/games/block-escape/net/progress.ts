/**
 * Napredak na nalogu (§7 plana): jedan RPC šalje lokalni napredak i vraća spojeni napredak iz
 * baze. Server uzima veće zvjezdice i veće bodove, pa je ponavljanje bezbjedno.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { withTimeout } from '../../../lib/async';
import { fromRows, toRows, type Progress } from '../logic/progress';

const TIMEOUT_MS = 8000;

export async function syncProgress(sb: SupabaseClient, local: Progress): Promise<Progress> {
  const { data, error } = await withTimeout(sb.rpc('block_escape_sync', { p_results: toRows(local) }), TIMEOUT_MS);
  if (error) throw error;
  return fromRows(data);
}
