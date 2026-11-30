import { describe, expect, it } from 'vitest';
import {
  BOARD_SIZE,
  COMBO_GRACE_MOVES,
  CELL_POINTS,
  PERFECT_CLEAR_BASE,
  PERFECT_CLEAR_MULTIPLIER,
  perfectClearBonus,
  canPlace,
  comboMovesLeft,
  emptyBoard,
  findPerfectClears,
  tiledClear,
  generateTray,
  PERFECT_TRAY_CHANCE,
  idx,
  isStuck,
  lineBonus,
  maxLinesCleared,
  newGame,
  placePiece,
  traySolvable,
  type Board,
  type GameState,
  type Piece,
} from './game';
import { DIFFICULTY_RAMP_MOVES, UNCHECKED_CHANCE, difficultyAt, difficultyLevel, scaledWeight } from './difficulty';
import { Rng } from './rng';
import { SHAPES, getShape } from './shapes';

const p = (shapeId: string): Piece => ({ shapeId, color: 1 });

/** Tabla iz crteža: '#' = zauzeto, '.' = prazno. */
function boardFrom(...rows: string[]): Board {
  const b = [...emptyBoard()];
  rows.forEach((line, r) => [...line].forEach((ch, c) => ch === '#' && (b[idx(r, c)] = 1)));
  return b;
}

function stateWith(board: Board, tray: (Piece | null)[], extra: Partial<GameState> = {}): GameState {
  return {
    board,
    tray,
    score: 0,
    combo: 0,
    movesWithoutClear: 0,
    moves: 0,
    gameOver: false,
    seed: 1,
    rngState: 1,
    ...extra,
  };
}

/** Red 0 popunjen osim posljednjeg polja: ubacivanje 'dot' na (0,7) briše red. */
const ALMOST_ROW = boardFrom('#######.');

describe('oblici', () => {
  it('svaki oblik ima jedinstven id i polja unutar svojih dimenzija', () => {
    const ids = new Set(SHAPES.map((s) => s.id));
    expect(ids.size).toBe(SHAPES.length);
    for (const s of SHAPES) {
      for (const [r, c] of s.cells) {
        expect(r).toBeLessThan(s.height);
        expect(c).toBeLessThan(s.width);
      }
      expect(s.width).toBeLessThanOrEqual(BOARD_SIZE);
    }
  });
});

describe('postavljanje', () => {
  it('ne dozvoljava preklapanje ni izlazak van table', () => {
    const b = boardFrom('#.......');
    expect(canPlace(b, getShape('dot'), 0, 0)).toBe(false);
    expect(canPlace(b, getShape('dot'), 0, 1)).toBe(true);
    expect(canPlace(b, getShape('line3h'), 0, 6)).toBe(false);
    expect(canPlace(b, getShape('line3v'), 6, 0)).toBe(false);
    expect(canPlace(b, getShape('dot'), -1, 0)).toBe(false);
  });

  it('nevažeći potez vraća null i ne mijenja stanje', () => {
    const s = stateWith(boardFrom('#.......'), [p('dot'), p('dot'), p('dot')]);
    expect(placePiece(s, 0, 0, 0)).toBeNull();
    expect(placePiece(stateWith(emptyBoard(), [null, p('dot'), p('dot')]), 0, 0, 0)).toBeNull();
    expect(s.board[0]).toBe(1);
  });

  it('daje bod po postavljenom polju', () => {
    const res = placePiece(stateWith(emptyBoard(), [p('sq2'), p('dot'), p('dot')]), 0, 3, 3)!;
    expect(res.points).toBe(4 * CELL_POINTS);
    expect(res.state.score).toBe(4 * CELL_POINTS);
    expect(res.state.tray[0]).toBeNull();
  });
});

