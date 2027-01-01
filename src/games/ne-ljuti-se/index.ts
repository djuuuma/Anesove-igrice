import { lijeno } from '../../lib/lijeno';
import type { GameModule } from '../types';
import { rangLista } from './net/rang';
import { hasSavedRun } from './sacuvano';
import logo from './logo.svg';

export const neLjutiSe: GameModule = {
  /** Ne mijenjati: na njega su vezani adresa, značke, pozivi linkom i lokalni zapisi. */
  slug: 'ne-ljuti-se',
  name: 'Ne ljuti se',
  description: 'Kocka, četiri figure i tuđi živci: obiđi krug prije Amre, Dede i Komšije, za istim telefonom ili uživo.',
  accent: 'linear-gradient(135deg, #1c9c58 0%, #0c5432 100%)',
  logo,
  leaderboard: rangLista,
  hasSavedRun,
  /** Sve računa baza iz partija uživo (0057, docs/plan-dostignuca.md §6). */
  achievements: [
    { id: 'ne-ljuti-se.pobjede', name: 'Prvi u kući', icon: 'trofej', description: 'pobjede uživo', goal: '{n} {w}', words: ['pobjeda', 'pobjede', 'pobjeda'] },
    { id: 'ne-ljuti-se.vracene', name: 'Marš kući', icon: 'lopta', description: 'tuđe figure vraćene kući, uživo', goal: '{n} {w}', words: ['vraćena figura', 'vraćene figure', 'vraćenih figura'] },
    { id: 'ne-ljuti-se.kutije', name: 'Šta li je unutra', icon: 'upitnik', description: 'kutije otvorene uživo', goal: '{n} {w}', words: ['kutija', 'kutije', 'kutija'] },
    { id: 'ne-ljuti-se.mirna', name: 'Bez ljutnje', icon: 'stit', description: 'pobjeda uživo u punoj partiji', goal: 'dobij punu partiju a da ti niko ne vrati figuru' },
  ],
  mount: lijeno(() => import('./igra')),
};
