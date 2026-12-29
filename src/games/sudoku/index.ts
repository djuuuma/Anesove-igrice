import type { GameModule } from '../types';
import { rangLista } from './net/rang';
import { hasSavedRun } from './sacuvano';
import { SudokuApp } from './view/SudokuApp';
import './sudoku.css';
import logo from './logo.svg';

export const sudoku: GameModule = {
  /** Ne mijenjati: na njega su vezani adresa, rezultati u bazi i lokalni zapisi. */
  slug: 'sudoku',
  name: 'Sudoku',
  description: 'Klasični sudoku: 20 nivoa od najlakšeg do majstorskog, svi rješivi bez pogađanja.',
  accent: 'linear-gradient(135deg, #2458b8 0%, #33264f 100%)',
  logo,
  /** Rang-lista po zvjezdicama, pa kraćem vremenu (RPC get_sudoku_leaderboard, migracija 0052). */
  leaderboard: rangLista,
  hasSavedRun,
  /** Značke (docs/plan-dostignuca.md §6): sve tri računa baza iz sudoku_napredak, i stari napredak. */
  achievements: [
    {
      id: 'sudoku.nivoi',
      name: 'Kutija po kutija',
      icon: 'tabla',
      description: 'riješeni nivoi od lakog do majstorskog',
      goal: '{n} {w}',
      words: ['riješen nivo', 'riješena nivoa', 'riješenih nivoa'],
    },
    {
      id: 'sudoku.zvjezdice',
      name: 'Zvjezdani red',
      icon: 'zvijezda',
      description: 'zvjezdice sa svih nivoa',
      goal: '{n} {w}',
      words: ['zvjezdica', 'zvjezdice', 'zvjezdica'],
    },
    {
      id: 'sudoku.podvig',
      name: 'Bez gumice',
      icon: 'olovka',
      description: 'čisto riješen zadnji nivo',
      goal: 'riješi nivo 20 bez greške i savjeta',
    },
  ],
  mount(container, ctx) {
    const app = new SudokuApp(container, ctx);
    return () => app.unisti();
  },
};
