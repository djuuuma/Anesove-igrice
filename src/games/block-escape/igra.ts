import type { GameContext } from '../types';
import { BlockEscapeApp } from './view/BlockEscapeApp';
import './block-escape.css';

/** Sve što se učita tek kad se igra otvori (`lib/lijeno.ts`); početni ekran uvozi samo `index.ts`. */
export function pokreni(container: HTMLElement, ctx: GameContext): () => void {
  const app = new BlockEscapeApp(container, ctx);
  return () => app.destroy();
}
