/**
 * Skocko (`sifra`) u grupnoj igri (2–6 igrača): svi imaju istu tajnu, svako pogađa na svojoj
 * tabli (6 pokušaja, 90 s), bez domaćina i bez 7. pokušaja. Sudija je baza
 * (0032_sestoboj_grupa_skocko.sql); krugovi i bodovi po pokušaju su isti kao u dvoboju
 * (logic/skocko.ts: feedback, pointsFor → _skocko_feedback, _skocko_points).
 *
 * Dok runda traje, javno je samo napredak po mjestu (`tries`, `solved`); svoju tablu igrač
 * dobija iz RPC-a (`moje`), a sve table postaju javne tek u rezultatu runde.
 */
import { COMBO_LENGTH, HOST_ATTEMPTS, HOST_PLAY_MS, isValidCombo, pointsFor, type Feedback } from './skocko';

/** Pokušaji po igraču (nema 7. pokušaja). */
export const GRUPA_SKOCKO_ATTEMPTS = HOST_ATTEMPTS;
/** Vrijeme za cijelu tablu (SQL: _duel_play_seconds('sifra')). */
export const GRUPA_SKOCKO_PLAY_MS = HOST_PLAY_MS;

export interface GrupaSkockoGuess extends Feedback {
  combo: number[];
}

/** Javno stanje runde: broj pokušaja i „pogodio“ po mjestu. */
export interface GrupaSkockoData {
  type: 'sifra';
  tries: number[];
  solved: boolean[];
}

export interface GrupaSkockoBoard {
  guesses: GrupaSkockoGuess[];
  /** Pokušaj pogotka 1..6 (null = nije pogodio). */
  attempt: number | null;
  points: number;
}

/** Rezultat runde: tajna i table svih igrača (po mjestu). */
export interface GrupaSkockoResult {
  type: 'sifra';
  secret: number[];
  igraci: GrupaSkockoBoard[];
}

/** U kojem pokušaju je tabla pogođena (1..6), null = nije. */
export function solvedAttempt(guesses: readonly Feedback[]): number | null {
  const i = guesses.findIndex((g) => g.red === COMBO_LENGTH);
  return i >= 0 && i < GRUPA_SKOCKO_ATTEMPTS ? i + 1 : null;
}

/** Bodovi jedne table (_grupa_skocko_resolve): 1.–4. → 20, 5. → 15, 6. → 10, inače 0. */
export function scoreSkockoGrupa(guesses: readonly Feedback[]): number {
  const a = solvedAttempt(guesses);
  return a === null ? 0 : pointsFor(a);
}

/** Je li igrač završio tablu (pogodio ili potrošio sve pokušaje). */
export function skockoDone(tries: number, solved: boolean): boolean {
  return solved || tries >= GRUPA_SKOCKO_ATTEMPTS;
}

/** Tekst napretka za karticu na semaforu dok runda traje (pogodak dobija i pečat ✓). */
export function skockoProgressText(tries: number, solved: boolean): string {
  if (solved) return `u ${tries}. · +${pointsFor(tries)}`;
  if (tries >= GRUPA_SKOCKO_ATTEMPTS) return '✗ promašaj';
  return `${tries + 1}. pokušaj`;
}

/**
 * Redoslijed tabli u rezultatu: više bodova prvo, pa raniji pogodak, pa više pokušaja
 * (bliže kraju), pa mjesto. Isti bodovi = isto mjesto.
 */
export function rankSkockoBoards(boards: readonly GrupaSkockoBoard[], left: readonly boolean[] = []): { i: number; place: number }[] {
  const order = boards
    .map((b, i) => ({ b, i, gone: left[i] === true }))
    .sort(
      (x, y) =>
        Number(x.gone) - Number(y.gone) ||
        y.b.points - x.b.points ||
        (x.b.attempt ?? 99) - (y.b.attempt ?? 99) ||
        y.b.guesses.length - x.b.guesses.length ||
        x.i - y.i,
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
const count = (x: unknown) => (Number.isInteger(x) && (x as number) >= 0 && (x as number) <= COMBO_LENGTH ? (x as number) : 0);

function parseGuess(x: unknown): GrupaSkockoGuess | null {
  if (!isObj(x) || !isValidCombo(x.combo)) return null;
  return { combo: x.combo, red: count(x.red), yellow: count(x.yellow) };
}

/** Lista pokušaja (najviše 6); null ako nije ispravna. */
export function parseSkockoGuesses(x: unknown): GrupaSkockoGuess[] | null {
  if (!Array.isArray(x) || x.length > GRUPA_SKOCKO_ATTEMPTS) return null;
  const out = x.map(parseGuess);
  return out.some((g) => g === null) ? null : (out as GrupaSkockoGuess[]);
}

export function parseGrupaSkockoData(x: unknown): GrupaSkockoData | null {
  if (!isObj(x) || x.type !== 'sifra' || !Array.isArray(x.tries)) return null;
  const tries = x.tries.map((t) => (Number.isInteger(t) ? Math.max(0, Math.min(GRUPA_SKOCKO_ATTEMPTS, t as number)) : 0));
  const solved = tries.map((_, i) => Array.isArray(x.solved) && x.solved[i] === true);
  return { type: 'sifra', tries, solved };
}

export function parseGrupaSkockoResult(x: unknown): GrupaSkockoResult | null {
  if (!isObj(x) || x.type !== 'sifra' || !isValidCombo(x.secret) || !Array.isArray(x.igraci)) return null;
  return {
    type: 'sifra',
    secret: x.secret,
    igraci: x.igraci.map((r) => {
      const o = isObj(r) ? r : {};
      const guesses = parseSkockoGuesses(o.guesses) ?? [];
      const attempt = Number.isInteger(o.attempt) ? (o.attempt as number) : null;
      return { guesses, attempt, points: typeof o.points === 'number' ? o.points : 0 };
    }),
  };
}

/** `moje` iz grupa_skocko_guess / grupa_moje: {guesses: [...]} ili null. */
export function parseSkockoMoje(x: unknown): GrupaSkockoGuess[] | null {
  return isObj(x) ? parseSkockoGuesses(x.guesses) : null;
}
