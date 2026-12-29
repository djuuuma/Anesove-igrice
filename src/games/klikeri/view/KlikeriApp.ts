/** Klikeri u launcheru: ekrani, čuvanje, bodovi, napredak na uređaju i na nalogu. */
import { supabase } from '../../../lib/supabase';
import type { GameContext } from '../../types';
import { IZAZOVI } from '../levels/izazovi';
import { bodoviPobjede, poslijePartije, PRAZNA } from '../logic/bodovi';
import { otvoren, pobjedaTekst, prviNerijesen, ukupnoZvjezdica, udaracTekst, upisiNivo, upisiPobjedu, type Napredak } from '../logic/napredak';
import { CILJ, novaPartija, type Partija, type Strana } from '../logic/partija';
import type { Tezina } from '../logic/protivnik';
import type { Zvjezdice } from '../logic/izazov';
import { Uskladjivanje } from '../logic/uskladjivanje';
import { uskladiNapredak } from '../net/napredak';
import { sacuvajNapredak, sacuvajPartiju, sacuvajPostavke, ucitajNapredak, ucitajPartiju, ucitajPostavke, type Postavke } from '../sacuvano';
import { uKesi, VRSTE } from '../vrste';
import { Zvuk } from '../zvuk';
import '../klikeri.css';
import { Izazov } from './Izazov';
import { broj, zvjezdiceSvg } from './izgled';
import { Kesa } from './Kesa';
import { Krug } from './Krug';
import { Meni, type Izbor } from './Meni';
import { panel, type SadrzajPanela } from './panel';
import { Platno } from './Platno';
import { Spisak } from './Spisak';

const KRUG_ID = 'klikeri', IZAZOVI_ID = 'klikeri-izazovi';

interface Ekran {
  readonly el: HTMLElement;
  /** Ekran je promijenio veličinu; platno se odmah poslije crta. */
  mjere?(): void;
  unisti(): void;
}

/** Vrijeme igranja; dok je aplikacija u pozadini ne teče. */
class Stoperica {
  private od = performance.now();
  constructor(private skupljeno = 0) { document.addEventListener('visibilitychange', this.vidljivo); }
  private vidljivo = () => { if (document.hidden) this.skupljeno = this.ms(true); this.od = performance.now(); };
  ms(kraj = false) { return this.skupljeno + (document.hidden && !kraj ? 0 : performance.now() - this.od); }
  ugasi() { document.removeEventListener('visibilitychange', this.vidljivo); }
}

export class KlikeriApp {
  private readonly platno: Platno;
  private readonly zvuk: Zvuk;
  private readonly nalog: Uskladjivanje | null;
  private ekran: Ekran | null = null;
  private meni: Meni | null = null;
  private sat: Stoperica | null = null;
  private napredak: Napredak;
  private postavke: Postavke;
  /** Naizmjenično: ko je počeo prošlu partiju, sljedeću počinje drugi. */
  private prvi: Strana = 0;

  constructor(private readonly korijen: HTMLElement, private readonly ctx: GameContext) {
    this.napredak = ucitajNapredak(ctx.playerId);
    this.postavke = ucitajPostavke(ctx.playerId);
    if (!this.imam().includes(this.postavke.izabran)) this.postavke.izabran = 0;
    this.zvuk = new Zvuk(ctx.soundOn);
    korijen.innerHTML = '';
    this.platno = new Platno((m) => {
      korijen.style.setProperty('--k', String(m.k));
      this.ekran?.mjere?.();
    });
    korijen.append(this.platno.el);
    korijen.addEventListener('pointerdown', this.dodir);
    this.otvoriMeni();
    const sb = supabase, igrac = ctx.playerId;
    this.nalog = sb && igrac
      ? new Uskladjivanje({ posalji: (n) => uskladiNapredak(sb, igrac, n), procitaj: () => this.napredak, upisi: (n) => this.stigloSNaloga(n) })
      : null;
    window.addEventListener('online', this.uskladi);
    this.uskladi();
  }

  unisti() {
    this.nalog?.ugasi();
    window.removeEventListener('online', this.uskladi);
    this.ekran?.unisti();
    this.sat?.ugasi();
    this.platno.unisti();
    this.zvuk.ugasi();
    this.korijen.removeEventListener('pointerdown', this.dodir);
  }

  private dodir = () => this.zvuk.probudi();
  private vibriraj = (ms: number) => { if (this.ctx.vibrationOn) try { navigator.vibrate?.(ms); } catch { /* nije podržano */ } };
  private imam = () => uKesi(this.napredak.pobjede, ukupnoZvjezdica(this.napredak));

  // ---------- napredak ----------
  private uskladi = () => { void this.nalog?.pokreni(); };

  private stigloSNaloga(n: Napredak) {
    this.napredak = n;
    sacuvajNapredak(this.ctx.playerId, n);
    if (this.meni) this.osvjeziMeni();
    this.ctx.onProgressSaved(); // launcher provjeri značke
  }