describe('brisanje linija', () => {
  it('briše pun red', () => {
    const res = placePiece(stateWith(ALMOST_ROW, [p('dot'), p('dot'), p('dot')]), 0, 0, 7)!;
    expect(res.clearedRows).toEqual([0]);
    expect(res.clearedCols).toEqual([]);
    expect(res.state.board.every((v) => v === 0)).toBe(true);
  });

  it('briše red i kolonu istovremeno, uključujući zajedničko polje', () => {
    const rows = ['.#######'];
    for (let i = 1; i < 8; i++) rows.push('#.......');
    const res = placePiece(stateWith(boardFrom(...rows), [p('dot'), p('dot'), p('dot')]), 0, 0, 0)!;
    expect(res.clearedRows).toEqual([0]);
    expect(res.clearedCols).toEqual([0]);
    expect(res.state.board.every((v) => v === 0)).toBe(true);
  });

  it('bonus raste s brojem linija', () => {
    expect([1, 2, 3, 4].map(lineBonus)).toEqual([50, 150, 300, 500]);
  });

  it('dodaje bonus za potpuno praznu tablu', () => {
    const res = placePiece(stateWith(ALMOST_ROW, [p('dot'), p('dot'), p('dot')]), 0, 0, 7)!;
    const linePoints = lineBonus(1) * 1;
    const bonus = PERFECT_CLEAR_BASE + PERFECT_CLEAR_MULTIPLIER * linePoints;
    expect(res.perfectClear).toBe(true);
    expect(res.perfectBonus).toBe(bonus);
    expect(res.points).toBe(CELL_POINTS + linePoints + bonus);
  });

  it('bonus za čistu tablu raste srazmjerno vrijednosti poteza (linije i combo)', () => {
    // Red 0 i kolona 0 pune osim (0,0): 'dot' briše 2 linije i čisti tablu.
    const rows = ['.#######'];
    for (let i = 1; i < 8; i++) rows.push('#.......');
    const board = boardFrom(...rows);
    const tray = [p('dot'), p('dot'), p('dot')];

    const plain = placePiece(stateWith(board, tray), 0, 0, 0)!;
    const withCombo = placePiece(stateWith(board, tray, { combo: 3 }), 0, 0, 0)!;

    expect(plain.perfectBonus).toBe(perfectClearBonus(lineBonus(2) * 1));
    expect(withCombo.perfectBonus).toBe(perfectClearBonus(lineBonus(2) * 4));
    expect(withCombo.perfectBonus).toBeGreaterThan(plain.perfectBonus);
    expect(withCombo.points).toBe(CELL_POINTS + lineBonus(2) * 4 + withCombo.perfectBonus);
  });

  it('nema bonusa kad tabla ostane djelimično popunjena', () => {
    const board = boardFrom('#######.', '........', '#.......');
    const res = placePiece(stateWith(board, [p('dot'), p('dot'), p('dot')]), 0, 0, 7)!;
    expect(res.perfectClear).toBe(false);
    expect(res.perfectBonus).toBe(0);
  });
});

