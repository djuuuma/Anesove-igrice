/** Rang-lista: pobjede uživo (migracija 0057). */
import { withTimeout } from '../../../lib/async';
import type { LeaderboardRow } from '../../../lib/scores';
import { supabase } from '../../../lib/supabase';
import type { CustomLeaderboard } from '../../types';

const CEKAJ_MS = 6000;

async function zovi(fn: string, args?: Record<string, unknown>): Promise<unknown> {
  if (!supabase) return null;
  const { data, error } = await withTimeout(supabase.rpc(fn, args), CEKAJ_MS);
  if (error) throw error;
  return data;
}

export const rangLista: CustomLeaderboard = {
  note: 'Pobjede u igri uživo',
  async load(limit) {
    const redovi = ((await zovi('get_nlj_leaderboard', { p_limit: limit })) ?? []) as { rank: number | string; user_id: string; username: string; pobjede: number | string; achieved_at: string }[];
    return redovi.map((r): LeaderboardRow => ({ rank: Number(r.rank), userId: r.user_id, username: r.username, value: Number(r.pobjede), achievedAt: r.achieved_at }));
  },
  loadMine: async () => Number((await zovi('get_my_nlj_pobjede')) ?? 0) || null,
  format: (n) => `${n} ${n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'pobjede' : 'pobjeda'}`,
};