  /** Upiši napredak i vrati vrstu koja je time stigla u kesu. */
  private upisi(n: Napredak): number | undefined {
    const prije = this.imam();
    this.napredak = n;
    sacuvajNapredak(this.ctx.playerId, n);
    return this.imam().filter((v) => !prije.includes(v)).at(-1);
  }

  // ---------- ekrani ----------
  private otvori(ekran: Ekran, mod: string | null) {
    this.korijen.append(ekran.el);
    this.ekran = ekran;
    this.ctx.onModeChange(mod);
  }
  private zatvori() {
    this.ekran?.unisti();
    this.ekran = this.meni = null;
    this.sat?.ugasi();
    this.sat = null;
  }

  private osvjeziMeni() { this.meni?.prikazi(this.postavke, this.napredak, ucitajPartiju(this.ctx.playerId)?.partija.rezultat ?? null); }

  private otvoriMeni = () => {
    this.zatvori();
    this.meni = new Meni(this.platno, (sta) => this.izabrano(sta), (t) => this.promijeniTezinu(t));
    this.otvori(this.meni, null);
    this.osvjeziMeni();
  };

  private promijeniTezinu(tezina: Tezina) {
    if (tezina === this.postavke.tezina) return;
    // započeta partija ima svoju težinu: druga težina znači novu partiju, pa se pita
    if (ucitajPartiju(this.ctx.playerId)) return this.pitajZaNovu(tezina);
    this.postavke.tezina = tezina;
    this.pamti();
    this.osvjeziMeni();
  }

  /** Nova partija briše započetu, a time i niz pobjeda. */
  private pitajZaNovu(tezina: Tezina) {
    const n = this.postavke.serija.pobjeda;
    this.meni?.el.append(panel({
      naslov: 'Nova partija?',
      html: `<p>Druga težina znači novu partiju. Započeta se briše${n ? `, a niz (${pobjedaTekst(n)}) se prekida` : ''}.</p>`,
      glavno: { tekst: 'Počni novu', klik: () => { this.postavke = { ...this.postavke, tezina, serija: PRAZNA }; this.pamti(); sacuvajPartiju(this.ctx.playerId, null); this.novi(tezina); } },
      ostala: [{ tekst: 'Zadrži započetu', klik: () => this.osvjeziMeni() }],
    }));
  }

  private pamti() { sacuvajPostavke(this.ctx.playerId, this.postavke); }

  private izabrano(sta: Izbor) {
    if (sta === 'nastavi') {
      const z = ucitajPartiju(this.ctx.playerId);
      if (z) return this.igrajKrug(z.partija, z.tezina, z.ms);
      return this.novi(this.postavke.tezina);
    }
    if (sta === 'nova') return this.novi(this.postavke.tezina);
    if (sta === 'dva') return this.novi(null);
    if (sta === 'izazovi') return this.otvoriSpisak();
    this.zatvori();
    const kesa = new Kesa(this.platno, (v) => { this.postavke.izabran = v; this.pamti(); this.otvoriMeni(); }, this.otvoriMeni);
    this.otvori(kesa, null);
    kesa.prikazi(this.napredak, this.postavke.izabran);
  }

  // ---------- krug ----------
  private novi(tezina: Tezina | null) {
    const { izabran } = this.postavke, mijesano = VRSTE.map((_, i) => i).filter((i) => i !== izabran).sort(() => Math.random() - 0.5);
    const p = novaPartija(mijesano.slice(0, 9), izabran, mijesano[9]!, this.prvi);
    this.prvi = this.prvi === 0 ? 1 : 0;
    this.igrajKrug(p, tezina, 0);
  }

  private igrajKrug(p: Partija, tezina: Tezina | null, ms: number) {
    this.zatvori();
    const sat = (this.sat = new Stoperica(ms)), igrac = this.ctx.playerId;
    this.otvori(new Krug({
      platno: this.platno,
      zvuk: this.zvuk,
      vibriraj: this.vibriraj,
      partija: p,
      tezina,
      uputa: !p.udaraca && !this.napredak.pobjede && !Object.keys(this.napredak.nivoi).length,
      sacuvaj: (stanje) => { if (tezina) sacuvajPartiju(igrac, stanje.pobjednik === null ? { partija: stanje, tezina, ms: sat.ms() } : null); },
      kraj: (gotova) => (tezina ? this.krajProtivKomsije(gotova, tezina, sat.ms()) : this.krajDvoje(gotova)),
      meni: this.otvoriMeni,
    }), tezina ? KRUG_ID : null);
  }

  private krajDvoje(p: Partija): SadrzajPanela {
    return {
      naslov: `Pobjeđuje Igrač ${p.pobjednik === 1 ? 2 : 1}`,
      html: `<p class="kl-veliko">${p.rezultat[0]} : ${p.rezultat[1]}</p>`,
      glavno: { tekst: 'Nova partija', klik: () => this.novi(null) },
      ostala: [{ tekst: 'Meni', klik: this.otvoriMeni }],
    };
  }

