import { lijeno } from '../../lib/lijeno';
import type { GameModule } from '../types';
import logo from './logo.svg';

export const sevdah: GameModule = {
  /** Ne mijenjati: na njega su vezani adresa, rezultati u bazi i lokalni zapisi. */
  slug: 'sevdah',
  name: 'Sevdah',
  description: 'Zapjevaj u mikrofon: pogodi visinu melodije, a pjesma koju pogodiš procvjeta u vez.',
  accent: 'linear-gradient(135deg, #a81c42 0%, #5c0b22 100%)',
  logo,
  /** Rekord je zbir najboljih meraka svih pjesama, do 1000 po pjesmi. */
  leaderboard: 'best',
  statsUnit: ['pjesma', 'pjesme', 'pjesama'],
  /** Značke (docs/plan-dostignuca.md §6): prve dvije računa baza (0055), podvig javlja igra. */
  achievements: [
    {
      id: 'sevdah.pjesme',
      name: 'Duša mahale',
      icon: 'fildzan',
      description: 'pjesme otpjevane s barem 75 % meraka',
      goal: '{n} {w}',
      words: ['pjesma', 'pjesme', 'pjesama'],
    },
    {
      id: 'sevdah.merak',
      name: 'Merak ćejf',
      icon: 'zvijezda',
      description: 'bodovi sa svih pjesama',
      goal: '{n} {w}',
      words: ['bod', 'boda', 'bodova'],
    },
    {
      id: 'sevdah.bez-daha',
      name: 'Bez daha',
      icon: 'talas',
      description: '98 % meraka u jednoj pjesmi',
      goal: 'otpjevaj jednu pjesmu s 98 % meraka',
    },
  ],
  mount: lijeno(() => import('./igra')),
};
