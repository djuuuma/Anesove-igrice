import type { GameModule } from '../../games/types';
import { blockEscape } from './block-escape';
import { cuvariCarsije } from './cuvari-carsije';
import { klikeri } from './klikeri';
import { ludiSpust } from './ludi-spust';
import { neLjutiSe } from './ne-ljuti-se';
import { salter } from './salter';
import { sestoboj } from './sestoboj';
import { sevdah } from './sevdah';
import { slozi } from './slozi';
import { soliter } from './soliter';
import { sudoku } from './sudoku';
import type { ScenaIgre } from './tip';

export type { ScenaIgre };

/** Scene su dio launchera (ne uvoze kod igre), po slug-u igre. */
const SCENE: Readonly<Record<string, ScenaIgre>> = {
  slozi,
  sestoboj,
  soliter,
  'block-escape': blockEscape,
  'cuvari-carsije': cuvariCarsije,
  'ludi-spust': ludiSpust,
  salter,
  sudoku,
  klikeri,
  sevdah,
  'ne-ljuti-se': neLjutiSe,
};

/** Scena igre; igra koja je još nema dobije svoj logo na svojim bojama. */
export function scenaIgre(game: Pick<GameModule, 'slug' | 'accent' | 'logo'>): ScenaIgre {
  const scena = SCENE[game.slug];
  if (scena) return scena;
  const [a = '#4a4166', b = a] = game.accent.match(/#[0-9a-f]{6}\b/gi) ?? [];
  const logo = game.logo.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  return { a, b, rub: '#15101f', pozadina: '', junak: `<image href="${logo}" x="8" y="22" width="92" height="92"/>` };
}
