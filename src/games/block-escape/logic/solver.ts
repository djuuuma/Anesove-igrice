/**
 * Solver za alate i testove. Aplikacija ga koristi samo za savjet (`savjet.ts`, s malom granicom
 * stanja i od trenutne table), i to tek kad igrač prvi put pritisne „Savjet“.
 *
 * Jedan potez je pomjeranje na bilo koje dostupno polje ili izlazak, isto kao u igri. Granica je
 * broj pregledanih stanja, ne vrijeme, pa je rezultat isti na svakom računaru.
 */
import { applyMove, exitDoors, fits, grid, initialState, isSolved, legalMoves, STEPS } from './game';
import type { Level, Move, Pos, State } from './types';

export interface SolveResult {
  /** `unknown` = dostignuta granica stanja; takav nivo ne ulazi u igru. */
  status: 'solved' | 'unsolvable' | 'unknown';
  /** Nađeno rješenje (ne mora biti najkraće). */
  moves: Move[];
  /** Broj pregledanih stanja. */
  states: number;
}

/**
 * `auto`: `staged` za nivoe bez šarenih vrata i boje na podu, inače `events`.
 * `bfs` je obična pretraga svih stanja bez prečica; služi samo za provjeru drugih u testovima.
 */
export type Method = 'auto' | 'staged' | 'events' | 'bfs';

export interface SolveOptions {
  maxStates?: number;
  method?: Method;
  /** Stanje od kojeg se traži rješenje (podrazumijeva se početak nivoa). */
  start?: State;
}

/**
 * Ključ stanja. Blokovi istog oblika, šine i trenutne boje (bez zvona) mogu zamijeniti mjesta,
 * pa su takva stanja ista.
 */
function keyer(level: Level) {
  const kinds = new Map<string, number>();
  const bells = new Set(level.barriers.flatMap((b) => ('block' in b.opens ? [b.opens.block] : [])));
  const kind = level.blocks.map((b) => {
    const k = bells.has(b.id) ? `#${b.id}` : `${b.axis}:${b.shape.map((p) => p.join('.')).join(' ')}`;
    if (!kinds.has(k)) kinds.set(k, kinds.size);
    return kinds.get(k)!;
  });
  const colorCode = new Map<string, number>();
  return (s: State) => s.pos.map((p, i) => {
    if (!colorCode.has(s.colors[i])) colorCode.set(s.colors[i], colorCode.size);
    return String.fromCharCode(48 + kind[i], 48 + colorCode.get(s.colors[i])!, p ? 48 + p[0] * level.cols + p[1] : 47);
  }).sort().join('') + '|' + s.doorTurn.join(',');
}

/**
 * Da li je izlazak bloka `i` kroz vrata siguran, tj. nikad ne zatvara put do rješenja. Vrata jedne
 * boje se ne mijenjaju, a blok samo oslobodi mjesto. Ne smije biti blok koji bi kasnije mogao
 * promijeniti šarena vrata (svojom bojom ili bojom s poda), jer bez njega ta vrata mogu ostati
 * zauvijek iste boje.
 */
function safety(level: Level) {
  const cycling = new Set(level.doors.filter((d) => d.colors.length > 1).flatMap((d) => d.colors));
  const paintCycles = !!level.paint && cycling.has(level.paint.color);
  return (s: State, i: number, door: number) => !paintCycles && level.doors[door].colors.length === 1 && !cycling.has(s.colors[i]);
}

interface Node { s: State; parent: number; move: Move | null }

function path(nodes: Node[], k: number): Move[] {
  const out: Move[] = [];
  for (; nodes[k].move; k = nodes[k].parent) out.push(nodes[k].move!);
  return out.reverse();
}

/**
 * Bez šarenih vrata i boje na podu nijedan potez ne zatvara put: pomjeranja se mogu vratiti, a
 * izlasci samo oslobađaju mjesto. Zato je dovoljno BFS-om naći prvi mogući izlazak, zadržati ga i
 * nastaviti od novog stanja.
 */
