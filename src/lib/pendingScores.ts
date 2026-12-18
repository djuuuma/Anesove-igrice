import type { GameResult } from '../games/types';
import { sanitizeResult } from './scoreUtils';

/**
 * Rezultati koji nisu poslani (nema interneta, isteklo vrijeme, previše partija u minuti) čekaju
 * na telefonu, u localStorage-u po igraču, i šalju se kasnije (vidi `pendingSync.ts`).
 *
 * Kompromis: ako zahtjev istekne (6 s), baza je rezultat možda ipak upisala. Zato se prije
 * ponovnog slanja provjeri da li već postoji isti rezultat (ista igra, bodovi i trajanje u ms)
 * od vremena partije (`alreadySaved`). Ako se provjera i originalni zahtjev mimoiđu, rezultat
 * može biti upisan dvaput: rekord i rang-lista se ne mijenjaju (broji se najbolji), samo broj
 * partija u statistici bude veći za jedan. Izgubljen rezultat bi bio gori.
 * Vrijeme partije (`created_at`) upisuje baza pri slanju, pa zakašnjeli rezultat dobija vrijeme
 * slanja (npr. ulazi u sedmicu u kojoj je poslan).
 */
export interface PendingScore {
  /** Jedinstveni ID stavke u redu. */
  id: string;
  /** games.id (slug ili mod). */
  gameId: string;
  score: number;
  durationMs: number;
  /** Kad je partija završena (sat telefona, ms od 1970). */
  at: number;
  /** Zahtjev je možda stigao do baze (npr. istekao), pa se prije slanja provjeri da li već postoji. */
  maybeSaved: boolean;
}

/** Najviše rezultata na čekanju po igraču; kad se pređe, briše se najstariji. */
export const PENDING_MAX = 50;
/** Najviše slanja u jednom krugu (baza prima 10 rezultata u minuti po igraču). */
export const SEND_BATCH = 8;

export function pendingKey(userId: string): string {
  return `igrice.neposlano.${userId}`;
}

/** Dio Storage-a koji red koristi (localStorage, ili zamjena u testovima). */
export type PendingStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultStorage(): PendingStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // npr. privatni režim koji zabranjuje pristup
  }
}

const GAME_ID = /^[a-z0-9-]{1,40}$/;

function isPending(v: unknown): v is PendingScore {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  if (typeof o.id !== 'string' || typeof o.gameId !== 'string' || !GAME_ID.test(o.gameId)) return false;
  if (typeof o.at !== 'number' || !Number.isFinite(o.at) || typeof o.maybeSaved !== 'boolean') return false;
  if (typeof o.score !== 'number' || typeof o.durationMs !== 'number') return false;
  const clean = sanitizeResult({ score: o.score, durationMs: o.durationMs });
  return clean !== null && clean.score === o.score && clean.durationMs === o.durationMs;
}

/** Pročitaj red iz teksta; neispravne stavke se preskaču. */
export function parsePending(raw: string | null): PendingScore[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    return Array.isArray(data) ? data.filter(isPending) : [];
  } catch {
    return [];
  }
}

