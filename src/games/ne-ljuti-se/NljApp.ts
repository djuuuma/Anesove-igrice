/** Ne ljuti se u launcheru: ekrani i čuvanje. */
import type { GameContext } from '../types';
import { igraju, jeCovjek, jeSam, zaStolom, type Sastav } from './logic/sastav';
import { novaPartija, type Stanje } from './logic/stanje';
import type { Strana } from './logic/table';
import { sacuvajPartiju, sacuvajPostavke, ucitajPartiju, ucitajPostavke, type Postavke } from './sacuvano';
import { Kraj } from './view/Kraj';
import { VISINA } from './view/Ploca';
import { Pocetak } from './view/Pocetak';
import { Stol } from './view/Stol';
import { Zvuk } from './zvuk';

interface Ekran {
  readonly el: HTMLElement;
  mjere?(c: number): void;
  unisti(): void;
}

/** Ispod ove visine je donji dio zbijen. */
const NISKO = 660;

export class NljApp {
  private readonly korijen = document.createElement('div');
  private readonly zvuk: Zvuk;
  private readonly velicina: ResizeObserver;
  private postavke: Postavke;
  private ekran: Ekran | null = null;
  private c = 40;

  constructor(kamo: HTMLElement, private readonly ctx: GameContext) {
    this.postavke = ucitajPostavke(ctx.playerId);
    this.zvuk = new Zvuk(ctx.soundOn);
    this.korijen.className = 'nlj';
    this.korijen.addEventListener('pointerdown', this.dodir);
    kamo.append(this.korijen);
    this.velicina = new ResizeObserver(this.mjere);
    this.velicina.observe(this.korijen);
    this.mjere();
    this.pocetak();
  }

  unisti() {
    this.velicina.disconnect();
    this.ekran?.unisti();
    this.zvuk.ugasi();
    this.korijen.remove();
  }

  private dodir = () => this.zvuk.probudi();
  private vibriraj = (ms: number) => { if (this.ctx.vibrationOn) try { navigator.vibrate?.(ms); } catch { /* nije podržano */ } };

  /** Tabla ide preko cijele širine, a ispod nje mora ostati mjesta za kocku i dugme. */
  private mjere = () => {
    const w = this.korijen.clientWidth, h = this.korijen.clientHeight, nisko = h < NISKO;
    if (!w || !h) return;
    this.c = Math.floor(Math.min(w / 9, (h - (nisko ? 112 : 172)) / VISINA) * 100) / 100;
    this.korijen.style.setProperty('--c', `${this.c}px`);
    this.korijen.classList.toggle('nlj-nisko', nisko);
    this.ekran?.mjere?.(this.c);
  };

  private otvori(ekran: Ekran) {
    this.ekran?.unisti();
    this.ekran = ekran;
    this.korijen.append(ekran.el);
    ekran.mjere?.(this.c);
  }

  private pocetak = () => this.otvori(new Pocetak(this.postavke, {
    zapoceta: ucitajPartiju(this.ctx.playerId) !== null,
    promjena: (p) => this.pamti(p),
    nova: () => this.nova(),
    nastavi: () => {
      const z = ucitajPartiju(this.ctx.playerId);
      if (z) this.igraj(z.stanje, z.sastav);
      else this.nova();
    },
  }));

  private pamti(p: Postavke) {
    this.postavke = p;
    sacuvajPostavke(this.ctx.playerId, p);
  }

  private nova = ({ tabla, cilj, kutija, sastav }: Pick<Postavke, 'tabla' | 'cilj' | 'kutija' | 'sastav'> = this.postavke) => {
    this.igraj(novaPartija({ tabla, cilj, kutija, igraju: igraju(sastav), seed: Math.floor(Math.random() * 2 ** 31) }), sastav);
  };

  private igraj(stanje: Stanje, sastav: Sastav) {
    this.otvori(new Stol({
      stanje,
      ljudi: zaStolom(sastav),
      zvuk: this.zvuk,
      vibriraj: this.vibriraj,
      sacuvaj: (st) => sacuvajPartiju(this.ctx.playerId, st && { stanje: st, sastav }),
      kraj: (st, pobjednik) => this.kraj(st, sastav, pobjednik),
      meni: this.pocetak,
    }));
  }

  private kraj(st: Stanje, sastav: Sastav, pobjednik: Strana) {
    const covjek = jeCovjek(sastav, pobjednik), sam = jeSam(sastav) && covjek;
    if (sam) this.pamti({ ...this.postavke, pobjede: this.postavke.pobjede + 1 });
    if (covjek) this.zvuk.pobjeda();
    else this.zvuk.poraz();
    this.otvori(new Kraj(st, zaStolom(sastav), sam ? this.postavke.pobjede : 0, () => this.nova({ ...st, sastav }), this.pocetak));
  }
}
