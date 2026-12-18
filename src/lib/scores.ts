import type { GameResult } from '../games/types';
import { withTimeout } from './async';
import { sanitizeResult } from './scoreUtils';
import { supabase } from './supabase';

const TIMEOUT_MS = 6000;

export interface LeaderboardRow {
  rank: number;
  userId: string;
  username: string;
  /** Najbolji rezultat, broj pobjeda ili vrijednost vlastite rang-liste igre. */
  value: number;
  achievedAt: string;
}

/** Lični rekordi korisnika: { slug: najbolji rezultat }. */
export async function fetchPersonalBests(userId: string): Promise<Record<string, number>> {
  if (!supabase) return {};
  const { data, error } = await withTimeout(
    supabase.from('personal_bests').select('game_id, best_score').eq('user_id', userId),
    TIMEOUT_MS,
  );
  if (error) throw error;
  const out: Record<string, number> = {};
  for (const row of (data ?? []) as { game_id: string; best_score: number }[]) {
    out[row.game_id] = row.best_score;
  }
  return out;
}

export interface GameStats {
  gameId: string;
  bestScore: number;
  gamesPlayed: number;
  lastPlayedAt: string;
}

/** Statistika po igri za postavke (samo igre koje je korisnik igrao). */
export async function fetchMyStats(userId: string): Promise<GameStats[]> {
  if (!supabase) return [];
  const { data, error } = await withTimeout(
    supabase
      .from('personal_bests')
      .select('game_id, best_score, games_played, last_played_at')
      .eq('user_id', userId),
    TIMEOUT_MS,
  );
  if (error) throw error;
  const rows = (data ?? []) as {
    game_id: string;
    best_score: number;
    games_played: number | string;
    last_played_at: string;
  }[];
  return rows.map((r) => ({
    gameId: r.game_id,
    bestScore: r.best_score,
    gamesPlayed: Number(r.games_played),
    lastPlayedAt: r.last_played_at,
  }));
}

export async function fetchPersonalBest(userId: string, gameId: string): Promise<number | null> {
  if (!supabase) return null;
  const { data, error } = await withTimeout(
    supabase
      .from('personal_bests')
      .select('best_score')
      .eq('user_id', userId)
      .eq('game_id', gameId)
      .maybeSingle(),
    TIMEOUT_MS,
  );
  if (error) throw error;
  return (data as { best_score: number } | null)?.best_score ?? null;
}

/** Za koje vrijeme se broji rang-lista: sve vrijeme ili ova sedmica (od ponedjeljka, 0041). */
export type LeaderboardPeriod = 'sve' | 'sedmica';

export async function fetchLeaderboard(
  gameId: string,
  limit = 50,
  period: LeaderboardPeriod = 'sve',
): Promise<LeaderboardRow[]> {
  if (!supabase) return [];
  const fn = period === 'sedmica' ? 'get_weekly_leaderboard' : 'get_leaderboard';
  const { data, error } = await withTimeout(
    supabase.rpc(fn, { p_game_id: gameId, p_limit: limit }),
    TIMEOUT_MS,
  );
  if (error) throw error;
  const rows = (data ?? []) as {
    rank: number | string;
    user_id: string;
    username: string;
    best_score: number;
    achieved_at: string;
  }[];
  return rows.map((r) => ({
    rank: Number(r.rank),
    userId: r.user_id,
    username: r.username,
    value: r.best_score,
    achievedAt: r.achieved_at,
  }));
}

/** Rang-lista po broju pobjeda u Slagalici (dvoboji i grupe; broji ih baza). */
export async function fetchWinsLeaderboard(
  limit = 50,
  period: LeaderboardPeriod = 'sve',
): Promise<LeaderboardRow[]> {
  if (!supabase) return [];
  const fn = period === 'sedmica' ? 'get_weekly_duel_wins_leaderboard' : 'get_duel_wins_leaderboard';
  const { data, error } = await withTimeout(supabase.rpc(fn, { p_limit: limit }), TIMEOUT_MS);
  if (error) throw error;
  const rows = (data ?? []) as {
    rank: number | string;
    user_id: string;
    username: string;
    wins: number | string;
    achieved_at: string;
  }[];
  return rows.map((r) => ({
    rank: Number(r.rank),
    userId: r.user_id,
    username: r.username,
    value: Number(r.wins),
    achievedAt: r.achieved_at,
  }));
}

/** Moj broj pobjeda, po istom pravilu kao rang-lista (migracija 0038); null = gost. */
export async function fetchMyWins(): Promise<number | null> {
  if (!supabase) return null;
  const { data, error } = await withTimeout(supabase.rpc('get_my_duel_wins'), TIMEOUT_MS);
  if (error) throw error;
  return Number(data ?? 0);
}

/** Upiši završenu partiju. user_id i vrijeme postavlja baza. */
export async function saveScore(gameId: string, result: GameResult): Promise<void> {
  if (!supabase) throw new Error('not_configured');
  const clean = sanitizeResult(result);
  if (!clean) throw new Error('invalid_result');
  const { error } = await withTimeout(
    supabase
      .from('scores')
      .insert({ game_id: gameId, score: clean.score, duration_ms: clean.durationMs }),
    TIMEOUT_MS,
  );
  if (error) throw error;
}
