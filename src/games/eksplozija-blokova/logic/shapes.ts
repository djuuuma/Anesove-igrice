/** Jedno polje komada, relativno od gornjeg lijevog ugla. */
export type Cell = readonly [row: number, col: number];

export interface Shape {
  id: string;
  cells: readonly Cell[];
  width: number;
  height: number;
  /** Relativna vjerovatnoća pojavljivanja. */
  weight: number;
}

/** Pretvara ASCII crtež ("#" = polje) u oblik. */
function shape(id: string, weight: number, ...rows: string[]): Shape {
  const cells: Cell[] = [];
  rows.forEach((line, r) => {
    [...line].forEach((ch, c) => {
      if (ch === '#') cells.push([r, c]);
    });
  });
  return {
    id,
    cells,
    height: rows.length,
    width: Math.max(...rows.map((l) => l.length)),
    weight,
  };
}

/**
 * Svi oblici. Komadi se ne rotiraju, pa je svaka orijentacija
 * zaseban oblik.
 */
export const SHAPES: readonly Shape[] = [
  shape('dot', 3, '#'),

  shape('line2h', 4, '##'),
  shape('line2v', 4, '#', '#'),
  shape('line3h', 4, '###'),
  shape('line3v', 4, '#', '#', '#'),
  shape('line4h', 3, '####'),
  shape('line4v', 3, '#', '#', '#', '#'),
  shape('line5h', 2, '#####'),
  shape('line5v', 2, '#', '#', '#', '#', '#'),

  shape('sq2', 5, '##', '##'),
  shape('sq3', 2, '###', '###', '###'),
  shape('rect23', 2, '###', '###'),
  shape('rect32', 2, '##', '##', '##'),

  // Mali ugao (3 polja)
  shape('corner3a', 3, '##', '#.'),
  shape('corner3b', 3, '##', '.#'),
  shape('corner3c', 3, '#.', '##'),
  shape('corner3d', 3, '.#', '##'),

  // L i J (4 polja)
  shape('l4a', 2, '#.', '#.', '##'),
  shape('l4b', 2, '###', '#..'),
  shape('l4c', 2, '##', '.#', '.#'),
  shape('l4d', 2, '..#', '###'),
  shape('j4a', 2, '.#', '.#', '##'),
  shape('j4b', 2, '#..', '###'),
  shape('j4c', 2, '##', '#.', '#.'),
  shape('j4d', 2, '###', '..#'),

  // T (4 polja)
  shape('t4a', 2, '###', '.#.'),
  shape('t4b', 2, '.#', '##', '.#'),
  shape('t4c', 2, '.#.', '###'),
  shape('t4d', 2, '#.', '##', '#.'),

  // S i Z (4 polja)
  shape('s4h', 2, '.##', '##.'),
  shape('s4v', 2, '#.', '##', '.#'),
  shape('z4h', 2, '##.', '.##'),
  shape('z4v', 2, '.#', '##', '#.'),

  // Veliki ugao (5 polja)
  shape('corner5a', 1, '###', '#..', '#..'),
  shape('corner5b', 1, '###', '..#', '..#'),
  shape('corner5c', 1, '#..', '#..', '###'),
  shape('corner5d', 1, '..#', '..#', '###'),
];

const byId = new Map(SHAPES.map((s) => [s.id, s]));

export function getShape(id: string): Shape {
  const s = byId.get(id);
  if (!s) throw new Error(`Nepoznat oblik: ${id}`);
  return s;
}
