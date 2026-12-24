import type { RawLevel } from '../logic/level';
import { arc, line } from './kit';

/**
 * Probni nivo (Mahala iz 3D probe, `mockups/ludi-spust-3d.html`) sa svim elementima staze:
 * prepreke, rampe, ubrzivači, kestenovi (i 3 zlatna), korito i auto na raskrsnici.
 * Nije među nivoima igre.
 */
export const PROBNI: RawLevel = {
  id: 'probni-mahala',
  name: 'Mahala (proba)',
  pieces: [
    [60, 0, 0.07], [60, -18, 0.15], [50, 0, 0.2], [70, 24, 0.2], [60, 0, 0.24], [60, -26, 0.21], [50, 0, 0.24],
    [60, 20, 0.22], [70, -14, 0.2], [60, 0, 0.25], [50, 16, 0.17], [60, 0, 0.12], [250, 0, 0.03],
  ],
  start: 8,
  finish: 690,
  obstacles: [
    { type: 'snjesko', s: 104, x: 2.2 },
    { type: 'snjesko', s: 122, x: -2.4 },
    { type: 'golf', s: 160, x: -2.2 },
    { type: 'kombi', s: 201, x: 0 },
    { type: 'snjesko', s: 236, x: -2.9 }, { type: 'snjesko', s: 236, x: 0 },
    { type: 'snjesko', s: 258, x: 0 }, { type: 'snjesko', s: 258, x: 2.9 },
    { type: 'snjesko', s: 280, x: -2.9 }, { type: 'snjesko', s: 280, x: 0 },
    { type: 'sanduk', s: 304, x: -1.45 }, { type: 'sanduk', s: 304, x: 1.45 },
    { type: 'sanduk2', s: 362, x: -2.6 }, { type: 'sanduk', s: 362, x: -1.5 },
    { type: 'golf', s: 382, x: 2.4 },
    { type: 'sanduk2', s: 418, x: 2.4 },
    { type: 'kombi', s: 488, x: -2.3 }, { type: 'snjesko', s: 488, x: 2.8 },
    { type: 'golf', s: 535, x: 0 },
    { type: 'golf', s: 566, x: -1.8 },
    { type: 'sanduk', s: 596, x: -3.2 }, { type: 'sanduk', s: 596, x: -1.1 }, { type: 'sanduk', s: 596, x: 3.2 },
    { type: 'snjesko', s: 616, x: -2.4 }, { type: 'snjesko', s: 616, x: 2.4 },
  ],
  ramps: [{ s: 186, x: 0 }, { s: 404, x: 2.4 }, { s: 520, x: 0 }, { s: 652, x: 0 }],
  boosts: [{ s: 140, x: 0 }, { s: 320, x: -2.2 }, { s: 506, x: 0 }, { s: 636, x: 0 }],
  chestnuts: [
    ...line(24, 52, 0, 0),
    ...line(60, 92, -0.5, -2.6),
    ...line(114, 130, 1.6, 1.6),
    ...line(150, 170, 2.6, 2.6),
    ...arc(186, 0),
    ...line(230, 242, 2.6, 2.6),
    ...line(252, 264, -2.6, -2.6),
    ...line(274, 286, 2.6, 2.6),
    ...line(326, 334, -2.2, -2.2),
    ...line(356, 368, 1.6, 1.6),
    ...line(374, 392, -1.2, -1.2),
    // korito: gore uz desni zid, preko dna, pa uz lijevi
    { s: 438, x: 2.6 }, { s: 442, x: 4.3 }, { s: 446, x: 5.2 }, { s: 450, x: 4.3 }, { s: 454, x: 2.6 },
    { s: 458, x: 0 }, { s: 462, x: -2.6 }, { s: 466, x: -4.3 }, { s: 470, x: -5.2 }, { s: 474, x: -4.3 },
    ...line(480, 496, 0.3, 0.3),
    ...arc(520, 0),
    ...line(558, 576, 2.2, 2.2),
    ...line(588, 604, 1.0, 1.0),
    ...line(610, 624, 0, 0),
    ...arc(652, 0, 5),
    ...line(674, 686, 0, 0),
  ],
  golden: [
    { s: 304, x: 0 }, // uzak prolaz između sanduka
    { s: 418, x: 2.4, y: 4.0 }, // u skoku preko sanduka
    { s: 566, x: -3.85 }, // uz sam nasip
  ],
  pipes: [{ from: 440, to: 470 }],
  movers: [{ type: 'auto', s: 342, from: -40, to: 40, period: 8, offset: 6.8 }],
};
