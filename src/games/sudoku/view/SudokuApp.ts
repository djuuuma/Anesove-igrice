/** Sudoku u launcheru: spisak nivoa ↔ partija, napredak na uređaju i na nalogu, rezultat za statistiku. */
import { supabase } from '../../../lib/supabase';
import type { GameContext } from '../../types';
import { NIVOI } from '../levels/nivoi';
import { otvoren, prviNerijesen, ukupnoZvjezdica, upisiRezultat, type Napredak } from '../logic/napredak';
import { zapoceta } from '../logic/partija';
import { Uskladjivanje } from '../logic/uskladjivanje';
import { uskladiNapredak } from '../net/napredak';
import { sacuvajNapredak, sacuvajPartije, ucitajNapredak, ucitajPartije, type Partije } from '../sacuvano';
import { Zvuk } from '../zvuk';
import { Igra } from './Igra';
import { Nivoi } from './Nivoi';

export class SudokuApp {
  private readonly korijen = document.createElement('div');
  private readonly zvuk: Zvuk;
  private readonly nivoi: Nivoi;
  /** null = gost: napredak je samo na uređaju. */
  private readonly nalog: Uskladjivanje | null;
  private igra: Igra | null = null;
  private napredak: Napredak;
  private partije: Partije;

  constructor(container: HTMLElement, private readonly ctx: GameContext) {
    this.napredak = ucitajNapredak(ctx.playerId);
    this.partije = ucitajPartije(ctx.playerId);
    this.zvuk = new Zvuk(ctx.soundOn);
    this.korijen.className = 'su';
    this.nivoi = new Nivoi((n) => { this.zvuk.probudi(); this.otvori(n); });
    this.korijen.append(this.nivoi.el);
    container.append(this.korijen);
    this.spisak();
    const sb = supabase, igrac = ctx.playerId;
    this.nalog = sb && igrac
      ? new Uskladjivanje({
          posalji: (n) => uskladiNapredak(sb, igrac, n),
          procitaj: () => this.napredak,
          upisi: (n) => this.stigloSNaloga(n),
        })
      : null;
    window.addEventListener('online', this.uskladi);
    this.uskladi();
  }

  unisti() {
    this.nalog?.ugasi();
    window.removeEventListener('online', this.uskladi);
    this.igra?.unisti();
    this.nivoi.unisti();
    this.zvuk.ugasi();
    this.korijen.remove();
  }

  // ---------- napredak na nalogu ----------
  private uskladi = () => { void this.nalog?.pokreni(); };

  /** `n` je već spojen s napretkom na uređaju. Započete partije ostaju, i kad je taj nivo riješen na drugom uređaju. */
  private stigloSNaloga(n: Napredak) {
    this.napredak = n;
    sacuvajNapredak(this.ctx.playerId, n);
    if (!this.igra) this.nivoi.osvjezi(n, this.partije.zadnji);
    this.ctx.onProgressSaved(); // launcher provjeri značke
  }

  // ---------- ekrani ----------
  private spisak() {
    this.igra?.unisti();
    this.igra = null;
    this.nivoi.prikazi(this.napredak, this.partije.zadnji);
    this.nivoi.el.hidden = false;
  }

  private otvori(broj: number) {
    if (!otvoren(this.napredak, broj)) return;
    const nivo = NIVOI[broj - 1], partija = this.partije.nivoi[broj] ?? null;
    this.igra?.unisti();
    this.igra = new Igra({
      nivo,
      partija,
      uputa: broj === 1 && !partija && !this.napredak[1],
      zvuk: this.zvuk,
      vibriraj: (uzorak) => { if (this.ctx.vibrationOn) try { navigator.vibrate?.(uzorak); } catch { /* nije podržano */ } },
      sacuvaj: (p) => {
        const ima = zapoceta(p);
        if (ima) this.partije.nivoi[broj] = p;
        else delete this.partije.nivoi[broj];
        this.zapamtiZadnji(ima ? broj : null, broj);
      },
      rijesen: (r) => {
        this.napredak = upisiRezultat(this.napredak, broj, r);
        sacuvajNapredak(this.ctx.playerId, this.napredak);
        delete this.partije.nivoi[broj];
        this.zapamtiZadnji(null, broj);
        // svaki riješen sudoku je jedna „partija“; rezultat su sve zvjezdice do sada (gost: launcher ništa ne čuva)
        const ukupno = ukupnoZvjezdica(this.napredak);
        this.ctx.onGameOver({ score: ukupno, durationMs: r.ms });
        this.uskladi();
        const dalje = broj + 1, sljedeci = dalje <= NIVOI.length && !this.napredak[dalje] && otvoren(this.napredak, dalje) ? dalje : prviNerijesen(this.napredak);
        return { najbolje: this.napredak[broj]!, ukupno, sljedeci };
      },
      sviNivoi: () => this.spisak(),
      igraj: (n) => this.otvori(n),
    });
    this.nivoi.el.hidden = true;
    this.korijen.append(this.igra.el);
  }

  /** Dugme „Nastavi“ nudi zadnju igranu partiju; kad nje više nema, neku drugu započetu. */
  private zapamtiZadnji(zadnji: number | null, broj: number) {
    if (zadnji !== null) this.partije.zadnji = zadnji;
    else if (this.partije.zadnji === broj) this.partije.zadnji = NIVOI.find((n) => this.partije.nivoi[n.broj])?.broj ?? null;
    sacuvajPartije(this.ctx.playerId, this.partije);
  }
}
