import type { GameModule } from '../types';
import { BlockEscapeApp } from './view/BlockEscapeApp';
import './block-escape.css';
import logo from './logo.svg';
import { levelLeaderboard } from './net/leaderboard';

export const blockEscape: GameModule = {
  /** Ne mijenjati: na njega su vezani adresa, rezultati u bazi i lokalni zapisi. */
  slug: 'block-escape',
  name: 'Block Escape',
  description: 'Izvedi sve blokove kroz vrata njihove boje. 100 nivoa na putu od vrta do svemira.',
  accent: 'linear-gradient(135deg, #2b94ac 0%, #1d5f7a 100%)',
  logo,
  /** Rang-lista po nivou na kojem je igrač (RPC get_block_escape_leaderboard, migracija 0027). */
  leaderboard: levelLeaderboard,
  statsUnit: ['nivo', 'nivoa', 'nivoa'], // rezultat se upisuje po riješenom nivou
  /** Značke (docs/plan-dostignuca.md §6): obje računa baza iz block_escape_progress, i stari napredak. */
  achievements: [
    {
      id: 'block-escape.nivoi',
      name: 'Putnik',
      icon: 'mapa',
      description: 'riješeni nivoi na putu od vrta do svemira',
      goal: '{n} {w}',
      words: ['riješen nivo', 'riješena nivoa', 'riješenih nivoa'],
    },
    {
      id: 'block-escape.zvijezde',
      name: 'Zvjezdano nebo',
      icon: 'zvijezda',
      description: 'zvjezdice sa svih nivoa',
      goal: '{n} {w}',
      words: ['zvjezdica', 'zvjezdice', 'zvjezdica'],
    },
  ],
  mount(container, ctx) {
    const app = new BlockEscapeApp(container, ctx);
    return () => app.destroy();
  },
};
