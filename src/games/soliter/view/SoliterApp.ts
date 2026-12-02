import type { GameContext } from '../../types';
import { KlasicniTable } from './klasicni';
import { showModeMenu } from './modeMenu';
import { KLASICNI, type ModeId } from './modes';
import { SpiderTable } from './spider';
import { lastModeKey, writeItem } from './storage';

/** Prikazuje izbor moda ili jednu partiju. Svaki mod čuva svoju nedovršenu partiju. */
export class SoliterApp {
  private close: () => void = () => {};

  constructor(
    private container: HTMLElement,
    private ctx: GameContext,
  ) {
    this.showMenu();
  }

  destroy() {
    this.close();
    this.close = () => {};
  }

  private showMenu = () => {
    this.destroy();
    this.ctx.onModeChange(null);
    this.close = showModeMenu(this.container, this.ctx, (mode) => this.open(mode));
  };

  private open(mode: ModeId) {
    this.destroy();
    writeItem(lastModeKey(this.ctx.playerId), mode);
    this.ctx.onModeChange(mode);
    const Table = mode === KLASICNI ? KlasicniTable : SpiderTable;
    const table = new Table(this.container, this.ctx, this.showMenu);
    this.close = () => table.destroy();
    table.start();
  }
}
