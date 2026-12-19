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

/** Koliko mojih partija u igri ima bar `minScore` bodova (npr. pobjede u Soliteru: ≥ 1000). */
export async function fetchMyScoreCount(userId: string, gameId: string, minScore: number): Promise<number> {
  if (!supabase) return 0;
  const { count, error } = await withTimeout(
    supabase
      .from('scores')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('game_id', gameId)
      .gte('score', minScore),
    TIMEOUT_MS,
  );
  if (error) throw error;
  return count ?? 0;
}

export interface DuelRecord {
  wins: number;
  losses: number;
  draws: number;
}

/** Moje pobjede, porazi i neriješeno u Slagalici (dvoboji i grupe; pravila u migraciji 0042). */
export async function fetchMyDuelRecord(): Promise<DuelRecord | null> {
  if (!supabase) return null;
  const { data, error } = await withTimeout(supabase.rpc('get_my_duel_record'), TIMEOUT_MS);
  if (error) throw error;
  const row = ((data ?? []) as { wins: number | string; losses: number | string; draws: number | string }[])[0];
  return row ? { wins: Number(row.wins), losses: Number(row.losses), draws: Number(row.draws) } : null;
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

/**
 * Upiši završenu partiju. user_id i vrijeme postavlja baza. Greška nosi i HTTP `status`
 * (0 = nema mreže), da se zna da li rezultat vrijedi poslati kasnije (`pendingScores.ts`).
 */
export async function saveScore(gameId: string, result: GameResult): Promise<void> {
  if (!supabase) throw new Error('not_configured');
  const clean = sanitizeResult(result);
  if (!clean) throw new Error('invalid_result');
  const { error, status } = await withTimeout(
    supabase
      .from('scores')
      .insert({ game_id: gameId, score: clean.score, duration_ms: clean.durationMs }),
    TIMEOUT_MS,
  );
  if (error) throw Object.assign(new Error(error.message), { code: error.code, details: error.details, status });
}

/**
 * Da li je ovaj rezultat već upisan (ista igra, bodovi i trajanje, od sat prije partije — sat
 * telefona može kasniti). Za rezultat na čekanju čiji je zahtjev možda ipak stigao do baze.
 */
export async function scoreAlreadySaved(item: {
  gameId: string;
  score: number;
  durationMs: number;
  at: number;
}): Promise<boolean> {
  if (!supabase) return false;
  const { data, error, status } = await withTimeout(
    supabase
      .from('scores')
      .select('id')
      .eq('game_id', item.gameId)
      .eq('score', item.score)
      .eq('duration_ms', item.durationMs)
      .gte('created_at', new Date(item.at - 3_600_000).toISOString())
      .limit(1),
    TIMEOUT_MS,
  );
  if (error) throw Object.assign(new Error(error.message), { code: error.code, status });
  return (data ?? []).length > 0;
}

// ---------------------------------------------------------------------------
// Dnevni izazov (0049): jedan rezultat po igri i danu, posebna lista
// ---------------------------------------------------------------------------

/** Red dnevne liste: kao obična lista (value = bodovi) i trajanje pokušaja. */
export interface DailyRow extends LeaderboardRow {
  durationMs: number;
}

/**
 * Upiši dnevni rezultat. true = upisan, false = za taj dan već postoji (npr. s drugog uređaja).
 * Greška nosi HTTP `status` kao kod `saveScore` (0 = nema mreže), da se zna da li čekati.
 */
export async function saveDailyResult(igra: string, dan: string, result: GameResult): Promise<boolean> {
  if (!supabase) throw new Error('not_configured');
  const clean = sanitizeResult(result);
  if (!clean) throw new Error('invalid_result');
  const { data, error, status } = await withTimeout(
    supabase.rpc('upisi_dnevni_rezultat', {
      p_igra: igra,
      p_dan: dan,
      p_score: clean.score,
      p_duration_ms: clean.durationMs,
    }),
    TIMEOUT_MS,
  );
  if (error) throw Object.assign(new Error(error.message), { code: error.code, details: error.details, status });
  return data === true;
}

/** Dnevna lista jedne igre za dan (bez skrivenih naloga): bodovi, pa kraće vrijeme. */
export async function fetchDailyLeaderboard(igra: string, dan: string, limit = 50): Promise<DailyRow[]> {
  if (!supabase) return [];
  const { data, error } = await withTimeout(
    supabase.rpc('get_dnevna_rang_lista', { p_igra: igra, p_dan: dan, p_limit: limit }),
    TIMEOUT_MS,
  );
  if (error) throw error;
  const rows = (data ?? []) as {
    rank: number | string;
    user_id: string;
    username: string;
    score: number;
    duration_ms: number;
    achieved_at: string;
  }[];
  return rows.map((r) => ({
    rank: Number(r.rank),
    userId: r.user_id,
    username: r.username,
    value: r.score,
    durationMs: r.duration_ms,
    achievedAt: r.achieved_at,
  }));
}

/** Moji dnevni rezultati za zadate dane (RLS: samo svoji redovi): { igra: { dan: bodovi } }. */
export async function fetchMyDaily(dani: readonly string[]): Promise<Record<string, Record<string, number>>> {
  if (!supabase || dani.length === 0) return {};
  const { data, error } = await withTimeout(
    supabase.from('dnevni_rezultati').select('igra, dan, score').in('dan', [...dani]),
    TIMEOUT_MS,
  );
  if (error) throw error;
  const out: Record<string, Record<string, number>> = {};
  for (const r of (data ?? []) as { igra: string; dan: string; score: number }[]) {
    (out[r.igra] ??= {})[r.dan] = r.score;
  }
  return out;
}