describe('combo', () => {
  it('raste pri uzastopnim brisanjima i množi bonus', () => {
    // Tabla s jednim punim redom koji fali i nečim drugim, da nema perfect clear.
    const board = boardFrom('#######.', '........', '........', '#.......');
    const res = placePiece(stateWith(board, [p('dot'), p('dot'), p('dot')], { combo: 2 }), 0, 0, 7)!;
    expect(res.state.combo).toBe(3);
    expect(res.clearPoints).toBe(lineBonus(1) * 3);
  });

  it(`čuva se ${COMBO_GRACE_MOVES - 1} poteza bez brisanja, a gubi na ${COMBO_GRACE_MOVES}.`, () => {
    let s = stateWith(boardFrom('#.......'), [p('dot'), p('dot'), p('dot')], { combo: 2 });
    expect(comboMovesLeft(s)).toBe(3);

    // 1. potez bez brisanja: combo ostaje
    let res = placePiece(s, 0, 7, 7)!;
    expect(res.state.combo).toBe(2);
    expect(res.comboLost).toBe(false);
    expect(comboMovesLeft(res.state)).toBe(2);

    // 2. potez bez brisanja: combo ostaje
    res = placePiece(res.state, 1, 7, 5)!;
    expect(res.state.combo).toBe(2);
    expect(comboMovesLeft(res.state)).toBe(1);

    // 3. potez bez brisanja: combo se gubi
    s = { ...res.state };
    res = placePiece(s, 2, 7, 3)!;
    expect(res.state.combo).toBe(0);
    expect(res.comboLost).toBe(true);
    expect(comboMovesLeft(res.state)).toBe(0);
  });

  it('brisanje unutar perioda čekanja nastavlja combo i resetuje brojač', () => {
    const board = boardFrom('#######.', '........', '........', '#.......');
    const s = stateWith(board, [p('dot'), p('dot'), p('dot')], { combo: 2, movesWithoutClear: 2 });
    const res = placePiece(s, 0, 0, 7)!;
    expect(res.state.combo).toBe(3);
    expect(res.state.movesWithoutClear).toBe(0);
  });

  it('bez aktivnog comba potez bez brisanja ništa ne broji', () => {
    const res = placePiece(stateWith(emptyBoard(), [p('dot'), p('dot'), p('dot')]), 0, 0, 0)!;
    expect(res.state.combo).toBe(0);
    expect(res.state.movesWithoutClear).toBe(0);
    expect(res.comboLost).toBe(false);
  });
});

describe('ladica i kraj igre', () => {
  it('nova trojka dolazi tek kad su sva tri komada iskorištena', () => {
    let s = stateWith(emptyBoard(), [p('dot'), p('dot'), p('dot')]);
    let res = placePiece(s, 0, 0, 0)!;
    expect(res.refilled).toBe(false);
    res = placePiece(res.state, 1, 0, 2)!;
    expect(res.refilled).toBe(false);
    s = res.state;
    res = placePiece(s, 2, 0, 4)!;
    expect(res.refilled).toBe(true);
    expect(res.state.tray.every((x) => x !== null)).toBe(true);
  });

  it('igra završava kad nijedan preostali komad ne staje', () => {
    // Šahovnica: nijedna dva susjedna polja nisu prazna, pa staje samo 'dot'.
    const rows = Array.from({ length: 8 }, (_, r) =>
      Array.from({ length: 8 }, (_, c) => ((r + c) % 2 === 0 ? '#' : '.')).join(''),
    );
    const board = boardFrom(...rows);
    expect(isStuck(board, [p('sq2'), p('line2h'), null])).toBe(true);
    expect(isStuck(board, [p('sq2'), p('dot'), null])).toBe(false);

    // Postavi 'dot', ostane samo 'sq2' koji ne staje -> kraj igre.
    const res = placePiece(stateWith(board, [p('dot'), p('sq2'), null]), 0, 0, 1)!;
    expect(res.state.gameOver).toBe(true);
    expect(placePiece(res.state, 1, 0, 0)).toBeNull();
  });

  it('generator uvijek daje barem jedan komad koji staje', () => {
    const rows = Array.from({ length: 8 }, (_, r) =>
      Array.from({ length: 8 }, (_, c) => ((r + c) % 2 === 0 ? '#' : '.')).join(''),
    );
    const board = boardFrom(...rows);
    for (let seed = 0; seed < 200; seed++) {
      const tray = generateTray(board, new Rng(seed));
      expect(tray).toHaveLength(3);
      expect(isStuck(board, tray)).toBe(false);
    }
  });

  it('generator i kasno u partiji daje barem jedan komad koji staje', () => {
    const rows = Array.from({ length: 8 }, (_, r) =>
      Array.from({ length: 8 }, (_, c) => ((r + c) % 2 === 0 ? '#' : '.')).join(''),
    );
    const board = boardFrom(...rows);
    for (let seed = 0; seed < 100; seed++) {
      expect(isStuck(board, generateTray(board, new Rng(seed), 1000))).toBe(false);
    }
  });

  it('isti seed daje istu partiju', () => {
    expect(newGame(42).tray).toEqual(newGame(42).tray);
    expect(newGame(42).tray).not.toEqual(newGame(43).tray);
  });
});