/** Napravi stavku za red; null ako rezultat nije ispravan (takav se nikad ne šalje). */
export function makePending(
  gameId: string,
  result: GameResult,
  maybeSaved: boolean,
  at: number = Date.now(),
): PendingScore | null {
  const clean = sanitizeResult(result);
  if (!clean || !GAME_ID.test(gameId)) return null;
  const id = `${at.toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return { id, gameId, score: clean.score, durationMs: clean.durationMs, at, maybeSaved };
}

/** Dodaj na kraj; ako ih je previše, otpadaju najstariji. */
export function addPending(queue: readonly PendingScore[], item: PendingScore, max = PENDING_MAX): PendingScore[] {
  const next = [...queue.filter((q) => q.id !== item.id), item];
  return next.slice(Math.max(0, next.length - max));
}

export function removePending(queue: readonly PendingScore[], id: string): PendingScore[] {
  return queue.filter((q) => q.id !== id);
}

export function loadPending(userId: string, storage = defaultStorage()): PendingScore[] {
  try {
    return parsePending(storage?.getItem(pendingKey(userId)) ?? null);
  } catch {
    return [];
  }
}

/** Upiši red; false ako telefon ne da pisati (pun ili zabranjen localStorage). */
export function savePending(userId: string, queue: readonly PendingScore[], storage = defaultStorage()): boolean {
  if (!storage) return false;
  try {
    if (queue.length === 0) storage.removeItem(pendingKey(userId));
    else storage.setItem(pendingKey(userId), JSON.stringify(queue));
    return true;
  } catch {
    return false;
  }
}

/** Sačuvaj rezultat na telefonu za kasnije slanje. false = nije sačuvan (pokaži grešku). */
export function queueScore(
  userId: string,
  gameId: string,
  result: GameResult,
  maybeSaved: boolean,
  storage = defaultStorage(),
  at: number = Date.now(),
): boolean {
  const item = makePending(gameId, result, maybeSaved, at);
  if (!item) return false;
  return savePending(userId, addPending(loadPending(userId, storage), item), storage);
}

type ErrorLike = { message?: unknown; code?: unknown; status?: unknown } | null | undefined;

function errorText(err: ErrorLike): string {
  const m = err?.message;
  return typeof m === 'string' ? m : '';
}

/** Baza je odbila jer je bilo previše rezultata u minuti (trigger u 0001_init.sql). */
export function isRateLimited(err: ErrorLike): boolean {
  return errorText(err).includes('rate_limited');
}

/**
 * Greška zbog koje rezultat vrijedi poslati kasnije: nema mreže, isteklo vrijeme, server
 * trenutno ne radi, problem s prijavom ili previše partija u minuti. Greške u samom rezultatu
 * (provjere u bazi, nepoznata igra) se ne ponavljaju.
 */
export function isRetryable(err: ErrorLike): boolean {
  if (isRateLimited(err)) return true;
  const status = typeof err?.status === 'number' ? err.status : null;
  if (status !== null && (status === 0 || status === 408 || status === 429 || status >= 500)) return true;
  const text = `${errorText(err)} ${typeof err?.code === 'string' ? err.code : ''}`;
  // Prijava (istekla, odjava u toku, prava) se popravi sama — rezultat se ne smije izgubiti.
  return /timeout|fetch|network|load failed|jwt|bad gateway|service unavailable|upstream|PGRST30[13]|42501|permission denied|row-level security/i.test(
    text,
  );
}

/** Stavka se prije ponovnog slanja provjerava, osim kad ju je baza sigurno odbila (rate_limited). */
export function mightBeSaved(err: ErrorLike): boolean {
  return !isRateLimited(err);
}

export interface SendDeps {
  /** Pošalji rezultat; baci grešku kao `saveScore`. */
  send(item: PendingScore): Promise<void>;
  /** Da li je ovaj rezultat već upisan (za `maybeSaved`). */
  alreadySaved(item: PendingScore): Promise<boolean>;
  storage?: PendingStorage | null;
  /** Najviše slanja u ovom krugu. */
  batch?: number;
}

export interface SendReport {
  sent: number;
  /** Već upisani (pronađeni provjerom) ili neispravni, pa izbačeni iz reda. */
  dropped: number;
  /** Koliko ih je ostalo na čekanju. */
  left: number;
  /** Zašto je krug stao prije kraja: mreža, ograničenje baze ili pun krug (`batch`). */
  stoppedBy: 'network' | 'rate_limited' | 'batch' | null;
}

/**
 * Pošalji rezultate na čekanju redom. Red se čita iznova prije svake stavke, pa se vide i
 * rezultati dodani u međuvremenu. Stavka se briše tek kad je poslana (ili sigurno ne treba).
 */
export async function sendPendingScores(userId: string, deps: SendDeps): Promise<SendReport> {
  const storage = deps.storage === undefined ? defaultStorage() : deps.storage;
  const batch = deps.batch ?? SEND_BATCH;
  const report: SendReport = { sent: 0, dropped: 0, left: 0, stoppedBy: null };
  const drop = (id: string) => savePending(userId, removePending(loadPending(userId, storage), id), storage);

  for (let attempts = 0; ; attempts++) {
    const queue = loadPending(userId, storage);
    report.left = queue.length;
    if (queue.length === 0) return report;
    if (attempts >= batch) {
      report.stoppedBy = 'batch';
      return report;
    }
    const item = queue[0];
    if (item.maybeSaved) {
      let found = false;
      try {
        found = await deps.alreadySaved(item);
      } catch (err) {
        if (isRetryable(err as ErrorLike)) {
          report.stoppedBy = 'network';
          return report;
        }
        // Provjera ne radi iz drugog razloga: radije pošalji nego izgubi rezultat.
      }
      if (found) {
        report.dropped++;
        if (!drop(item.id)) return report;
        continue;
      }
    }
    try {
      await deps.send(item);
      report.sent++;
    } catch (err) {
      if (isRetryable(err as ErrorLike)) {
        report.stoppedBy = isRateLimited(err as ErrorLike) ? 'rate_limited' : 'network';
        return report;
      }
      console.warn('Rezultat na čekanju nije prihvaćen, brišem ga:', item, err);
      report.dropped++;
    }
    // Ako se red ne može upisati, stani da se ista stavka ne šalje ukrug.
    if (!drop(item.id)) {
      report.left = loadPending(userId, storage).length;
      return report;
    }
  }
}
