import { lijeno } from '../../lib/lijeno';
import type { GameModule } from '../types';
import { hasSavedRun } from './sacuvano';
import logo from './logo.svg';

export const neLjutiSe: GameModule = {
  /** Ne mijenjati: na njega su vezani adresa i lokalni zapisi. */
  slug: 'ne-ljuti-se',
  name: 'Ne ljuti se',
  description: 'Kocka, četiri figure i tuđi živci: obiđi krug prije Amre, Dede i Komšije, ili se igrajte za istim telefonom.',
  accent: 'linear-gradient(135deg, #1c9c58 0%, #0c5432 100%)',
  logo,
  /** Pobjede se broje tek kad stigne igra uživo (docs/plan-ne-ljuti-se.md §6). */
  leaderboard: 'nema',
  hasSavedRun,
  mount: lijeno(() => import('./igra')),
};