function solveStaged(level: Level, max: number, start: State): SolveResult {
  const key = keyer(level), moves: Move[] = [];
  let s = start, states = 0;
  while (!isSolved(s)) {
    const nodes: Node[] = [{ s, parent: -1, move: null }], seen = new Set([key(s)]);
    let found: { at: number; exit: Move } | null = null;
    for (let k = 0; k < nodes.length && !found; k++) {
      if (++states > max) return { status: 'unknown', moves: [], states };
      const legal = legalMoves(level, nodes[k].s), exit = legal.find((m) => m.t === 'exit');
      if (exit) { found = { at: k, exit }; break; }
      for (const m of legal) {
        const n = applyMove(level, nodes[k].s, m)!, nk = key(n);
        if (!seen.has(nk)) { seen.add(nk); nodes.push({ s: n, parent: k, move: m }); }
      }
    }
    if (!found) return { status: 'unsolvable', moves: [], states };
    moves.push(...path(nodes, found.at), found.exit);
    s = applyMove(level, nodes[found.at].s, found.exit)!;
  }
  return { status: 'solved', moves, states };
}

/** Korak jednog bloka za jedno polje (`paint` = stao je na boju), ili izlazak sa polja na kojem stoji. */
interface Step { i: number; to: Pos; door?: number; paint?: boolean }

/**
 * Spoji korake istog bloka u jedno prevlačenje, isto kao u igri. Prevlačenje koje se završi na
 * boji se ne nastavlja, jer blok dobija boju tek kad je pušten.
 */
function toMoves(level: Level, steps: Step[], start: State): Move[] {
  const out: Move[] = [], pos = [...start.pos];
  let cur: { i: number; from: Pos; to: Pos; closed: boolean } | null = null;
  const flush = () => {
    if (cur && (cur.to[0] !== cur.from[0] || cur.to[1] !== cur.from[1])) out.push({ t: 'move', block: level.blocks[cur.i].id, to: cur.to });
    cur = null;
  };
  for (const st of steps) {
    if (st.door !== undefined) {
      // izlazak nastavlja prevlačenje istog bloka, osim ako je ono završilo na boji
      if (cur && cur.i === st.i && !cur.closed) cur = null;
      else flush();
      out.push({ t: 'exit', block: level.blocks[st.i].id, from: st.to, door: st.door });
      pos[st.i] = null;
      continue;
    }
    if (!cur || cur.i !== st.i || cur.closed) {
      flush();
      cur = { i: st.i, from: pos[st.i]!, to: st.to, closed: false };
    } else cur.to = st.to;
    pos[st.i] = st.to;
    if (st.paint) cur.closed = true;
  }
  flush();
  return out;
}

/**
 * Pretraga po događajima, za nivoe u kojima se može zaglaviti. Pomjeranja bez bojenja se mogu
 * vratiti, pa se sva stanja do kojih se stiže bez izlaska i bojenja ponašaju isto. Takva grupa se
 * pregleda korak po korak, a svaki nepovratni događaj (izlazak, bojenje) se odmah proba do kraja.
 * Ako ne vodi do rješenja, pretraga se vraća i nastavlja. Siguran izlazak je jedini nastavak.
 */
