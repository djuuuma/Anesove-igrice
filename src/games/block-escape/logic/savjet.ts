/**
 * Savjet za sljedeći potez. Solver je za telefon prespor (neki nivoi i nekoliko sekundi na
 * računaru), pa savjet koristi unaprijed provjereno rješenje nivoa (`levels/rjesenja.ts`):
 *
 * 1. Ako je tabla na putu tog rješenja, savjet je njegov sljedeći potez.
 * 2. Inače kratka pretraga (A*, samo povratni koraci: bez izlazaka i bojenja) traži položaj s
 *    puta do kojeg se stiže pomjeranjem blokova. Savjet je prvo prevlačenje na tom putu.
 * 3. Inače solver s malom granicom stanja traži novo rješenje od trenutne table (npr. blokovi su
 *    izašli drugim redom u nivou sa šarenim vratima).
 * 4. Ako ni to ne uspije, igrač može vratiti tablu na zadnji svoj položaj koji je bio na putu
 *    rješenja (`nazad`).
 *
 * Bez šarenih vrata i boje na podu (`!level.dynamic`) blok koji je već izašao samo oslobađa
 * mjesto, pa se tabla poredi samo po blokovima koji su još na njoj, a njihovi potezi iz rješenja
 * se preskaču.
 */
import { applyMove, fits, grid, initialState, isSolved, STEPS } from './game';
import { solve } from './solver';
import type { Level, Move, Pos, State } from './types';

export type Savjet =
  /** Sljedeći potez s trenutne table. */
  | { t: 'potez'; move: Move }
  /** Vrati tablu na prvih `keep` poteza igrača, pa odigraj `move`. */
  | { t: 'nazad'; keep: number; move: Move }
  /** Rješenje ne odgovara nivou (ne bi se smjelo desiti). */
  | { t: 'nema' };

/** Najviše pregledanih stanja u pretrazi do puta rješenja (A*). */
export const SEARCH_LIMIT = 3000;
/** Najviše stanja za solver od trenutne table (na računaru najviše oko 0,3 s). */
export const SOLVER_LIMIT = 3000;

const code = (p: Pos | null) => (p ? p[0] * 64 + p[1] : -1);
/** Tačan ključ stanja (bez zamjene istih blokova). */
const exact = (s: State) => `${s.pos.map(code).join(',')}|${s.colors.join(',')}|${s.doorTurn.join(',')}`;
const irreversible = (s: State) => `${s.pos.map((p) => (p ? 1 : 0)).join('')}|${s.colors.join(',')}|${s.doorTurn.join(',')}`;

/** Stanja na putu rješenja; null ako rješenje ne važi za ovaj nivo. */
function pathStates(level: Level, solution: readonly Move[]): State[] | null {
  const out = [initialState(level)];
  for (const m of solution) {
    const next = applyMove(level, out[out.length - 1], m);
    if (!next) return null;
    out.push(next);
  }
  return isSolved(out[out.length - 1]) ? out : null;
}

/**
 * Da li se s table `s` može nastaviti rješenje od koraka `k`: blokovi na tabli stoje kao u
 * rješenju, a bez šarenih vrata i boje smiju izaći i blokovi koje rješenje još drži na tabli.
 */
function matches(level: Level, s: State, p: State): boolean {
  if (level.dynamic) return exact(s) === exact(p);
  return s.pos.every((q, i) => q === null || (p.pos[i] !== null && code(q) === code(p.pos[i])));
}

/** Prvi potez rješenja od koraka `k` čiji je blok još na tabli. */
function nextFrom(level: Level, s: State, solution: readonly Move[], k: number): Move | null {
  for (let j = k; j < solution.length; j++) {
    const i = level.blocks.findIndex((b) => b.id === solution[j].block);
    if (s.pos[i]) return solution[j];
  }
  return null;
}

/** Najdalji korak rješenja s kojeg se nastavlja s ove table, ili -1. */
function onPath(level: Level, s: State, path: State[]): number {
  for (let k = path.length - 2; k >= 0; k--) if (matches(level, s, path[k])) return k;
  return -1;
}

/** Mala binarna gomila po prioritetu. */
class Heap<T> {
  private items: { f: number; v: T }[] = [];
  get size() { return this.items.length; }
  push(f: number, v: T) {
    const a = this.items;
    a.push({ f, v });
    for (let i = a.length - 1; i > 0;) {
      const up = (i - 1) >> 1;
      if (a[up].f <= a[i].f) break;
      [a[up], a[i]] = [a[i], a[up]];
      i = up;
    }
  }
  pop(): T {
    const a = this.items, top = a[0], last = a.pop()!;
    if (a.length) {
      a[0] = last;
      for (let i = 0; ;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l].f < a[m].f) m = l;
        if (r < a.length && a[r].f < a[m].f) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top.v;
  }
}

interface Node { pos: (Pos | null)[]; g: number; parent: Node | null; block: number }

