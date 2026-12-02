import { describe, expect, it } from 'vitest';
import { Rng } from '../../../lib/rng';
import { applyMove, doorColor, exitDoors, initialState, isSolved, legalMoves, reachable, replay } from './game';
import { parseLevel } from './level';
import type { Level, Move, Pos, RawLevel, State } from './types';

const make = (p: Partial<RawLevel> & Pick<RawLevel, 'map' | 'blocks' | 'doors'>): Level => parseLevel({ id: 'test', timeSec: 60, targetMoves: 5, ...p });
const sorted = (ps: Pos[]) => ps.map((p) => p.join(',')).sort();
const move = (block: string, to: [number, number]): Move => ({ t: 'move', block, to });
const exit = (block: string, from: [number, number], door: number): Move => ({ t: 'exit', block, from, door });
const posOf = (l: Level, s: State, id: string) => s.pos[l.blocks.findIndex((b) => b.id === id)];

describe('pomjeranje', () => {
  const l = make({
    map: ['A..#', '.B..', '....'],
    blocks: { A: { color: 'crvena' }, B: { color: 'plava' } },
    doors: [{ at: [0, 0], side: 'up', len: 1, colors: ['crvena'] }, { at: [1, 3], side: 'right', len: 1, colors: ['plava'] }],
  });

  it('blok skreće i obilazi druge blokove, ali ne ulazi u rupu ni van table', () => {
    const s = initialState(l);
    const a = sorted(reachable(l, s, 0));
    expect(a).toContain('2,3');
    expect(a).not.toContain('1,1');
    expect(a).not.toContain('0,3');
    expect(a).toHaveLength(10);
  });

  it('šina dozvoljava samo jednu osu', () => {
    const h = make({ ...{ map: ['A..', '...'], blocks: { A: { color: 'crvena', axis: 'h' } }, doors: [{ at: [0, 2], side: 'right', len: 1, colors: ['crvena'] }] } });
    expect(sorted(reachable(h, initialState(h), 0))).toEqual(['0,0', '0,1', '0,2']);
    const v = make({ map: ['A..', '...'], blocks: { A: { color: 'crvena', axis: 'v' } }, doors: [{ at: [1, 0], side: 'down', len: 1, colors: ['crvena'] }] });
    expect(sorted(reachable(v, initialState(v), 0))).toEqual(['0,0', '1,0']);
    expect(applyMove(v, initialState(v), move('A', [0, 1]))).toBeNull();
  });

  it('potez ne mijenja ulaz, a nedozvoljen vraća null', () => {
    const s = initialState(l), before = JSON.stringify(s);
    const n = applyMove(l, s, move('A', [2, 3]))!;
    expect(posOf(l, n, 'A')).toEqual([2, 3]);
    expect(JSON.stringify(s)).toBe(before);
    expect(applyMove(l, s, move('A', [0, 0]))).toBeNull();
    expect(applyMove(l, s, move('A', [1, 1]))).toBeNull();
    expect(applyMove(l, s, move('A', [0, 3]))).toBeNull();
    expect(applyMove(l, s, move('Q', [0, 1]))).toBeNull();
    expect(applyMove(l, s, exit('A', [0, 0], 1))).toBeNull();
  });

  it('pomjeranje i izlazak u istom prevlačenju su jedan potez', () => {
    const s = applyMove(l, initialState(l), exit('B', [1, 3], 1))!;
    expect(posOf(l, s, 'B')).toBeNull();
    expect(applyMove(l, s, move('B', [1, 1]))).toBeNull();
  });
});

