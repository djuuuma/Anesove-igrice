/**
 * Parovi (`parovi`) u grupnoj igri: svi imaju isti komplet (isti lijevi pojmovi redom, isto
 * promiješana desna kolona), a svako spaja na svojoj tabli.
 *
 * Pravila (ista su u bazi, 0034_sestoboj_grupa_parovi.sql — drži ih usklađenim!):
 * - lijevi pojmovi idu redom odozgo; za svaki igrač ima JEDAN pokušaj (tačno → +2, promašaj →
 *   pojam ostaje nespojen); desni pojam koji je već spojio ne može ponovo izabrati,
 * - 60 s za sve; pojmovi do kojih ne stigne ostaju nespojeni; najviše 16 bodova,
 * - za vrijeme runde je javno samo `done` (prošao pojmova) i `hits` (pogodio) po mjestu; svoje
 *   poteze igrač dobija iz RPC-a (`moje` = {picks}), a sve table i ključ stižu u rezultatu.
 */
import { PAIR_COUNT, PAIR_POINTS } from './parovi';

/** Vrijeme za cijelu tablu (SQL: _grupa_parovi_seconds()). */
export const GRUPA_PAROVI_PLAY_MS = 60_000;

/** Jedan potez: lijevi pojam `l`, izabrani desni `r`, `ok` = tačno. */
export interface GrupaParoviPick {
  l: number;
  r: number;
  ok: boolean;
}

/** Javno stanje runde: pojmovi i napredak po mjestu. */
export interface GrupaParoviData {
  type: 'parovi';
  pitanje: string;
  left: string[];
  right: string[];
  /** Koliko je lijevih pojmova igrač prošao (0..8). */
  done: number[];
  /** Koliko ih je spojio tačno. */
  hits: number[];
}

export interface GrupaParoviBoard {
  picks: GrupaParoviPick[];
  points: number;
}

/** Rezultat runde: ključ (key[l] = tačan desni za lijevi l) i table svih igrača (po mjestu). */
export interface GrupaParoviResult {
  type: 'parovi';
  key: number[];
  igraci: GrupaParoviBoard[];
}

/** Bodovi table (_grupa_parovi_resolve): 2 po tačnom paru. */
export function scoreParoviGrupa(picks: readonly GrupaParoviPick[]): number {
  return picks.filter((p) => p.ok).length * PAIR_POINTS;
}

/** Je li igrač prošao sve pojmove. */
export function paroviDone(done: number): boolean {
  return done >= PAIR_COUNT;
}

/** Desni pojmovi koje sam već spojio (ne mogu se ponovo izabrati). */
export function linkedRights(picks: readonly GrupaParoviPick[]): Set<number> {
  return new Set(picks.filter((p) => p.ok).map((p) => p.r));
}

/**
 * Referentni potez (server radi isto u grupa_parovi_pick): za sljedeći lijevi pojam biram desni
 * `r`. Vraća novu listu poteza ili null za nedozvoljen potez (tabla gotova, indeks van opsega,
 * desni pojam već spojen).
 */
export function applyGrupaPick(picks: readonly GrupaParoviPick[], key: readonly number[], r: number): GrupaParoviPick[] | null {
  if (paroviDone(picks.length) || !Number.isInteger(r) || r < 0 || r >= PAIR_COUNT) return null;
  if (linkedRights(picks).has(r)) return null;
  const l = picks.length;
  return [...picks, { l, r, ok: key[l] === r }];
}

/** Tekst napretka za karticu na semaforu dok runda traje (gotova tabla dobija i pečat ✓). */
export function paroviProgressText(done: number, hits: number): string {
  if (done <= 0) return 'spaja…';
  return `${Math.min(done, PAIR_COUNT)}/${PAIR_COUNT} · +${hits * PAIR_POINTS}`;
}

/**
 * Redoslijed tabli u rezultatu: izašli na kraju, pa po bodovima, pa ko je prošao više pojmova,
 * pa po mjestu. Isti bodovi = isto mjesto.
 */
export function rankParoviBoards(boards: readonly GrupaParoviBoard[], left: readonly boolean[] = []): { i: number; place: number }[] {
  const order = boards
    .map((b, i) => ({ b, i, gone: left[i] === true }))
    .sort(
      (x, y) =>
        Number(x.gone) - Number(y.gone) || y.b.points - x.b.points || y.b.picks.length - x.b.picks.length || x.i - y.i,
    );
  return order.map(({ i, b, gone }) => ({
    i,
    place: 1 + order.filter((o) => Number(o.gone) < Number(gone) || (o.gone === gone && o.b.points > b.points)).length,
  }));
}

// ---------------------------------------------------------------------------
// Parsiranje (stage_data, stage_result, `moje` iz RPC-a)
// ---------------------------------------------------------------------------

type Raw = Record<string, unknown>;
const isObj = (x: unknown): x is Raw => typeof x === 'object' && x !== null && !Array.isArray(x);
const isIdx = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) < PAIR_COUNT;
const strings = (x: unknown) => (Array.isArray(x) && x.length === PAIR_COUNT ? x.map((s) => String(s ?? '')) : null);

/** Lista poteza (najviše 8, redom po lijevim pojmovima); null ako nije ispravna. */
export function parseParoviPicks(x: unknown): GrupaParoviPick[] | null {
  if (!Array.isArray(x) || x.length > PAIR_COUNT) return null;
  const out: GrupaParoviPick[] = [];
  for (const [k, p] of x.entries()) {
    if (!isObj(p) || p.l !== k || !isIdx(p.r)) return null;
    out.push({ l: k, r: p.r, ok: p.ok === true });
  }
  return out;
}

export function parseGrupaParoviData(x: unknown): GrupaParoviData | null {
  if (!isObj(x) || x.type !== 'parovi' || !Array.isArray(x.done)) return null;
  const left = strings(x.left);
  const right = strings(x.right);
  if (!left || !right) return null;
  const clamp = (v: unknown) => (Number.isInteger(v) ? Math.max(0, Math.min(PAIR_COUNT, v as number)) : 0);
  const done = x.done.map(clamp);
  const hits = done.map((d, i) => Math.min(d, clamp(Array.isArray(x.hits) ? x.hits[i] : 0)));
  return { type: 'parovi', pitanje: String(x.pitanje ?? ''), left, right, done, hits };
}

export function parseGrupaParoviResult(x: unknown): GrupaParoviResult | null {
  if (!isObj(x) || x.type !== 'parovi' || !Array.isArray(x.key) || x.key.length !== PAIR_COUNT || !x.key.every(isIdx)) return null;
  if (!Array.isArray(x.igraci)) return null;
  return {
    type: 'parovi',
    key: x.key as number[],
    igraci: x.igraci.map((r) => {
      const o = isObj(r) ? r : {};
      return { picks: parseParoviPicks(o.picks) ?? [], points: typeof o.points === 'number' ? o.points : 0 };
    }),
  };
}

/** `moje` iz grupa_parovi_pick / grupa_moje: {picks: [...]} ili null. */
export function parseParoviMoje(x: unknown): GrupaParoviPick[] | null {
  return isObj(x) ? parseParoviPicks(x.picks) : null;
}
