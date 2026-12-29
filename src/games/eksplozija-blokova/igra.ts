import type { GameContext } from '../types';
import { SloziApp } from './view/SloziApp';
import './slozi.css';

/** Sve što se učita tek kad se igra otvori (`lib/lijeno.ts`); početni ekran uvozi samo `index.ts`. */
export function pokreni(container: HTMLElement, ctx: GameContext): () => void {
  const app = new SloziApp(container, ctx);
  return () => app.destroy();
}