describe('izlazak', () => {
  it('traži boju vrata i širinu otvora', () => {
    const l = make({
      map: ['BB..', '....', 'A...'],
      blocks: { A: { color: 'crvena' }, B: { color: 'plava' } },
      doors: [{ at: [0, 0], side: 'up', len: 1, colors: ['plava'] }, { at: [0, 2], side: 'up', len: 2, colors: ['plava'] }, { at: [2, 0], side: 'left', len: 1, colors: ['zuta', 'crvena'] }],
    });
    const s = initialState(l);
    expect(exitDoors(l, s, 1, [0, 0])).toEqual([]); // preusko za blok širine 2
    expect(exitDoors(l, s, 1, [0, 2])).toEqual([1]);
    expect(exitDoors(l, s, 0, [2, 0])).toEqual([]); // vrata su sada žuta
    expect(exitDoors(l, s, 0, [0, 0])).toEqual([]); // crveni blok ne izlazi na plava vrata
  });

  it('svako polje L-bloka mora proći do vrata; udubljenje mora biti slobodno', () => {
    const raw = { blocks: { A: { color: 'crvena' as const }, B: { color: 'plava' as const } }, doors: [{ at: [0, 0] as [number, number], side: 'up' as const, len: 2, colors: ['crvena' as const] }, { at: [2, 2] as [number, number], side: 'right' as const, len: 1, colors: ['plava' as const] }] };
    const free = make({ map: ['...', '.A.', 'AAB'], ...raw });
    expect(exitDoors(free, initialState(free), 0, [1, 0])).toEqual([0]);
    const blocked = make({ map: ['...', 'BA.', 'AA.'], ...raw });
    expect(exitDoors(blocked, initialState(blocked), 0, [1, 0])).toEqual([]);
  });

  it('blok na šini izlazi samo u smjeru šine', () => {
    const l = make({
      map: ['A.', '..'],
      blocks: { A: { color: 'crvena', axis: 'h' } },
      doors: [{ at: [0, 0], side: 'up', len: 1, colors: ['crvena'] }, { at: [0, 1], side: 'right', len: 1, colors: ['crvena'] }],
    });
    // gornja vrata nisu u smjeru šine; desna jesu, i iz [0,0] blok klizne do njih
    expect(exitDoors(l, initialState(l), 0, [0, 0])).toEqual([1]);
    expect(exitDoors(l, initialState(l), 0, [0, 1])).toEqual([1]);
  });

  it('polje iza rupe u tabli ne izlazi kroz vrata s druge strane rupe', () => {
    const l = make({
      map: ['A', '#', '.'],
      blocks: { A: { color: 'crvena' } },
      doors: [{ at: [2, 0], side: 'up', len: 1, colors: ['crvena'] }, { at: [0, 0], side: 'up', len: 1, colors: ['crvena'] }],
    });
    expect(exitDoors(l, initialState(l), 0, [0, 0])).toEqual([1]);
  });
});

describe('prepreke', () => {
  const l = make({
    map: ['A.x.', 'B.y.', 'C...'],
    blocks: { A: { color: 'crvena' }, B: { color: 'crvena' }, C: { color: 'plava' } },
    barriers: { x: { after: 2 }, y: { block: 'C' } },
    doors: [{ at: [0, 0], side: 'left', len: 3, colors: ['crvena'] }, { at: [2, 3], side: 'right', len: 1, colors: ['plava'] }],
  });

  it('zatvorena prepreka zaustavlja blok; zid s brojem se otvara poslije N izlazaka', () => {
    let s = initialState(l);
    expect(sorted(reachable(l, s, 0))).not.toContain('0,2');
    s = applyMove(l, s, exit('A', [0, 0], 0))!;
    expect(sorted(reachable(l, s, 1))).not.toContain('0,2');
    s = applyMove(l, s, exit('C', [2, 3], 1))!;
    expect(sorted(reachable(l, s, 1))).toEqual(expect.arrayContaining(['0,2', '1,2']));
  });

  it('kapija se otvara kad izađe blok sa zvonom', () => {
    let s = initialState(l);
    expect(sorted(reachable(l, s, 1))).not.toContain('1,2');
    s = applyMove(l, s, exit('C', [2, 3], 1))!;
    expect(sorted(reachable(l, s, 1))).toContain('1,2');
  });
});

