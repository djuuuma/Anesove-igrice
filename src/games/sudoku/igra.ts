import type { GameContext } from '../types';
import { SudokuApp } from './view/SudokuApp';
import './sudoku.css';

/** Sve što se učita tek kad se igra otvori (`lib/lijeno.ts`); početni ekran uvozi samo `index.ts`. */
export function pokreni(container: HTMLElement, ctx: GameContext): () => void {
  const app = new SudokuApp(container, ctx);
  return () => app.unisti();
}
