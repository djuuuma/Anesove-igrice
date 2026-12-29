import type { GameContext } from '../types';
import { SoliterApp } from './view/SoliterApp';
import './soliter.css';

/** Sve što se učita tek kad se igra otvori (`lib/lijeno.ts`); početni ekran uvozi samo `index.ts`. */
export function pokreni(container: HTMLElement, ctx: GameContext): () => void {
  const app = new SoliterApp(container, ctx);
  return () => app.destroy();
}