describe('težina', () => {
  /** Gornja polovina skoro puna: kolona 7 prazna, pa vertikalni komadi brišu redove. */
  const HALF_FULL = boardFrom('#######.', '#######.', '#######.', '#######.');
  const hasClearing = (board: Board, tray: Piece[]) =>
    tray.some((pc) => maxLinesCleared(board, getShape(pc.shapeId)) > 0);

  it('nivo težine glatko raste od 0 do 1', () => {
    expect(difficultyLevel(0)).toBe(0);
    expect(difficultyLevel(DIFFICULTY_RAMP_MOVES)).toBe(1);
    expect(difficultyLevel(10 * DIFFICULTY_RAMP_MOVES)).toBe(1);
    let prev = 0;
    for (let m = 1; m <= DIFFICULTY_RAMP_MOVES; m++) {
      const l = difficultyLevel(m);
      expect(l).toBeGreaterThanOrEqual(prev);
      expect(l - prev).toBeLessThan(0.01); // bez skokova
      prev = l;
    }
  });

  it('pomoć zavisi od faze partije i popunjenosti table', () => {
    expect(difficultyAt(0, 0).helpChance).toBe(0); // prazna tabla — nema šta brisati
    expect(difficultyAt(0, 0.5).helpChance).toBeGreaterThan(difficultyAt(1000, 0.5).helpChance);
    expect(difficultyAt(1000, 0.7).helpChance).toBeGreaterThan(0); // spasilac
  });

  it('veliki oblici su na početku rjeđi, a kasnije češći', () => {
    const big = getShape('sq3');
    const small = getShape('dot');
    const early = difficultyAt(0, 0);
    const late = difficultyAt(1000, 0);
    expect(scaledWeight(big, early)).toBeLessThan(big.weight);
    expect(scaledWeight(big, late)).toBeGreaterThan(big.weight);
    expect(scaledWeight(small, early)).toBeGreaterThan(scaledWeight(small, late));
    expect(scaledWeight(getShape('t4a'), early)).toBe(getShape('t4a').weight);
  });

  it('maxLinesCleared broji linije koje oblik može obrisati', () => {
    expect(maxLinesCleared(ALMOST_ROW, getShape('dot'))).toBe(1);
    expect(maxLinesCleared(ALMOST_ROW, getShape('line2h'))).toBe(0);
    expect(maxLinesCleared(HALF_FULL, getShape('line4v'))).toBe(4);
    expect(maxLinesCleared(emptyBoard(), getShape('line5h'))).toBe(0);
  });

  it('traySolvable provjerava da sva tri komada stanu nekim redoslijedom', () => {
    expect(traySolvable(emptyBoard(), [p('sq3'), p('sq3'), p('sq3')])).toBe(true);
    // Samo kolona 7 slobodna u gornja 4 reda + donja polovina puna osim jednog polja.
    const tight = boardFrom(
      '#######.', '#######.', '#######.', '#######.',
      '########', '########', '########', '#######.',
    );
    // sq2 staje tek kad line2v obriše dva reda — redoslijed je bitan.
    expect(traySolvable(tight, [p('sq2'), p('sq2'), p('line2v')])).toBe(true);
    expect(traySolvable(tight, [p('line2h'), p('line2h'), p('line2h')])).toBe(false);
  });

  /** Stvarna situacija iz partije u kojoj je stara verzija dala nerješivu trojku. */
  const REPORTED = boardFrom(
    '........', '.#######', '........', '###.###.',
    '.###....', '.####...', '.#####..', '.#######',
  );
  /** Tijesne table (svaki red i kolona imaju prazno polje, kao poslije brisanja). */
  const DIAGONAL_HOLES = boardFrom(
    '.#######', '#.######', '##.#####', '###.####',
    '####.###', '#####.##', '######.#', '#######.',
  );
  const CHECKER = boardFrom(
    '#.#.#.#.', '.#.#.#.#', '#.#.#.#.', '.#.#.#.#',
    '#.#.#.#.', '.#.#.#.#', '#.#.#.#.', '.#.#.#.#',
  );

  it('prepoznaje prijavljenu nerješivu trojku iako svaki komad zasebno staje', () => {
    const tray = [p('line3h'), p('z4v'), p('l4c')];
    expect(tray.every((x) => !isStuck(REPORTED, [x]))).toBe(true);
    expect(traySolvable(REPORTED, tray)).toBe(false);
  });

  it('na početku partije sva tri komada uvijek stanu, i na tijesnoj tabli', () => {
    for (const board of [emptyBoard(), HALF_FULL, REPORTED, DIAGONAL_HOLES, CHECKER]) {
      for (let seed = 0; seed < 100; seed++) {
        expect(traySolvable(board, generateTray(board, new Rng(seed), 0))).toBe(true);
      }
    }
  });

  it('kasnije je nerješiva trojka moguća, ali vrlo rijetka', () => {
    expect(difficultyAt(0, 0.5).uncheckedChance).toBe(0);
    expect(difficultyAt(1000, 0.5).uncheckedChance).toBe(UNCHECKED_CHANCE);
    // Najgori slučaj: na ovim tablama je skoro svaka neprovjerena trojka nerješiva,
    // pa je udio nerješivih najviše oko UNCHECKED_CHANCE (u pravoj partiji je mnogo manji).
    const N = 1000;
    let unsolvable = 0;
    for (const board of [DIAGONAL_HOLES, CHECKER]) {
      for (let seed = 0; seed < N; seed++) {
        const tray = generateTray(board, new Rng(seed), 1000);
        expect(isStuck(board, tray)).toBe(false);
        if (!traySolvable(board, tray)) unsolvable++;
      }
    }
    expect(unsolvable).toBeGreaterThan(0);
    expect(unsolvable / (2 * N)).toBeLessThan(2 * UNCHECKED_CHANCE);
  });

  it('na početku češće dolazi komad koji briše liniju nego kasnije', () => {
    let early = 0;
    let late = 0;
    for (let seed = 0; seed < 300; seed++) {
      if (hasClearing(HALF_FULL, generateTray(HALF_FULL, new Rng(seed), 0))) early++;
      if (hasClearing(HALF_FULL, generateTray(HALF_FULL, new Rng(seed), 1000))) late++;
    }
    expect(early).toBeGreaterThan(late);
    expect(early / 300).toBeGreaterThan(0.6);
  });
});