/**
 * A* od table `s` do nekog stanja s puta (`targets`, indeksi u `path`), samo pomjeranjem blokova
 * polje po polje, bez izlazaka i bez stajanja na boju koja bi promijenila blok. Vraća prvo
 * prevlačenje i korak rješenja do kojeg vodi, ili null.
 */
function searchToPath(level: Level, s: State, path: State[], targets: number[], limit: number): { move: Move; k: number } | null {
  const paint = level.paint;
  const paints = (i: number, to: Pos) => !!paint && s.colors[i] !== paint.color
    && level.blocks[i].shape.some(([dr, dc]) => paint.cells.some(([r, c]) => r === to[0] + dr && c === to[1] + dc));
  // Udaljenost do najbližeg cilja: zbir koraka svakog bloka (svaki korak pomjera jedan blok za jedno polje).
  const h = (pos: (Pos | null)[]) => {
    let best = Infinity;
    for (const k of targets) {
      let d = 0;
      pos.forEach((p, i) => {
        const t = path[k].pos[i];
        if (p && t) d += Math.abs(p[0] - t[0]) + Math.abs(p[1] - t[1]);
      });
      best = Math.min(best, d);
    }
    return best;
  };
  const goal = (pos: (Pos | null)[]) => targets.find((k) => matches(level, { ...s, pos }, path[k]));
  const key = (pos: (Pos | null)[]) => pos.map(code).join(',');
  const open = new Heap<Node>(), seen = new Set<string>();
  open.push(h(s.pos), { pos: s.pos, g: 0, parent: null, block: -1 });
  seen.add(key(s.pos));
  for (let n = 0; open.size && n < limit; n++) {
    const node = open.pop();
    const k = goal(node.pos);
    if (k !== undefined && node.parent) {
      // Prvi korak i svi odmah iza njega s istim blokom čine jedno prevlačenje.
      const chain: Node[] = [];
      for (let x: Node | null = node; x?.parent; x = x.parent) chain.unshift(x);
      let last = chain[0];
      for (const x of chain.slice(1)) {
        if (x.block !== chain[0].block) break;
        last = x;
      }
      return { move: { t: 'move', block: level.blocks[last.block].id, to: last.pos[last.block]! }, k };
    }
    const g = grid(level, { ...s, pos: node.pos });
    node.pos.forEach((p, i) => {
      if (!p) return;
      for (const [dr, dc] of STEPS[level.blocks[i].axis ?? 'all']) {
        const to: Pos = [p[0] + dr, p[1] + dc];
        if (!fits(level, g, i, to) || paints(i, to)) continue;
        const pos = [...node.pos];
        pos[i] = to;
        const pk = key(pos);
        if (seen.has(pk)) continue;
        seen.add(pk);
        open.push(node.g + 1 + h(pos), { pos, g: node.g + 1, parent: node, block: i });
      }
    });
  }
  return null;
}

/**
 * Savjet za tablu poslije poteza `moves` (stanje `state`). `solution` je provjereno rješenje
 * nivoa od početka.
 */
export function nextHint(level: Level, solution: readonly Move[], moves: readonly Move[], state: State, limit = SEARCH_LIMIT): Savjet {
  const path = pathStates(level, solution);
  if (!path || isSolved(state)) return { t: 'nema' };

  const k = onPath(level, state, path);
  if (k >= 0) {
    const move = nextFrom(level, state, solution, k);
    if (move) return { t: 'potez', move };
  }

  // Ciljevi: stanja s puta s istim nepovratnim dijelom (izašli blokovi, boje, vrata), a bez
  // šarenih vrata i boje svako stanje u kojem su na tabli bar blokovi koji su i ovdje.
  const irr = irreversible(state);
  const targets = path.slice(0, -1).flatMap((p, i) => {
    const ok = level.dynamic ? irreversible(p) === irr : state.pos.every((q, b) => q === null || p.pos[b] !== null);
    return ok ? [i] : [];
  });
  if (targets.length) {
    const found = searchToPath(level, state, path, targets, limit);
    if (found) return { t: 'potez', move: found.move };
  }

  const fresh = solve(level, { start: state, maxStates: SOLVER_LIMIT });
  if (fresh.status === 'solved' && fresh.moves.length) return { t: 'potez', move: fresh.moves[0] };

  // Zadnji položaj igrača koji je bio na putu rješenja (početak je uvijek na putu).
  let s = initialState(level), keep = 0, at = 0;
  for (let j = 0; j < moves.length; j++) {
    const next = applyMove(level, s, moves[j]);
    if (!next) break;
    s = next;
    const kk = onPath(level, s, path);
    if (kk >= 0 && !isSolved(s)) { keep = j + 1; at = kk; }
  }
  const start = replayPrefix(level, moves, keep);
  const move = start && nextFrom(level, start, solution, at);
  return move ? { t: 'nazad', keep, move } : { t: 'nema' };
}

function replayPrefix(level: Level, moves: readonly Move[], n: number): State | null {
  let s: State | null = initialState(level);
  for (const m of moves.slice(0, n)) {
    s = applyMove(level, s, m);
    if (!s) return null;
  }
  return s;
}
