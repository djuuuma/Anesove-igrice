import { describe, expect, it } from 'vitest';
import { bestPlacements, clearsBoard, fits, maxLines, toBits } from './bitboard';
import { BOARD_SIZE, canPlace, findFullLines, fitsAnywhere, generateTray, idx, type Board } from './game';
import { Rng } from './rng';
import { SHAPES } from './shapes';

/** Nasumična tabla bez punih linija, popunjenosti do 80 %. */
function randomBoard(rng: Rng): Board {
  const fill = rng.next() * 0.8;
  const b = Array.from({ length: BOARD_SIZE * BOARD_SIZE }, () => (rng.next() < fill ? 1 + rng.int(7) : 0));
  const { rows, cols } = findFullLines(b);
  for (const r of rows) b[idx(r, 0)] = 0;
  for (const c of cols) b[idx(0, c)] = 0;
  return b;
}

/** Postavljanje polje po polje, bez bitova: [tabla kao tekst, broj linija] za svako mjesto redom. */
function placements(board: Board, shape: (typeof SHAPES)[number]): [string, number][] {
  const out: [string, number][] = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (!canPlace(board, shape, r, c)) continue;
      const b = board.map((v) => (v ? 1 : 0));
      for (const [dr, dc] of shape.cells) b[idx(r + dr, c + dc)] = 1;
      const { rows, cols } = findFullLines(b);
      out.push([
        b.map((v, i) => (rows.includes(Math.floor(i / BOARD_SIZE)) || cols.includes(i % BOARD_SIZE) ? 0 : v)).join(''),
        rows.length + cols.length,
      ]);
    }
  }
  return out;
}

const text = ({ lo, hi }: { lo: number; hi: number }) =>
  Array.from({ length: 64 }, (_, i) => ((i < 32 ? lo >>> i : hi >>> (i - 32)) & 1)).join('');

describe('tabla u bitovima', () => {
  it('daje isto što i postavljanje polje po polje', () => {
    const rng = new Rng(11);
    for (let n = 0; n < 60; n++) {
      const board = randomBoard(rng);
      const b = toBits(board);
      for (const shape of SHAPES) {
        const all = placements(board, shape);
        const most = Math.max(0, ...all.map(([, lines]) => lines));
        expect(fits(b, shape)).toBe(fitsAnywhere(board, shape));
        expect(maxLines(b, shape)).toBe(most);
        expect(bestPlacements(b, shape).map(text)).toEqual(all.filter(([, lines]) => lines === most).map(([t]) => t));
        expect(clearsBoard(b, shape)).toBe(board.some((v) => v) && all.some(([t]) => !t.includes('1')));
      }
    }
  });

  /**
   * Sačuvane partije i dnevni izazov zavise od toga da isti seed da iste komade. Otisak je
   * izračunat generatorom iz verzije 1.4.4 (tabla kao niz). Ako se generator namjerno promijeni,
   * promijeni i otisak, a sačuvane partije provjeri u run.ts.
   */
  it('isti seed daje iste komade kao prije', () => {
    const rng = new Rng(7);
    let h = 0x811c9dc5;
    for (let n = 0; n < 400; n++) {
      const board = randomBoard(rng);
      const r = new Rng(977 + n);
      const out = `${JSON.stringify(generateTray(board, r, rng.int(400)))}${r.state};`;
      for (let i = 0; i < out.length; i++) h = Math.imul(h ^ out.charCodeAt(i), 0x01000193);
    }
    expect((h >>> 0).toString(16)).toBe('89718cd9');
  });
});