  private krajProtivKomsije(p: Partija, tezina: Tezina, durationMs: number): SadrzajPanela & { novi?: number } {
    const prije = this.postavke.serija, pobjeda = p.pobjednik === 0, { serija, rezultat } = poslijePartije(prije, p, tezina);
    this.postavke.serija = serija;
    this.pamti();
    const novi = pobjeda ? this.upisi(upisiPobjedu(this.napredak)) : undefined;
    this.ctx.onGameOver({ score: rezultat, durationMs, mode: KRUG_ID });
    if (pobjeda && tezina === 'tesko' && p.najduzi[0] >= CILJ) this.ctx.onAchievement('klikeri.niz');
    if (pobjeda) this.uskladi();
    const redovi = pobjeda
      ? [`Partija: ${broj(bodoviPobjede(p, tezina))} bodova`, `Niz: ${pobjedaTekst(serija.pobjeda)}, ${broj(serija.bodovi)} bodova`]
      : prije.pobjeda ? [`Niz je stao na: ${pobjedaTekst(prije.pobjeda)}, ${broj(prije.bodovi)} bodova`] : ['Prvi do sedam pobjeđuje'];
    return {
      naslov: pobjeda ? 'Pobjeda!' : 'Komšija je bolji',
      html: `<p class="kl-veliko">${p.rezultat[0]} : ${p.rezultat[1]}</p>${redovi.map((r) => `<p>${r}</p>`).join('')}${this.uKesuJe(novi)}`,
      novi,
      glavno: { tekst: 'Nova partija', klik: () => this.novi(tezina) },
      ostala: [{ tekst: 'Meni', klik: this.otvoriMeni }],
    };
  }

  private uKesuJe(novi: number | undefined) { return novi === undefined ? '' : `<p class="kl-novi">Novo u kesi: ${VRSTE[novi]!.ime}</p>`; }

  // ---------- izazovi ----------
  private otvoriSpisak = () => {
    this.zatvori();
    const s = new Spisak((n) => this.igrajIzazov(n), this.otvoriMeni);
    this.otvori(s, IZAZOVI_ID);
    s.prikazi(this.napredak);
  };

  private uputa(n: number): string {
    const nivo = IZAZOVI[n - 1]!, prije = IZAZOVI.slice(0, n - 1);
    if (n === 1) return 'Izbij kliker iz kruga: povuci unazad i pusti';
    if (nivo.crni && !prije.some((x) => x.crni)) return 'Crni kliker mora ostati u krugu';
    if (!prije.some((x) => x.dvoriste === nivo.dvoriste)) return { skola: '', garaze: 'Od zida se kliker odbije', park: 'Trava jako usporava kliker', carsija: 'Nizbrdica vuče kliker kud pokazuju strelice' }[nivo.dvoriste];
    return `Tri zvjezdice za ${udaracTekst(nivo.par)}${nivo.crni ? ', crni ostaje' : ''}`;
  }

  private igrajIzazov(n: number) {
    const nivo = IZAZOVI[n - 1];
    if (!nivo || !otvoren(this.napredak, n)) return;
    this.zatvori();
    const sat = (this.sat = new Stoperica());
    this.otvori(new Izazov({
      platno: this.platno,
      zvuk: this.zvuk,
      vibriraj: this.vibriraj,
      broj: n,
      nivo,
      izabran: this.postavke.izabran,
      uputa: this.uputa(n),
      rijesen: (z, udaraca) => this.rijesen(n, z, udaraca, sat.ms()),
      ponovo: () => this.igrajIzazov(n),
      spisak: this.otvoriSpisak,
    }), IZAZOVI_ID);
  }

  private rijesen(n: number, z: Zvjezdice, udarci: number, durationMs: number): SadrzajPanela & { novi?: number } {
    const novi = this.upisi(upisiNivo(this.napredak, n, { zvjezdice: z, udarci }));
    this.ctx.onGameOver({ score: ukupnoZvjezdica(this.napredak), durationMs, mode: IZAZOVI_ID });
    this.uskladi();
    const dalje = n < IZAZOVI.length && otvoren(this.napredak, n + 1) ? n + 1 : prviNerijesen(this.napredak), ponovo = { tekst: 'Ponovo', klik: () => this.igrajIzazov(n) }, svi = { tekst: 'Svi izazovi', klik: this.otvoriSpisak };
    return {
      naslov: 'Riješeno',
      html: `<p class="kl-zvjezdice">${zvjezdiceSvg(z)}</p><p>${udaracTekst(udarci)}${z < 3 ? `, a za tri zvjezdice treba ${udaracTekst(IZAZOVI[n - 1]!.par)}` : ''}</p>${this.uKesuJe(novi)}`,
      novi,
      glavno: dalje ? { tekst: `Izazov ${dalje}`, klik: () => this.igrajIzazov(dalje) } : svi,
      ostala: dalje ? [ponovo, svi] : [ponovo],
    };
  }
}
