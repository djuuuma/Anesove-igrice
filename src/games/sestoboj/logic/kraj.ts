/**
 * Kraj partije: bodovi po rundama (`stage_points`, migracija 0020) → rezultat po igrama.
 * Runde iste igre (npr. dvije Slagalice) se sabiraju u jedan red, redom kojim se igraju.
 */
import type { Duel, Side } from './duel';

export interface GameScore {
  type: string;
  p1: number;
  p2: number;
  /** done = odigrane sve runde; cut = prekinuta predajom; none = nije ni počela. */
  state: 'done' | 'cut' | 'none';
  /** Ko ima više bodova u odigranoj igri; null = prekinuta ili neodigrana. */
  winner: Side | 'tie' | null;
}

/** Da li je runda i počela / završila (bez predaje su sve runde završene). */
function roundState(d: Duel, i: number): GameScore['state'] {
  if (d.forfeitBy === null || i < d.stage) return 'done';
  if (i > d.stage) return 'none';
  return d.phase === 'reveal' ? 'done' : d.phase === 'play' ? 'cut' : 'none';
}

/** null = bodovi po rundama nisu poznati ili se ne slažu s ukupnim → pokaži samo ukupno. */
export function gameScores(d: Duel): GameScore[] | null {
  const pts = d.stagePoints;
  if (!pts || !d.stages.length) return null;
  const games = new Map<string, { p1: number; p2: number; rounds: GameScore['state'][] }>();
  let sum1 = 0;
  let sum2 = 0;
  d.stages.forEach((type, i) => {
    const [a, b] = pts[i] ?? [0, 0];
    const g = games.get(type) ?? { p1: 0, p2: 0, rounds: [] };
    g.p1 += a;
    g.p2 += b;
    g.rounds.push(roundState(d, i));
    games.set(type, g);
    sum1 += a;
    sum2 += b;
  });
  if (sum1 !== d.p1Score || sum2 !== d.p2Score) return null;
  return [...games].map(([type, { p1, p2, rounds }]) => {
    const state = rounds.every((r) => r === 'done') ? 'done' : rounds.every((r) => r === 'none') ? 'none' : 'cut';
    const winner = state !== 'done' ? null : p1 > p2 ? 'p1' : p2 > p1 ? 'p2' : 'tie';
    return { type, p1, p2, state, winner };
  });
}
