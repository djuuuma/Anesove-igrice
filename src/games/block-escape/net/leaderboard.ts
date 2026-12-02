/**
 * Rang-lista po nivou na kojem je igrač (migracija 0027): baza vraća redni broj najdaljeg
 * riješenog nivoa, a prikazuje se sljedeći, onaj koji igrač igra.
 */
import { withTimeout } from '../../../lib/async';
import type { LeaderboardRow } from '../../../lib/scores';
import { supabase } from '../../../lib/supabase';
import type { CustomLeaderboard } from '../../types';
import { LEVEL_IDS } from '../levels';

const TIMEOUT_MS = 6000;

/** „Nivo 38“ za igrača koji je najdalje riješio 37. nivo; „Sve završeno“ poslije zadnjeg. */
export function levelLabel(furthest: number, total = LEVEL_IDS.length): string {
  return furthest >= total ? 'Sve završeno' : `Nivo ${Math.max(furthest, 0) + 1}`;
}

export async function loadLevelLeaderboard(limit: number): Promise<LeaderboardRow[]> {
  if (!supabase) return [];
  const { data, error } = await withTimeout(
    supabase.rpc('get_block_escape_leaderboard', { p_limit: limit }),
    TIMEOUT_MS,
  );
  if (error) throw error;
  const rows = (data ?? []) as {
    rank: number | string;
    user_id: string;
    username: string;
    furthest: number | string;
    achieved_at: string;
  }[];
  return rows.map((r) => ({
    rank: Number(r.rank),
    userId: r.user_id,
    username: r.username,
    value: Number(r.furthest),
    achievedAt: r.achieved_at,
  }));
}

export const levelLeaderboard: CustomLeaderboard = {
  note: 'Nivo na kojem je igrač',
  load: loadLevelLeaderboard,
  format: (value) => levelLabel(value),
};
