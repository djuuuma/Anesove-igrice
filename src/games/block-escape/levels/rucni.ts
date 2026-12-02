import type { RawLevel } from '../logic/types';

/**
 * Ručno napravljeni uvodni nivoi: svaki uvodi jednu novost s malo blokova. Ostale nivoe pravi
 * generator (`node scripts/build_block_escape.mjs --generate <svijet>`). Vrijeme i cilj
 * određuje `node scripts/build_block_escape.mjs` (vidi `fixTargets` tamo) iz nađenog rješenja.
 */
export const RUCNI: RawLevel[] = [
  {
    // Prvi nivo: svaki blok izlazi kroz vrata svoje boje.
    id: 'k1-01',
    map: ['....', '.AA.', '....', '..B.', '..B.'],
    blocks: { A: { color: 'crvena' }, B: { color: 'plava' } },
    doors: [
      { at: [0, 1], side: 'up', len: 2, colors: ['crvena'] },
      { at: [4, 2], side: 'down', len: 1, colors: ['plava'] },
    ],
    timeSec: 30,
    targetMoves: 3,
  },
  {
    // Šine: blok ide samo po svojoj osi; jedan mora prvo skloniti drugog.
    id: 'k2-01',
    map: ['AAB..', '..B..', '.....', '.....', '.....'],
    blocks: { A: { color: 'tirkizna', axis: 'h' }, B: { color: 'ljubicasta', axis: 'v' } },
    doors: [
      { at: [0, 4], side: 'right', len: 1, colors: ['tirkizna'] },
      { at: [4, 2], side: 'down', len: 1, colors: ['ljubicasta'] },
    ],
    timeSec: 30,
    targetMoves: 3,
  },
  {
    // Zid s brojem: nestaje kad izađe jedan blok.
    id: 'k3-01',
    map: ['..x..', '..x..', 'A...B', 'A...B', '.....'],
    blocks: { A: { color: 'crvena' }, B: { color: 'plava' } },
    barriers: { x: { after: 1 } },
    doors: [
      { at: [0, 2], side: 'up', len: 1, colors: ['crvena'] },
      { at: [2, 4], side: 'right', len: 2, colors: ['plava'] },
    ],
    timeSec: 30,
    targetMoves: 3,
  },
  {
    // Zvono: kapija se otvara kad izađe blok sa zvonom.
    id: 'k3-08',
    map: ['..y..', 'A....', 'A..B.', '...B.', '.....'],
    blocks: { A: { color: 'zelena' }, B: { color: 'narandzasta' } },
    barriers: { y: { block: 'B' } },
    doors: [
      { at: [0, 2], side: 'up', len: 1, colors: ['zelena'] },
      { at: [4, 3], side: 'down', len: 1, colors: ['narandzasta'] },
    ],
    timeSec: 30,
    targetMoves: 3,
  },
  {
    // Šarena vrata: boja se mijenja poslije svakog izlaska kroz njih, pa je redoslijed važan.
    id: 'k4-01',
    map: ['.....', '.A.B.', '..C..', '.....', '.....'],
    blocks: { A: { color: 'crvena' }, B: { color: 'plava' }, C: { color: 'crvena' } },
    doors: [{ at: [0, 1], side: 'up', len: 3, colors: ['crvena', 'plava'] }],
    timeSec: 45,
    targetMoves: 4,
  },
  {
    // Boja na podu: bijeli blok nema svoja vrata, pa mora dobiti boju.
    id: 'k5-01',
    map: ['.....', '.A...', '.....', '.....', '.....'],
    blocks: { A: { color: 'bijela' } },
    paint: { color: 'plava', cells: [[3, 3]] },
    doors: [{ at: [1, 4], side: 'right', len: 1, colors: ['plava'] }],
    timeSec: 30,
    targetMoves: 3,
  },
];