describe('prilika za čistu tablu', () => {
  /** Red 0 pun osim zadnja dva polja → „##“ (line2h) čisti cijelu tablu. */
  const ALMOST_ROW = (() => {
    const b = [...emptyBoard()];
    for (let c = 0; c < 6; c++) b[idx(0, c)] = 3;
    return b;
  })();

  it('nalazi rješenje s jednim komadom', () => {
    const sols = findPerfectClears(ALMOST_ROW);
    expect(sols.some((s) => s.length === 1 && s[0].id === 'line2h')).toBe(true);
  });

  it('na praznoj tabli nema rješenja', () => {
    expect(findPerfectClears(emptyBoard())).toEqual([]);
  });

  it('svako pronađeno rješenje stvarno očisti tablu', () => {
    // Dva reda s rupama — treba više komada
    const b = [...emptyBoard()];
    for (let c = 0; c < 5; c++) b[idx(2, c)] = 1;
    for (let c = 2; c < 8; c++) b[idx(5, c)] = 2;
    /** Da li komadi (ovim redom) mogu dovesti do čiste table. */
    const clears = (state: GameState, shapes: string[]): boolean => {
      if (shapes.length === 0) return false;
      const st: GameState = { ...state, tray: [{ shapeId: shapes[0], color: 1 }, { shapeId: 'dot', color: 1 }, null] };
      const shape = getShape(shapes[0]);
      for (let r = 0; r <= BOARD_SIZE - shape.height; r++) {
        for (let c = 0; c <= BOARD_SIZE - shape.width; c++) {
          const res = placePiece(st, 0, r, c);
          if (!res) continue;
          if (shapes.length === 1 ? res.perfectClear : clears(res.state, shapes.slice(1))) return true;
        }
      }
      return false;
    };
    const sols = findPerfectClears(b);
    expect(sols.length).toBeGreaterThan(0);
    for (const sol of sols) {
      expect(clears({ ...newGame(1), board: b }, sol.map((x) => x.id))).toBe(true);
    }
  });

  it('ponekad (ali ne uvijek) da komade za čistu tablu', () => {
    const sols = findPerfectClears(ALMOST_ROW, Infinity);
    /** Trojka sadrži sve komade nekog rješenja. */
    const hasSolution = (tray: Piece[]) =>
      sols.some((sol) => {
        const left = tray.map((p) => p.shapeId);
        return sol.every((shape) => {
          const k = left.indexOf(shape.id);
          if (k < 0) return false;
          left.splice(k, 1);
          return true;
        });
      });
    let hits = 0;
    const N = 300;
    for (let seed = 0; seed < N; seed++) {
      if (hasSolution(generateTray(ALMOST_ROW, new Rng(seed), 1000))) hits++;
    }
    // Barem šansa za „poklon“, ali ne skoro uvijek
    expect(hits / N).toBeGreaterThan(PERFECT_TRAY_CHANCE * 0.8);
    expect(hits / N).toBeLessThan(0.85);
  });

  it('sastavlja do 3 komada za tablu raštrkanu po redovima i kolonama', () => {
    // Tri reda s rupama od 5, 5 i 4 polja — treba tri komada (jedan ili dva nisu dovoljni)
    const b = [...emptyBoard()];
    for (let c = 0; c < 3; c++) b[idx(0, c)] = 2;
    for (let c = 0; c < 3; c++) b[idx(3, c)] = 4;
    for (let c = 0; c < 4; c++) b[idx(6, c)] = 5;
    expect(findPerfectClears(b)).toEqual([]);
    const shapes = tiledClear(b);
    expect(shapes).not.toBeNull();
    expect(shapes!.length).toBeLessThanOrEqual(3);
    // Provjera pravim potezima, svim redoslijedima
    const tryOrder = (state: GameState, ids: string[]): boolean => {
      if (ids.length === 0) return false;
      const st: GameState = { ...state, tray: [{ shapeId: ids[0], color: 1 }, { shapeId: 'dot', color: 1 }, null] };
      const sh = getShape(ids[0]);
      for (let r = 0; r <= BOARD_SIZE - sh.height; r++)
        for (let c = 0; c <= BOARD_SIZE - sh.width; c++) {
          const res = placePiece(st, 0, r, c);
          if (res && (ids.length === 1 ? res.perfectClear : tryOrder(res.state, ids.slice(1)))) return true;
        }
      return false;
    };
    const ids = shapes!.map((x) => x.id);
    const orders = ids.length === 3
      ? [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]].map((o) => o.map((i) => ids[i]))
      : ids.length === 2 ? [ids, [ids[1], ids[0]]] : [ids];
    expect(orders.some((o) => tryOrder({ ...newGame(1), board: b }, o))).toBe(true);
  });

  it('ne nudi nemoguće: puna šahovnica nema sastavljeno rješenje', () => {
    const b = [...emptyBoard()];
    for (let i = 0; i < 64; i++) if ((Math.floor(i / 8) + (i % 8)) % 2 === 0) b[i] = 1;
    expect(tiledClear(b)).toBeNull();
  });

  it('brzo radi i na neugodnoj tabli', () => {
    const b = [...emptyBoard()];
    for (let i = 0; i < 64; i += 3) b[i] = 1;
    const t = performance.now();
    for (let seed = 0; seed < 20; seed++) generateTray(b, new Rng(seed), 500);
    expect(performance.now() - t).toBeLessThan(500);
  });
});
