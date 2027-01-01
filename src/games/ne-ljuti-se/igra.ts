import type { GameContext } from '../types';
import { NljApp } from './NljApp';
import './ne-ljuti-se.css';

/** Sve što se učita tek kad se igra otvori (`lib/lijeno.ts`); početni ekran uvozi samo `index.ts`. */
export function pokreni(container: HTMLElement, ctx: GameContext): () => void {
  const app = new NljApp(container, ctx);
  return () => app.unisti();
}
