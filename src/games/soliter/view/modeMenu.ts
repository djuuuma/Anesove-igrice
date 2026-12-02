import type { GameContext } from '../../types';
import { parseRun } from '../logic/run';
import { SUIT } from '../logic/spider/cards';
import { parseSpider } from '../logic/spider/series';
import { suitSvg } from './cardView';
import { KLASICNI, MODES, SPIDER, type ModeId } from './modes';
import { lastModeKey, readBest, readItem, runKey } from './storage';

/** Znakovi na kartici moda: četiri boje ili samo jedna. */
const ART: Record<ModeId, string> = {
  [KLASICNI]: [0, 1, 2, 3].map((s) => `<i class="${s % 2 ? 'sol-black' : 'sol-red'}">${suitSvg(s)}</i>`).join(''),
  [SPIDER]: `<i class="sol-black">${suitSvg(SUIT)}</i>`.repeat(4),
};

/** Ima li sačuvane partije, i u kojoj je etapi (samo Spider). */
function savedGame(mode: ModeId, playerId: string | null): { stage?: number } | null {
  const raw = readItem(runKey(mode, playerId));
  if (mode === KLASICNI) return parseRun(raw) ? {} : null;
  const saved = parseSpider(raw);
  return saved ? { stage: saved.run.won.length + 1 } : null;
}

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
    }).join('')}`;
  root.addEventListener('click', (e) => {
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-mode]')?.dataset.mode;
    const mode = MODES.find((m) => m.id === id);
    if (mode) onPick(mode.id);
  });
  container.appendChild(root);
  return () => root.remove();
}
