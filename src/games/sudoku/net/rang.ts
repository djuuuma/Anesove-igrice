/**
 * Rang-lista (migracija 0052): baza reda po zvjezdicama, pa po broju riješenih nivoa, pa po kraćem zbiru vremena.
 * Prikazuje se samo broj zvjezdica.
 */
import { withTimeout } from '../../../lib/async';
import type { LeaderboardRow } from '../../../lib/scores';
import { supabase } from '../../../lib/supabase';
import type { CustomLeaderboard } from '../../types';
import { zvjezdicaTekst } from '../logic/napredak';

const ROK_MS = 6000;

async function ucitajRangListu(limit: number): Promise<LeaderboardRow[]> {
  if (!supabase) return [];
  const { data, error } = await withTimeout(supabase.rpc('get_sudoku_leaderboard', { p_limit: limit }), ROK_MS);
  if (error) throw error;
  const redovi = (data ?? []) as {
    rank: number | string;
    user_id: string;
    username: string;
    zvjezdice: number | string;
    achieved_at: string;
  }[];
  return redovi.map((r) => ({
    rank: Number(r.rank),
    userId: r.user_id,
    username: r.username,
    value: Number(r.zvjezdice),
    achievedAt: r.achieved_at,
  }));
}

/** Moje zvjezdice za karticu igre; null = još nijedna. */
async function ucitajMoje(): Promise<number | null> {
  if (!supabase) return null;
  const { data, error } = await withTimeout(supabase.rpc('get_my_sudoku'), ROK_MS);
  if (error) throw error;
  const n = Number(data ?? 0);
  return n > 0 ? n : null;
}

export const rangLista: CustomLeaderboard = {
  note: 'Broj zvjezdica, pa kraće ukupno vrijeme',
  load: ucitajRangListu,
  loadMine: ucitajMoje,
  format: zvjezdicaTekst,
};
