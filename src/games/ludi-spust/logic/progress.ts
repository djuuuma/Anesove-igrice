import type { LevelScore, Stars } from './score';
import { FIRST_SLED, isSledId, type SledId } from './sleds';

/** Najbolje na jednom nivou (zvjezdice i bodovi se pamte posebno, svaki svoj najbolji). */
export interface LevelBest {
  stars: Stars;
  points: number;
}

/**
 * Napredak igrača na ovom uređaju (plan §7). Čuva se kao JSON, pa polja ne preimenovati;
 * nova polja dodaj tako da `parseProgress` za njih ima zadanu vrijednost.
 */
export interface Progress {
  /** Najbolje po ID-u nivoa (samo završeni nivoi). */
  levels: Record<string, LevelBest>;
  /** Marke za potrošiti na sanjkala (svaki završen nivo doda sve marke te vožnje); ime polja je ostalo od kestenova. */
  kest: number;
  /** Izabrano sanjkalo i kupljena sanjkala (garaža). */
  sled: SledId;
  owned: SledId[];
}

const ID = /^[a-z0-9-]{1,40}$/;
/** Više nego što 50 nivoa može dati, a dovoljno malo da zbir stane u bazu. */
const MAX_POINTS = 100_000;
const MAX_KEST = 10_000_000;

export function emptyProgress(): Progress {
  return { levels: {}, kest: 0, sled: FIRST_SLED, owned: [FIRST_SLED] };
}

const count = (v: unknown, max: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(Math.max(Math.floor(v), 0), max) : 0;

/** Napredak iz sačuvanog JSON-a; pokvareni ili nepoznati dijelovi se preskoče. */
export function parseProgress(raw: unknown): Progress {
  const p = emptyProgress();
  if (!raw || typeof raw !== 'object') return p;
  const o = raw as Record<string, unknown>;
  if (o.levels && typeof o.levels === 'object') {
    for (const [id, v] of Object.entries(o.levels as Record<string, unknown>)) {
      if (!ID.test(id) || !v || typeof v !== 'object') continue;
      const b = v as Record<string, unknown>;
      const stars = count(b.stars, 3);
      const points = count(b.points, MAX_POINTS);
      if (stars >= 1) p.levels[id] = { stars: stars as Stars, points };
    }
  }
  p.kest = count(o.kest, MAX_KEST);
  if (Array.isArray(o.owned)) {
    for (const s of o.owned) if (typeof s === 'string' && isSledId(s) && !p.owned.includes(s)) p.owned.push(s);
  }
  if (typeof o.sled === 'string' && isSledId(o.sled) && p.owned.includes(o.sled)) p.sled = o.sled;
  return p;
}

export interface AddResult {
  progress: Progress;
  /** Bodovi su bolji od dosadašnjih na tom nivou (ili je nivo prvi put završen). */
  newBest: boolean;
  /** Dosadašnje najbolje na nivou (null ako ga prije nije završio). */
  before: LevelBest | null;
}

/** Upiši završen nivo; vraća novi napredak (stari se ne mijenja). */
export function addResult(p: Progress, levelId: string, s: LevelScore): AddResult {
  const before = p.levels[levelId] ?? null;
  const best: LevelBest = before
    ? { stars: Math.max(before.stars, s.stars) as Stars, points: Math.max(before.points, s.total) }
    : { stars: s.stars, points: s.total };
  return {
    progress: { ...p, levels: { ...p.levels, [levelId]: best }, kest: Math.min(p.kest + s.kest + s.bonus, MAX_KEST) },
    newBest: !before || s.total > before.points,
    before,
  };
}

/** Rezultat za rang-listu: zbir najboljih bodova nivoa iz `levelIds` (stari ID-ovi se ne broje). */
export function totalPoints(p: Progress, levelIds: readonly string[]): number {
  return levelIds.reduce((sum, id) => sum + (p.levels[id]?.points ?? 0), 0);
}

/** Zbir zvjezdica nivoa iz `levelIds`. */
export function totalStars(p: Progress, levelIds: readonly string[]): number {
  return levelIds.reduce((sum, id) => sum + (p.levels[id]?.stars ?? 0), 0);
}

/**
 * Vrijednosti za značke (docs/plan-dostignuca.md §6), u granicama koje baza prima: završeni
 * nivoi (≤ 100), zvjezdice (≤ 300) i 1 kad su u garaži sva sanjkala (`sledCount` = koliko ih ima).
 */
export function badgeValues(
  p: Progress,
  levelIds: readonly string[],
  sledCount: number,
): { nivoi: number; zvjezdice: number; garaza: 0 | 1 } {
  return {
    nivoi: Math.min(levelIds.filter((id) => p.levels[id]).length, 100),
    zvjezdice: Math.min(totalStars(p, levelIds), 300),
    garaza: p.owned.length >= sledCount ? 1 : 0,
  };
}

/** Prvi nivo je uvijek otvoren, a svaki sljedeći kad se završi prethodni. */
export function isOpen(p: Progress, levelIds: readonly string[], id: string): boolean {
  const i = levelIds.indexOf(id);
  return i === 0 || (i > 0 && levelIds[i - 1] in p.levels);
}

/** Sljedeći nivo iza `id` ili null ako je `id` posljednji. */
export function nextLevel(levelIds: readonly string[], id: string): string | null {
  const i = levelIds.indexOf(id);
  return i >= 0 && i + 1 < levelIds.length ? levelIds[i + 1] : null;
}