describe('šarena vrata i boja na podu', () => {
  it('vrata mijenjaju boju samo kad blok izađe kroz njih', () => {
    const l = make({
      map: ['AB', 'C.'],
      blocks: { A: { color: 'crvena' }, B: { color: 'plava' }, C: { color: 'crvena' } },
      doors: [{ at: [0, 0], side: 'up', len: 2, colors: ['crvena', 'plava'] }, { at: [1, 0], side: 'left', len: 1, colors: ['crvena'] }],
    });
    let s = initialState(l);
    s = applyMove(l, s, exit('C', [1, 0], 1))!;
    expect(doorColor(l, s, 0)).toBe('crvena');
    s = applyMove(l, s, exit('A', [0, 0], 0))!;
    expect(doorColor(l, s, 0)).toBe('plava');
    s = applyMove(l, s, exit('B', [0, 1], 0))!;
    expect(doorColor(l, s, 0)).toBe('crvena');
    expect(isSolved(s)).toBe(true);
  });

  it('blok pušten na boju dobija tu boju; prolazak i izlazak sa nje ne boje', () => {
    const l = make({
      map: ['A..', '...'],
      blocks: { A: { color: 'crvena' } },
      paint: { color: 'plava', cells: [[0, 1]] },
      doors: [{ at: [0, 2], side: 'right', len: 2, colors: ['crvena', 'plava'] }],
    });
    const s = initialState(l);
    expect(applyMove(l, s, move('A', [0, 2]))!.colors[0]).toBe('crvena'); // samo je prošao
    const painted = applyMove(l, s, move('A', [0, 1]))!;
    expect(painted.colors[0]).toBe('plava');
    expect(applyMove(l, s, exit('A', [0, 1], 0))!.colors[0]).toBe('crvena'); // izašao je kao crven
  });
});

describe('nasumični potezi', () => {
  const l = make({
    map: ['AAB.x', 'A.B..', '..CC.', 'DD.C.'],
    blocks: { A: { color: 'crvena' }, B: { color: 'plava', axis: 'v' }, C: { color: 'zelena' }, D: { color: 'crvena', axis: 'h' } },
    barriers: { x: { after: 2 } },
    paint: { color: 'plava', cells: [[1, 4]] },
    doors: [{ at: [0, 0], side: 'up', len: 3, colors: ['crvena', 'plava'] }, { at: [3, 4], side: 'right', len: 1, colors: ['zelena'] }, { at: [3, 0], side: 'left', len: 1, colors: ['crvena'] }, { at: [3, 1], side: 'down', len: 4, colors: ['plava', 'zelena'] }],
  });

  it('blokovi se ne preklapaju i ostaju na podu; ponavljanje daje isto stanje', () => {
    const rng = new Rng(7);
    for (let game = 0; game < 40; game++) {
      let s = initialState(l);
      const moves: Move[] = [];
      for (let k = 0; k < 30 && !isSolved(s); k++) {
        const options = legalMoves(l, s);
        if (!options.length) break;
        const m = options[rng.int(options.length)];
        s = applyMove(l, s, m)!;
        expect(s).not.toBeNull();
        moves.push(m);
        const seen = new Set<string>();
        s.pos.forEach((p, i) => {
          if (!p) return;
          for (const [dr, dc] of l.blocks[i].shape) {
            const r = p[0] + dr, c = p[1] + dc, key = `${r},${c}`;
            expect(l.floor[r * l.cols + c]).toBe(true);
            expect(seen.has(key)).toBe(false);
            seen.add(key);
          }
        });
      }
      expect(replay(l, moves)).toEqual(s);
      expect(replay(l, moves.slice(0, -1))).toEqual(moves.length ? replay(l, moves.slice(0, -1)) : initialState(l));
    }
  }, 30_000); // teška provjera; uz sve ostale testove zna trajati duže od 5 s
});
