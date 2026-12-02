/**
 * Napredak igrača: najbolje zvjezdice i bodovi po nivou. Spaja se uvijek uzimanjem većeg, pa se
 * isti podaci mogu bezbjedno slati više puta, a dva uređaja ne brišu jedan drugom napredak.
 */
import { BASE_POINTS, MAX_POINTS, type Stars } from './score';

export const PROGRESS_VERSION = 1;
/** Najviše nivoa koje baza čuva po igraču (provjera i u migraciji). */
export const MAX_SAVED_LEVELS = 500;
/** Uvijek je otvoreno ovoliko prvih neriješenih nivoa. */
export const OPEN_AHEAD = 3;

export interface LevelBest {
  stars: Stars;
  points: number;
}

export interface Progress {
  levels: Record<string, LevelBest>;
}

export const emptyProgress = (): Progress => ({ levels: {} });
export const LEVEL_ID = /^k[1-9][0-9]?-[0-9]{2}$/;

/** Jedan zapis je ispravan ili se odbacuje (ostali ostaju). */
export function cleanBest(v: unknown): LevelBest | null {
  if (!v || typeof v !== 'object') return null;
  const { stars, points } = v as Record<string, unknown>;
  if (stars !== 1 && stars !== 2 && stars !== 3) return null;
  if (!Number.isInteger(points) || (points as number) < BASE_POINTS || (points as number) > MAX_POINTS) return null;
  return { stars, points: points as number };
}

/**
 * Pročitaj sačuvan napredak. Nepoznat nivo se čuva (možda je iz novije verzije), ali se ne
 * računa dok ga igra ne poznaje.
 */
export function parseProgress(text: string | null): Progress {
  const out = emptyProgress();
  if (!text) return out;
  try {
    const raw = JSON.parse(text) as { v?: unknown; levels?: unknown };
    if (raw?.v !== PROGRESS_VERSION || !raw.levels || typeof raw.levels !== 'object') return out;
    for (const [id, v] of Object.entries(raw.levels as Record<string, unknown>)) {
      const best = cleanBest(v);
      if (LEVEL_ID.test(id) && best) out.levels[id] = best;
    }
  } catch {
    /* pokvaren zapis = prazan napredak */
  }
  return out;
}

export const serializeProgress = (p: Progress) => JSON.stringify({ v: PROGRESS_VERSION, levels: p.levels });

/** Bolje od oba: veće zvjezdice i veći bodovi, posebno (mogu biti iz različitih pokušaja). */
export function mergeBest(a: LevelBest | undefined, b: LevelBest | undefined): LevelBest | undefined {
  if (!a) return b;
  if (!b) return a;
  return { stars: Math.max(a.stars, b.stars) as Stars, points: Math.max(a.points, b.points) };
}

export function mergeProgress(a: Progress, b: Progress): Progress {
  const levels = { ...a.levels };
  for (const [id, v] of Object.entries(b.levels)) levels[id] = mergeBest(levels[id], v)!;
  return { levels };
}

/** Upiši rezultat; vraća novi napredak i da li je nivo popravljen. */
export function record(p: Progress, id: string, result: LevelBest): { progress: Progress; improved: boolean } {
  const before = p.levels[id], after = mergeBest(before, result)!;
  const improved = !before || after.stars > before.stars || after.points > before.points;
  return { progress: improved ? { levels: { ...p.levels, [id]: after } } : p, improved };
}

/** Zbir najboljih bodova poznatih nivoa; to je rezultat na rang-listi. */
export function totalPoints(p: Progress, ids: readonly string[]): number {
  return ids.reduce((sum, id) => sum + (p.levels[id]?.points ?? 0), 0);
}

export function totalStars(p: Progress, ids: readonly string[]): number {
  return ids.reduce((sum, id) => sum + (p.levels[id]?.stars ?? 0), 0);
}

/** Otvoreni neriješeni nivoi: prvih OPEN_AHEAD po redu (indeksi u `ids`). */
export function openUnsolved(p: Progress, ids: readonly string[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < ids.length && out.length < OPEN_AHEAD; i++) if (!p.levels[ids[i]]) out.push(i);
  return out;
}

/** Može li se nivo igrati: riješen je ili je među otvorenima. */
export function isPlayable(p: Progress, ids: readonly string[], index: number): boolean {
  return !!p.levels[ids[index]] || openUnsolved(p, ids).includes(index);
}

/** Prvi neriješen nivo (gdje stoji balon); `ids.length` kad je sve riješeno. */
export function firstUnsolved(p: Progress, ids: readonly string[]): number {
  const i = ids.findIndex((id) => !p.levels[id]);
  return i < 0 ? ids.length : i;
}

/** Koliko još nivoa treba riješiti da se nivo `index` otvori (0 = već je otvoren ili riješen). */
export function toOpen(p: Progress, ids: readonly string[], index: number): number {
  if (isPlayable(p, ids, index)) return 0;
  let unsolvedBefore = 0;
  for (let i = 0; i < index; i++) if (!p.levels[ids[i]]) unsolvedBefore++;
  return unsolvedBefore - (OPEN_AHEAD - 1);
}

/** Lista za slanje na server (samo ispravni zapisi). */
export function toRows(p: Progress): { level_id: string; stars: number; points: number }[] {
  return Object.entries(p.levels).map(([level_id, b]) => ({ level_id, stars: b.stars, points: b.points })).slice(0, MAX_SAVED_LEVELS);
}

/** Odgovor servera (redovi napretka) kao napredak; neispravni redovi se preskaču. */
export function fromRows(rows: unknown): Progress {
  const out = emptyProgress();
  if (!Array.isArray(rows)) return out;
  for (const r of rows as Record<string, unknown>[]) {
    const best = cleanBest(r);
    if (typeof r?.level_id === 'string' && LEVEL_ID.test(r.level_id) && best) out.levels[r.level_id] = mergeBest(out.levels[r.level_id], best)!;
  }
  return out;
}
