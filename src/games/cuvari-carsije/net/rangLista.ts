/**
 * Rang-lista (migracije 0040 i 0056, plan §9): broj trofeja (medalje i pečati), pa najveći preživljen talas. Launcher je
 * učitava odmah, pa ovdje nema mapa ni three.js.
 */
import { withTimeout } from '../../../lib/async';
import type { LeaderboardRow } from '../../../lib/scores';
import { supabase } from '../../../lib/supabase';
import type { CustomLeaderboard } from '../../types';
import { MAX_TALAS, opisBodova } from '../logic/bodovi';

const RANG_MS = 6000;

async function ucitajRangListu(limit: number): Promise<LeaderboardRow[]> {
  if (!supabase) return [];
  const { data, error } = await withTimeout(
    supabase.rpc('get_cuvari_carsije_leaderboard', { p_limit: limit }),
    RANG_MS,
  );
  if (error) throw error;
  const redovi = (data ?? []) as {
    rank: number | string;
    user_id: string;
    username: string;
    medalje: number | string;
    talas: number | string;
    achieved_at: string;
  }[];
  return redovi.map((r) => ({
    rank: Number(r.rank),
    userId: r.user_id,
    username: r.username,
    value: Number(r.medalje) * 1000 + Math.min(MAX_TALAS, Number(r.talas)),
    achievedAt: r.achieved_at,
  }));
}

/** Moji bodovi (trofeji × 1000 + najveći talas) za karticu igre; null = još ništa. */
async function ucitajMoje(): Promise<number | null> {
  if (!supabase) return null;
  const { data, error } = await withTimeout(supabase.rpc('get_my_cuvari_carsije_bodovi'), RANG_MS);
  if (error) throw error;
  const b = Number(data ?? 0);
  return b > 0 ? b : null;
}

export const rangLista: CustomLeaderboard = {
  note: 'Broj trofeja (medalje i pečati), pa najveći preživljen talas',
  load: ucitajRangListu,
  loadMine: ucitajMoje,
  format: opisBodova,
};
