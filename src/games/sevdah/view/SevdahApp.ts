/** Sevdah u launcheru: ekrani, čuvanje, bodovi, napredak na uređaju i na nalogu. */
import { supabase } from '../../../lib/supabase';
import type { GameContext } from '../../types';
import { citajVez, type Merak } from '../logic/merak';
import { isti, ukupno, upisi, type Napredak } from '../logic/napredak';
import { razvij, type Izvedba } from '../logic/pjesma';
import { Uskladjivanje } from '../logic/uskladjivanje';
import { uskladiNapredak } from '../net/napredak';
import { PJESME } from '../pjesme';
import { sacuvajNapredak, sacuvajSlusalice, sacuvajUgodno, ucitajNapredak, ucitajSlusalice, ucitajUgodno } from '../sacuvano';
import { Izvodjac } from '../zvuk/izvodjac';
import { Mikrofon } from '../zvuk/mikrofon';
import { damast, NASLOV, TEKST } from './izgled';
import { Kraj } from './Kraj';
import { Pjevanje } from './Pjevanje';
import { Spisak } from './Spisak';

/** Merak od kojeg je pjesma otpjevana „bez daha“ (podvig `sevdah.bez-daha`). */
const BEZ_DAHA = 980;

interface Ekran { readonly el: HTMLElement; mjere(): void; unisti(): void; fokus?(): void }

export class SevdahApp {
  private readonly el = document.createElement('div');
  private readonly podloga = document.createElement('canvas');
  private readonly izvodjac: Izvodjac;
  private readonly mikrofon = new Mikrofon();
  private readonly nalog: Uskladjivanje | null;
  private readonly izvedbe = PJESME.map(razvij);
  private readonly gleda: ResizeObserver;
  private ekran: Ekran | null = null;
  private napredak: Napredak;
  private velicina = '';
  private ugasena = false;

  constructor(korijen: HTMLElement, private readonly ctx: GameContext) {
    this.napredak = ucitajNapredak(ctx.playerId);
    this.izvodjac = new Izvodjac(ctx.soundOn);
    this.el.className = 'sv';
    this.podloga.className = 'sv-podloga';
    this.el.append(this.podloga);
    korijen.append(this.el);
    this.pjesme();
    this.gleda = new ResizeObserver(() => this.mjere());
    this.gleda.observe(this.el);
    // slova na platnu se crtaju tek kad stignu
    void Promise.all([document.fonts.load(`400 31px ${NASLOV}`, 'aš'), document.fonts.load(`700 18px ${TEKST}`, 'ah')]).then(() => { if (!this.ugasena) this.ekran?.mjere(); }, () => {});
    const sb = supabase, igrac = ctx.playerId;
    this.nalog = sb && igrac
      ? new Uskladjivanje({ posalji: (n) => uskladiNapredak(sb, igrac, n), procitaj: () => this.napredak, upisi: (n) => this.stigloSNaloga(n) })
      : null;
    window.addEventListener('online', this.uskladi);
    this.uskladi();
  }

  unisti() {
    this.ugasena = true;
    this.nalog?.ugasi();
    window.removeEventListener('online', this.uskladi);
    this.gleda.disconnect();
    this.ekran?.unisti();
    this.mikrofon.zatvori();
    this.izvodjac.unisti();
    this.el.remove();
  }

  private mjere() {
    const w = this.el.clientWidth, h = this.el.clientHeight, v = `${w} ${h}`;
    if (!w || !h || v === this.velicina) return;
    this.velicina = v;
    damast(this.podloga, w, h);
    this.ekran?.mjere();
  }

  // ---------- napredak ----------
  private uskladi = () => { void this.nalog?.pokreni(); };
  private stigloSNaloga(n: Napredak) {
    if (!isti(n, this.napredak)) {
      this.napredak = n;
      sacuvajNapredak(this.ctx.playerId, n);
      if (this.ekran instanceof Spisak) this.ekran.prikazi(n);
    }
    this.ctx.onProgressSaved(); // launcher provjeri značke
  }

  // ---------- ekrani ----------
  private otvori<E extends Ekran>(e: E): E {
    const prvi = !this.ekran;
    this.ekran?.unisti();
    this.ekran = e;
    this.el.append(e.el);
    if (!prvi) { e.mjere(); e.fokus?.(); }
    return e;
  }

  private pjesme = () => {
    this.otvori(new Spisak(this.izvedbe, this.pjevaj)).prikazi(this.napredak);
    this.mikrofon.zatvori(); // na spisku telefon ne smije pokazivati da se sluša
  };

  private pjevaj = (iz: Izvedba) => {
    this.otvori(new Pjevanje({
      pjesma: iz.pjesma, izvodjac: this.izvodjac, mikrofon: this.mikrofon, najbolje: this.napredak[iz.pjesma.id]?.merak ?? 0,
      slusalice: ucitajSlusalice(this.ctx.playerId), ugodno: ucitajUgodno(this.ctx.playerId),
      promijeniSlusalice: (da) => sacuvajSlusalice(this.ctx.playerId, da),
      promijeniUgodno: (p) => sacuvajUgodno(this.ctx.playerId, p),
      gotovo: (otpjevano, merak, ms) => this.gotovo(otpjevano, merak, ms),
      pjesme: this.pjesme,
    }));
  };

  private gotovo(iz: Izvedba, m: Merak, durationMs: number) {
    const { id } = iz.pjesma, merak = m.promila(), vez = m.uVez(), prije = this.napredak[id]?.merak ?? 0, n = upisi(this.napredak, id, merak, vez);
    if (n !== this.napredak) {
      this.napredak = n;
      sacuvajNapredak(this.ctx.playerId, n);
      this.uskladi();
    }
    if (merak >= BEZ_DAHA) this.ctx.onAchievement('sevdah.bez-daha');
    // rekord igre je zbir najboljih meraka svih pjesama
    const score = ukupno(n, PJESME);
    if (score) this.ctx.onGameOver({ score, durationMs });
    this.otvori(new Kraj({ iz, merak, prije, dobro: citajVez(vez, 0), opet: () => this.pjevaj(iz), pjesme: this.pjesme }));
  }
}
