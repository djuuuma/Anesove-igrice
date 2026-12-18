import type { GameContext } from '../../types';
import { reducedMotion } from './GameTable';
import { playIntro } from './intro';
import { KlasicniTable } from './klasicni';
import { showModeMenu } from './modeMenu';
import { isKlasicni, type ModeId } from './modes';
import { SoliterSound } from './sounds';
import { SpiderTable } from './spider';
import { lastModeKey, writeItem } from './storage';

/** Prikazuje izbor moda ili jednu partiju. Svaki mod čuva svoju nedovršenu partiju. */
export class SoliterApp {
  private close: () => void = () => {};
  /** Okvir svih ekrana igre; uvod leži preko njega. */
  private host: HTMLDivElement;
  private stopIntro: () => void = () => {};

  constructor(
    container: HTMLElement,
    private ctx: GameContext,
  ) {
    this.host = document.createElement('div');
    this.host.className = 'sol-host';
    container.appendChild(this.host);
    this.showMenu();
    if (!reducedMotion()) {
      const sound = new SoliterSound(ctx.soundOn);
      const stop = playIntro(this.host, sound);
      this.stopIntro = () => {
        stop();
        sound.destroy();
      };
    }
  }

  destroy() {
    this.closeScreen();
    this.stopIntro();
    this.host.remove();
  }

  private closeScreen() {
    this.close();
    this.close = () => {};
  }

  private showMenu = () => {
    this.closeScreen();
    this.ctx.onModeChange(null);
    this.close = showModeMenu(this.host, this.ctx, (mode) => this.open(mode));
  };

  private open(mode: ModeId) {
    this.closeScreen();
    writeItem(lastModeKey(this.ctx.playerId), mode);
    this.ctx.onModeChange(mode);
    const table = isKlasicni(mode)
      ? new KlasicniTable(this.host, this.ctx, this.showMenu, mode)
      : new SpiderTable(this.host, this.ctx, this.showMenu, mode);
    this.close = () => table.destroy();
    table.start();
  }
}