function solveEvents(level: Level, max: number, start: State): SolveResult {
  const key = keyer(level), seen = new Set<string>(), safe = safety(level), LIMIT = new Error('limit');
  let states = 0;
  type CNode = { s: State; parent: number; step: Step | null };
  const trail = (nodes: CNode[], k: number) => {
    const out: Step[] = [];
    for (; nodes[k].step; k = nodes[k].parent) out.push(nodes[k].step!);
    return out.reverse();
  };
  const paintHit = (s: State, i: number, to: Pos) => !!level.paint && s.colors[i] !== level.paint.color
    && level.blocks[i].shape.some(([dr, dc]) => level.paint!.cells.some(([r, c]) => r === to[0] + dr && c === to[1] + dc));

  // Nepovratni događaji ne vode nazad (izlazak se ne vraća, obojen blok ostaje obojen), pa je
  // već viđeno stanje sigurno pregledano do kraja i bez rješenja.
  const explore = (s0: State): Step[] | null => {
    if (isSolved(s0)) return [];
    const nodes: CNode[] = [{ s: s0, parent: -1, step: null }];
    seen.add(key(s0));
    for (let k = 0; k < nodes.length; k++) {
      if (++states > max) throw LIMIT;
      const s = nodes[k].s, g = grid(level, s), events: { step: Step; next: State }[] = [];
      for (let i = 0; i < s.pos.length; i++) {
        const p = s.pos[i];
        if (!p) continue;
        for (const door of exitDoors(level, s, i, p, g)) {
          const next = applyMove(level, s, { t: 'exit', block: level.blocks[i].id, from: p, door })!, step: Step = { i, to: p, door };
          if (!safe(s, i, door)) { events.push({ step, next }); continue; }
          if (seen.has(key(next))) return null;
          const rest = explore(next);
          return rest && [...trail(nodes, k), step, ...rest];
        }
        for (const [dr, dc] of STEPS[level.blocks[i].axis ?? 'all']) {
          const to: Pos = [p[0] + dr, p[1] + dc];
          if (!fits(level, g, i, to)) continue;
          const pos = [...s.pos];
          pos[i] = to;
          if (paintHit(s, i, to)) {
            const colors = [...s.colors];
            colors[i] = level.paint!.color;
            events.push({ step: { i, to, paint: true }, next: { pos, colors, doorTurn: s.doorTurn } });
            continue;
          }
          const next = { pos, colors: s.colors, doorTurn: s.doorTurn }, nk = key(next);
          if (!seen.has(nk)) { seen.add(nk); nodes.push({ s: next, parent: k, step: { i, to } }); }
        }
      }
      for (const ev of events) {
        if (seen.has(key(ev.next))) continue;
        const rest = explore(ev.next);
        if (rest) return [...trail(nodes, k), ev.step, ...rest];
      }
    }
    return null;
  };
  try {
    const steps = explore(start);
    return steps ? { status: 'solved', moves: toMoves(level, steps, start), states } : { status: 'unsolvable', moves: [], states };
  } catch (e) {
    if (e === LIMIT) return { status: 'unknown', moves: [], states };
    throw e;
  }
}

/** Obična pretraga svih stanja (BFS), bez prečica. Daje najkraće rješenje, ali je spora. */
function solveBfs(level: Level, max: number, start: State): SolveResult {
  const key = keyer(level);
  if (isSolved(start)) return { status: 'solved', moves: [], states: 0 };
  const nodes: Node[] = [{ s: start, parent: -1, move: null }], seen = new Set([key(start)]);
  for (let k = 0; k < nodes.length; k++) {
    if (k >= max) return { status: 'unknown', moves: [], states: k };
    for (const m of legalMoves(level, nodes[k].s)) {
      const n = applyMove(level, nodes[k].s, m)!, nk = key(n);
      if (seen.has(nk)) continue;
      seen.add(nk);
      nodes.push({ s: n, parent: k, move: m });
      if (isSolved(n)) return { status: 'solved', moves: path(nodes, nodes.length - 1), states: k + 1 };
    }
  }
  return { status: 'unsolvable', moves: [], states: nodes.length };
}

export function solve(level: Level, { maxStates = 200_000, method = 'auto', start = initialState(level) }: SolveOptions = {}): SolveResult {
  const m = method === 'auto' ? (level.dynamic ? 'events' : 'staged') : method;
  if (m === 'staged') {
    if (level.dynamic) throw new Error('brza pretraga ne važi za nivo sa šarenim vratima ili bojom na podu');
    return solveStaged(level, maxStates, start);
  }
  return m === 'events' ? solveEvents(level, maxStates, start) : solveBfs(level, maxStates, start);
}
