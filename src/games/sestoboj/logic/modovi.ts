import type { GameMode } from '../../types';
import { NAMES } from '../names';

/**
 * Dvoboj i grupa imaju odvojen lični rekord i statistiku (modovi u launcheru). ID je games.id u
 * bazi: dvoboj ostaje pod slugom igre (prvi mod mora biti slug), a grupa ima svoj red od
 * migracije 0045. Rang-lista (ukupno pobjeda) je ista za oba moda.
 */
export const DVOBOJ_MODE = 'sestoboj';
export const GRUPA_MODE = 'sestoboj-grupa';

export const MODES: readonly GameMode[] = [
  { id: DVOBOJ_MODE, name: NAMES.modes.dvoboj },
  { id: GRUPA_MODE, name: NAMES.modes.grupa },
];
