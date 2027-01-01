/** Ne ljuti se u launcheru: ekrani i čuvanje. */
import { supabase } from '../../lib/supabase';
import type { GameContext } from '../types';
import { bezKoda, izAdrese } from './logic/poziv';
import { igraju, jeCovjek, jeSam, naDaljinu, zaStolom, type Sastav } from './logic/sastav';
import { novaPartija, type Stanje } from './logic/stanje';
import { STRANE, type Strana } from './logic/table';
import { jeIgrac, ljudi, pocetnoStanje, sazetak } from './logic/uzivo';
import { Api } from './net/api';
import type { Veza } from './net/veza';
import { sacuvajPartiju, sacuvajPostavke, ucitajPartiju, ucitajPostavke, type Postavke } from './sacuvano';
import { Kraj } from './view/Kraj';
import { list } from './view/list';
import { VISINA } from './view/Ploca';
import { Pocetak } from './view/Pocetak';
import { Stol } from './view/Stol';
import { Uzivo, type Ulaz } from './view/Uzivo';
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
  /** Igra uživo traži nalog. */
  private readonly api: Api | null;

  constructor(kamo: HTMLElement, private readonly ctx: GameContext) {
    this.postavke = ucitajPostavke(ctx.playerId);
    this.zvuk = new Zvuk(ctx.soundOn);
    this.api = supabase && ctx.playerId ? new Api(supabase) : null;
    this.korijen.className = 'nlj';
    this.korijen.addEventListener('pointerdown', this.dodir);
    kamo.append(this.korijen);
    this.velicina = new ResizeObserver(this.mjere);
    this.velicina.observe(this.korijen);
    this.mjere();
    const kod = izAdrese(location.search);
    if (kod && this.api) {
      history.replaceState(history.state, '', bezKoda(location.href));
      this.uzivo({ kod });
    } else this.pocetak();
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

  private pocetak = () => {
    const ekran = new Pocetak(this.postavke, {
      zapoceta: ucitajPartiju(this.ctx.playerId) !== null,
      promjena: (p) => this.pamti(p),
      nova: () => this.nova(),
      nastavi: () => {
        const z = ucitajPartiju(this.ctx.playerId);
        if (z) this.igraj(z.stanje, z.sastav);
        else this.nova();
      },
      uzivo: this.api && (() => this.uzivo(null)),
    });
    this.otvori(ekran);
    // ko je slučajno izašao iz aplikacije, odmah vidi da ga partija čeka
    this.api?.moja().then((p) => { if (p?.soba.status === 'igra') ekran.ceka(); }, () => { /* bez veze se igra kao i inače */ });
  };

  private uzivo(ulaz: Ulaz) {
    this.otvori(new Uzivo({ api: this.api!, igrac: this.ctx.playerId!, postavke: this.postavke, ulaz, nazad: this.pocetak, igraj: (v) => this.igrajUzivo(v) }));
  }

  private igrajUzivo(veza: Veza) {
    const { soba } = veza, api = this.api!, ja = STRANE.find((s) => { const m = soba.mjesta[s]; return jeIgrac(m) && m.id === this.ctx.playerId; });
    if (ja === undefined) return veza.ugasi();
    const kolege = naDaljinu(soba.mjesta, ja);
    const izadji = () => {
      void api.izadji(soba.id).catch((e: unknown) => console.warn('Ne ljuti se, izlazak iz partije:', e));
      this.pocetak();
    };
    this.otvori(new Stol({
      stanje: pocetnoStanje(soba),
      ljudi: kolege,
      zvuk: this.zvuk,
      vibriraj: this.vibriraj,
      sacuvaj: () => {},
      meni: () => list(this.korijen, 'Izaći iz partije?', '<p>Umjesto tebe će igrati računar. Dok partija traje, možeš se vratiti.</p>', [{ tekst: 'Ostajem' }, { tekst: 'Izađi', klik: izadji }]),
      kraj: (st, pobjednik) => {
        void this.javiKraj(veza);
        if (pobjednik === ja) this.zvuk.pobjeda();
        else this.zvuk.poraz();
        this.otvori(new Kraj(st, kolege, 0, () => this.uzivo({ opet: soba.id }), this.pocetak));
      },
      uzivo: {
        veza, ja, igraci: ljudi(soba.mjesta),
        prekid: () => {
          this.pocetak();
          list(this.korijen, 'Partija je stala', '<p>Predugo niko nije igrao.</p>', [{ tekst: 'U redu' }]);
        },
      },
    }));
  }

  /** Sažetak ide u bazu (pobjede i značke); bez interneta se proba još koji put. */
  private async javiKraj({ soba, upisi }: Veza) {
    const s = sazetak(soba, upisi);
    for (let n = 0; n < 5; n++) {
      try {
        await this.api!.kraj(soba.id, s);
        return this.ctx.onProgressSaved();
      } catch (e) {
        console.warn('Ne ljuti se, kraj partije:', e);
        await new Promise((r) => setTimeout(r, 3000 * (n + 1)));
      }
    }
  }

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
