import type { GameContext } from '../../types';
import { HEART, SUIT } from '../logic/spider/cards';
import { savedGame } from '../savedRun';
import { suitSvg } from './cardView';
import { KLASICNI, MODES, SPIDER, SPIDER_2, TRI_KARTE, type ModeId } from './modes';
import { lastModeKey, readBest, readItem } from './storage';

const suitArt = (suits: number[]) =>
  suits.map((s) => `<i class="${s % 2 ? 'sol-black' : 'sol-red'}">${suitSvg(s)}</i>`).join('');

/** Znakovi na kartici moda: četiri boje, lepeza od tri karte, jedna ili dvije boje. */
const ART: Record<ModeId, string> = {
  [KLASICNI]: suitArt([0, 1, 2, 3]),
  [TRI_KARTE]: `<span class="sol-mode-fan">${suitArt([0, 1, 2])}</span>`,
  [SPIDER]: suitArt([SUIT, SUIT, SUIT, SUIT]),
  [SPIDER_2]: suitArt([SUIT, HEART, SUIT, HEART]),
};

/** „Izaberi igru“. Vraća funkciju za gašenje. */
export function showModeMenu(
  container: HTMLElement,
  ctx: GameContext,
  onPick: (mode: ModeId) => void,
): () => void {
  const last = readItem(lastModeKey(ctx.playerId));
  const root = document.createElement('div');
  root.className = 'sol sol-menu';
  root.innerHTML = `
    <h2>Izaberi igru</h2>
    <div class="sol-modes">
    ${MODES.map(({ id, name, about }) => {
      const saved = savedGame(id, ctx.playerId);
      const best = readBest(id, ctx);
      return `
        <button type="button" class="sol-mode${id === last ? ' sol-mode-last' : ''}" data-mode="${id}">
          <span class="sol-mode-art" aria-hidden="true">${ART[id]}</span>
          <span class="sol-mode-name">${name}</span>
          <span class="sol-mode-about">${about}</span>
          <span class="sol-mode-row">
            <span class="sol-mode-info"><span>Rekord ${best || '—'}</span>${saved?.stage ? `<span>Etapa ${saved.stage}</span>` : ''}</span>
            <b>${saved ? 'Nastavi' : 'Igraj'}</b>
          </span>
        </button>`;
    }).join('')}
    </div>`;
  root.addEventListener('click', (e) => {
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-mode]')?.dataset.mode;
    const mode = MODES.find((m) => m.id === id);
    if (mode) onPick(mode.id);
  });
  container.appendChild(root);
  return () => root.remove();
}
