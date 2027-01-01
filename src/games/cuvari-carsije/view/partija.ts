/**
 * Ekran igre: 3D mapa sa zumom, gornja traka (KM, fildžani, talas), traka tornjeva, „Pusti ih!“, brzina,
 * „Sam pusti talase“, najava talasa, pauza, panel tornja s nadogradnjama, dugmad sposobnosti i kraj partije. Logika ide u fiksnim
 * koracima (`korak`, 60 u sekundi igre), a prikaz samo čita stanje: protivnike crta `protivnici.ts`,
 * tornjeve `majstori.ts`, a projektile i sposobnosti `fx.ts`.
 */
import * as THREE from 'three';
import { NADOGRADNJE, type KodSposobnosti } from '../data/nadogradnje';
import { CIJENA_PARKINGA, PROTIVNICI, ispod, ukupno } from '../data/protivnici';
import { TORNJEVI } from '../data/tornjevi';
import {
  DT, cijenaNadogradnje, cijenaTornja, isprazniKasu, isprazniSveKase, kase, korak, nadogradi, nastaviSlobodno, novaIgra, platiParking, postaviToranj,
  granicaTornjeva, prodajToranj, promijeniMetu, pustiTalas, sacuvaj, slobodnoMjesto, smijeProdati, sposobnosti, ucitaj, upotrijebi, zaradaTornja, type Snimak,
} from '../logic/igra';
import { POD_KROVOM_R } from '../logic/mete';
import type { Novo } from '../logic/napredak';
import { doKrova, podKrovom, stazeMape } from '../logic/put';
import { dozvoljeno, statTornja } from '../logic/statistika';
import { type Zadatak, redniTalas, stanjeCilja, talasPartije } from '../logic/zadaci';
import { OBICAN_TEMPO, SAM_ZA, type Tempo, sljedecaBrzina, zastoStaje } from '../logic/tempo';
import { METE, VRSTE_TORNJEVA, type Dodaci, type Dodatak, type Dogadjaj, type Meta, type Stanje, type Tezina, type Toranj, type VrstaProtivnika, type VrstaStete, type VrstaTornja } from '../logic/types';
import { prviDodaci, prviTalasi, sastav } from '../data/talasi';
import { zadaciMape } from '../data/zadaci';
import { opisMape } from '../maps';
import { nazivCetvrti } from '../maps/cetvrti';
import type { Mapa } from '../maps/types';
import { type Grafika, type SacuvanaPartija, upisiSlojeve, vidioSlojeve } from './cuvanje';
import { uSlojeve } from '../savedRun';
import { Cestice } from './cestice';
import { Efekti } from './fx';
import { Geste } from './geste';
import { Krugovi, OBLIK } from './krugovi';
import { Figure } from './figure';
import { Majstori } from './majstori';
import { zajednicki } from './materijal';
import { Parking } from './parking';
import { Prirucnik } from './prirucnik';
import { BOJA_PROTIVNIKA } from './likovi';
import { Protivnici, visinaMete } from './protivnici';
import { Ptice } from './ptice';
import { Scena, dobaZaTalas } from './scena';
import { type Slicice, slicice } from './slicice';
import { Gomila } from './spoji';
import { stranicaDugmadi } from './dugmad';
import { DODATAK, gdjeSeOtkljucava, IKONA_SPOSOBNOSTI, IKONE, NAZIV_TEZINE, OPIS_TEME, SAVJET_PROTIVNIKA, fildzanRijec, fmt, nabroj, nizSlojeva, saDodacima, slojeva, znakDodataka } from './tekst';
import { BOJA_TORNJA, materijaliDuha, toranjKaoGrupa } from './tornjevi';
import { Trake } from './trake';
import type { CcZvuk } from './zvuk';
import { NAJMANJI, NAJVECI, PUN } from './zum';

/** Krpice čeličnog oklopa kad spadne puna oprema. */
const BOJA_OKLOPA = '#8fb0dc';
/** Ovi se ne najavljuju: prvi talasi imaju svoju poruku, a džip izlazi iz kolone. */
const BEZ_NAJAVE: VrstaProtivnika[] = ['parking', 'patrola', 'dzip'];
const NAZIV_METE: Record<Meta, string> = { prvi: 'Prvi', zadnji: 'Zadnji', najjaci: 'Najjači', najblizi: 'Najbliži' };
/** Toliko tornjeva stane u traku; ako ih je više, traka se pomjera prstom. */
const MJESTA_U_TRACI = 5;
const ODBIJENA_SPOSOBNOST = { nema: 'Nema te sposobnosti', 'puni-se': 'Još se puni', 'nije-talas': 'Radi samo dok traje talas', 'nema-protivnika': 'Nema koga' } as const;
/** „Šteta zvukom 43 %“ */
const NAZIV_STETE: Record<VrstaStete, string> = { udarac: 'udarcem', vatra: 'vatrom', voda: 'vodom', zvuk: 'zvukom' };
const malo = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export interface PartijaOpcije {
  mapa: Mapa;
  tezina: Tezina;
  /** Otključani tornjevi (plan §8). */
  dostupni: VrstaTornja[];
  /** Umjesto obične partije: kratak zadatak. Ne čuva se i ne mijenja medalje ni najveći talas. */
  zadatak?: Zadatak;
  /** Zadatak je uspio: upiši pečat; vrati je li nov. */
  pecat?(): boolean;
  /** Nastavak nedovršene partije (njena težina mora biti `tezina`). */
  sacuvana?: SacuvanaPartija | null;
  /** Partija se sačuva na početku svakog talasa, a briše se (null) za novu partiju i poslije kraja. */
  sacuvaj(p: SacuvanaPartija | null): void;
  /** Preživljen talas (najveći talas po mapi). */
  talas(n: number): void;
  /** Pobjeda na težini: upiši medalju, vrati šta se otključalo. */
  pobjeda(tezina: Tezina): Novo;
  /** Izlaz iz partije: nazad na izbor mape. */
  uMeni(): void;
  /** Izlaz iz igre (launcher). */
  izadji(): void;
  zvuk: CcZvuk;
  /** Kvalitet grafike s uređaja (null = još nije biran, igra ga sama spusti ako je sporo). */
  grafika?: Grafika | null;
  /** Zapamti kvalitet (izbor u pauzi ili kad ga igra sama spusti). */
  sacuvajGrafiku?(g: Grafika): void;
  /** Brzina i „Sam pusti talase“ s uređaja. */
  tempo?: Tempo;
  sacuvajTempo?(t: Tempo): void;
}

interface Duh { g: THREE.Group; vrsta: VrstaTornja; ok: boolean }

/** Koliko se u pauzi još crta prije nego što petlja stane (s). */
const PAUZA_SMIRI = 1;
/** Poslije dodira priprema još ovoliko ide punom brzinom (ms), a kad miruje, kadar je najmanje ovoliko dug (ms). */
const ZIVO_MS = 2500;
const MIRAN_KADAR = 30;
/** Najviše koraka logike u jednom kadru: ×3 i kad telefon crta samo 10 kadrova u sekundi. */
const NAJVISE_KORAKA = 18;

export class Partija {
  readonly el: HTMLDivElement;
  private st: Stanje;
  private scena: Scena;
  private gomila: Gomila;
  private krugovi: Krugovi;
  private trake: Trake;
  private fx: Efekti;
  private protivnici: Protivnici;
  private parking: Parking;
  private majstori: Majstori;
  private figure: Figure;
  private ptice: Ptice;
  private spKljuc = '';
  /** Koliko je puta dodirnut „+“ kod sposobnosti: koja se grupa dugmadi vidi. */
  private spStrana = 0;
  private prirucnik: Prirucnik | null = null;
  private slike: Slicice;
  private izabrana: VrstaTornja | null = null;
  private odabran: number | null = null;
  private duh: Duh | null = null;
  /** Zelena mjesta na koja toranj može stati (vide se dok se toranj postavlja). */
  private tlo: THREE.InstancedMesh;
  private tempo: Tempo;
  /** Sekunde do talasa koji kreće sam; 0 = čeka se „Pusti ih!“. */
  private samZa = 0;
  /** Fildžani na početku talasa (da se zna je li neko prošao). */
  private zivotiPrije = 0;
  private pauza = false;
  private akum = 0;
  private tVis = 0;
  private zadnje = 0;
  /** Zakazani kadar; 0 = petlja stoji (duža pauza). Pokreće je `probudi`. */
  private raf = 0;
  /** Koliko je pauza već na ekranu (s). */
  private uPauzi = 0;
  /** Do kad (ms) mapa u pripremi ide punom brzinom: igrač je nedavno nešto dirao. */
  private zivoDo = 0;
  private snimak: Snimak | null = null;
  private povratakIskoristen = false;
  /** Protivnici čiji je savjet već pokazan u ovoj partiji. */
  private najavljeni = new Set<VrstaProtivnika | Dodatak>();
  private poruka: ReturnType<typeof setTimeout> | undefined;
  private ro: ResizeObserver;
  private hud = { novac: -1, zivoti: -1, talas: '', pusti: '', najava: '', cilj: '' };
  private q = <T extends HTMLElement = HTMLElement>(s: string) => this.el.querySelector<T>(s)!;

  constructor(roditelj: HTMLElement, private o: PartijaOpcije) {
    const sacuvana = o.sacuvana ? uSlojeve(o.sacuvana) : null, snimak = sacuvana?.snimak ?? null;
    this.tempo = { ...(o.tempo ?? OBICAN_TEMPO) };
    this.st = this.nova(snimak);
    if (sacuvana) {
      this.snimak = snimak;
      // nastavak poslije poraza je jedini povratak u toj partiji
      this.povratakIskoristen = sacuvana.povratak || sacuvana.poraz;
      if (sacuvana.poraz || sacuvana.stara) o.sacuvaj({ snimak: snimak!, povratak: this.povratakIskoristen, poraz: false });
    }
    this.el = document.createElement('div');
    this.el.className = 'cc-igra';
    const mapa = this.st.mapa, vrste = o.zadatak?.tornjevi ?? VRSTE_TORNJEVA; // u zadatku putevi mogu biti obrnuti
    this.el.innerHTML = `
      <header class="cc-top">
        <span class="cc-stat" data-km title="KM">${IKONE.km}<b></b></span>
        <span class="cc-stat" data-zivoti title="Fildžani (životi)">${IKONE.fildzan}<b></b></span>
        <span class="cc-stat cc-talas" data-talas></span>
        <button class="cc-ikona" data-pauza aria-label="Pauza">${IKONE.pauza}</button>
      </header>
      <div class="cc-mapa" data-mapa>
        <div class="cc-fx" data-fx></div>
        <div class="cc-zum" role="group" aria-label="Zum"><button data-zum="1" aria-label="Približi mapu">${IKONE.plus}</button><button data-zum="-1" aria-label="Udalji mapu">${IKONE.minus}</button></div>
        <button class="cc-sve-kase" data-sve-kase hidden>${IKONE.km}<b></b></button>
        <div class="cc-cilj" data-cilj hidden></div>
        <div class="cc-boss" data-boss hidden><b></b><em></em><i><span></span></i></div>
        <div class="cc-dolje"><div class="cc-poruka" data-poruka role="status" hidden></div><div class="cc-najava" data-najava hidden></div></div>
        <div class="cc-sposobnosti" data-sposobnosti></div>
        <div class="cc-panel" data-panel hidden></div>
      </div>
      <footer class="cc-dno">
        <div class="cc-slotovi${vrste.length > MJESTA_U_TRACI ? ' cc-klizi' : ''}">${vrste.map((v) => `<button class="cc-slot" data-vrsta="${v}" style="--boja:${BOJA_TORNJA[v]}"><img alt=""><b>${TORNJEVI[v].naziv.replace(' s oklagijom', '')}</b><i></i></button>`).join('')}</div>
        <div class="cc-akcije"><button class="cc-tempo" data-brzina aria-label="Brzina igre"></button><button class="cc-tempo cc-sam" data-sam aria-label="Sam pusti talase" title="Sam pusti talase">${IKONE.sam}</button><button class="cc-pusti" data-pusti>Pusti ih!</button></div>
      </footer>
      <div class="cc-prozor" data-prozor hidden></div>`;
    roditelj.append(this.el);

    const mapaEl = this.q('[data-mapa]');
    this.scena = new Scena(mapaEl, mapa, {
      grafika: o.grafika,
      naNisko: () => { this.postaviNisko(true); o.sacuvajGrafiku?.('niska'); },
    });
    mapaEl.prepend(this.scena.renderer.domElement);
    const sc = this.scena.scene, cestice = new Cestice(sc);
    this.gomila = new Gomila(sc);
    this.krugovi = new Krugovi(sc);
    this.trake = new Trake(sc);
    this.protivnici = new Protivnici(this.gomila, this.krugovi, this.trake, cestice, mapa);
    this.parking = new Parking(this.gomila, this.krugovi, this.protivnici);
    this.majstori = new Majstori(this.gomila, this.krugovi, cestice);
    this.figure = new Figure(this.gomila, this.krugovi, cestice);
    this.ptice = new Ptice(this.gomila, mapa);
    this.fx = new Efekti(this.scena, this.q('[data-fx]'), this.gomila, this.krugovi, cestice, mapa);
    this.postaviNisko(!this.scena.visokKvalitet);
    this.tlo = this.napraviTlo();
    sc.add(this.tlo);
    this.slike = slicice(this.protivnici.likovi);
    this.el.querySelectorAll<HTMLButtonElement>('.cc-slot').forEach((b) => { b.querySelector('img')!.src = this.slike.tornjevi[b.dataset.vrsta as VrstaTornja]; });
    this.scena.postaviDoba(this.doba(this.st.talas + 1), true);

    this.vezi();
    this.osvjeziZum();
    this.osvjeziTempo();
    this.ro = new ResizeObserver(() => { this.scena.velicina(); this.probudi(); });
    this.ro.observe(mapaEl);
    this.osvjeziHud(true);
    this.probudi();
    // za probu u pregledniku (samo razvojni server)
    if (import.meta.env.DEV) (window as unknown as { ccPartija: Partija }).ccPartija = this;
    if (o.zadatak) this.najaviZadatak(o.zadatak);
    else if (!snimak) this.javi('Postavi majstore uz put, pa „Pusti ih!“', 3500);
    else if (sacuvana!.stara) this.javi('Protivnici sada imaju slojeve: kad padnu, iz njih izađe slabiji. Zato opet imaš jedan povratak poslije poraza.', 8000);
    else this.javi(`Nastavak prije talasa ${snimak.talas + 1}`);
  }

  // ---------------- petlja ----------------

  /** Pokreni petlju ako stoji: sve što u pauzi mijenja sliku (veličina, grafika, povratak u aplikaciju) mora proći ovuda. */
  private probudi(): void {
    this.uPauzi = 0;
    if (this.raf) return;
    this.zadnje = performance.now();
    this.raf = requestAnimationFrame(this.petlja);
  }

  /** Priprema bez dodira: dovoljna je pola brzine (telefon se manje grije). */
  private mirna(sad: number): boolean {
    return this.st.faza === 'priprema' && !this.izabrana && sad > this.zivoDo;
  }

  private petlja = (sad: number) => {
    // U pauzi slika stoji, pa se poslije kratkog smirivanja (natpisi, drhtanje, zum) više ne crta.
    const miruje = this.pauza && this.uPauzi > PAUZA_SMIRI;
    this.raf = miruje ? 0 : requestAnimationFrame(this.petlja);
    if (miruje) return;
    this.scena.usporeno = !this.pauza && this.mirna(sad);
    if (this.scena.usporeno && sad - this.zadnje < MIRAN_KADAR) return;
    const stvarno = Math.max(0, (sad - this.zadnje) / 1000);
    const dt = Math.min(0.1, stvarno);
    this.zadnje = sad;
    if (!this.pauza && this.st.faza === 'talas') {
      this.akum += dt * this.tempo.brzina;
      let n = 0;
      while (this.akum >= DT && n < NAJVISE_KORAKA && this.st.faza === 'talas') { this.obradi(korak(this.st)); this.akum -= DT; n++; }
      if (n === NAJVISE_KORAKA) this.akum = 0;
    } else this.akum = 0;
    if (!this.pauza) this.odbrojavaj(dt);
    const dtv = this.pauza ? 0 : dt * this.tempo.brzina;
    this.tVis += dtv;
    this.crtaj(dtv, Math.min(1, stvarno));
    this.osvjeziHud();
    if (this.pauza) this.uPauzi += stvarno;
  };

  private obradi(ev: Dogadjaj[]): void {
    for (const e of ev) {
      if (e.t === 'pao') {
        const v = PROTIVNICI[e.vrsta], y = v.leti ? visinaMete(e.vrsta) - 2 : 0;
        const veliki = !!v.boss || e.vrsta === 'pauk' || e.vrsta === 'marica' || e.vrsta === 'dzip' || e.vrsta === 'helikopter';
        this.protivnici.pao(e.id, e.sloj, e.oprema);
        // ispod oklopa je isti protivnik, pa ni vozilo tada ne pada
        if (e.oprema || (e.sloj && !veliki)) this.fx.skini(e.x, y, e.z, e.oprema ? BOJA_OKLOPA : BOJA_PROTIVNIKA[e.vrsta], this.sporije());
        else if (veliki) this.fx.puf(e.x, y, e.z, true);
        if (v.boss && e.oprema) this.fx.krug(e.x, e.z, 20, '#9fc4ff', 0.6);
        else if (v.boss) { this.scena.zatresi(); this.fx.krug(e.x, e.z, 34, '#ffd45a', 0.9); this.fx.krug(e.x, e.z, 22, '#ffffff', 0.6); }
        this.fx.km(e.x, y + 8, e.z, e.km, e.sloj && !veliki);
        if (e.oprema || (e.sloj && !veliki)) this.o.zvuk.skini(e.oprema);
        else this.o.zvuk.puf(veliki);
        if (e.sloj && !e.oprema) this.savjetSlojevi(e.vrsta);
      } else if (e.t === 'pogodak') this.fx.pogodak(this.protivnici.gdje(e.cilj), e.tip);
      else if (e.t === 'odbijeno') this.fx.pogodak(this.protivnici.gdje(e.cilj), 'udarac', true);
      else if (e.t === 'prosao') {
        this.o.zvuk.fildzan();
        this.fx.blic('udar');
        this.poskoci(this.q('[data-zivoti]'), 'cc-udarac');
      } else if (e.t === 'napad') {
        this.majstori.napad(e.toranj);
        const tw = this.st.tornjevi.find((t) => t.id === e.toranj);
        if (tw?.vrsta === 'kazandzija') this.o.zvuk.tacna();
        else if (tw?.vrsta === 'harmonikas') this.o.zvuk.takt(tw.grane[1] > 0, tw.grane[0] > 1 && tw.ciklus % 4 === 0);
      } else if (e.t === 'figura') {
        this.majstori.napad(e.toranj);
        this.o.zvuk.figura();
        if (this.odabran === e.toranj) this.popuniPanel();
      } else if (e.t === 'figura-pala') {
        // skočila je dalje ako odavde leti (`cx`, `cz` je mjesto s kojeg je krenula)
        this.figure.pala(e.id, e.x, e.z, this.st.projektili.some((p) => p.oblik === 'figura' && p.cx === e.x && p.cz === e.z));
        this.o.zvuk.figuraPala();
        if (this.odabran === e.toranj) this.popuniPanel();
      } else if (e.t === 'omama') {
        const k = this.st.protivnici.find((p) => p.id === e.od);
        if (k) { this.fx.oblacic(k.x, 14, k.z, 'Svi stoj!'); this.fx.krug(k.x, k.z, PROTIVNICI[k.vrsta].omamljuje?.r ?? 20, '#ffd45a', 0.8); }
        this.o.zvuk.stoj();
      } else if (e.t === 'odnio') {
        const tw = this.st.tornjevi.find((t) => t.id === e.toranj);
        if (tw) {
          this.parking.odnio(e.od, tw);
          this.fx.puf(tw.x, 1, tw.z, true);
          this.javi(`Na parkingu: ${TORNJEVI[tw.vrsta].naziv}. Dodirni „P“ i vrati ga za ${CIJENA_PARKINGA} KM.`, 5200);
        }
        this.o.zvuk.odnio();
      } else if (e.t === 'krug') {
        this.fx.krug(e.x, e.z, e.r, e.oblik);
        if (e.oblik === 'kazan') this.o.zvuk.kazan();
      } else if (e.t === 'plamen') this.fx.plamen(e.x, e.z);
      else if (e.t === 'sposobnost') {
        const tw = this.st.tornjevi.find((t) => t.id === e.toranj);
        const naziv = tw && statTornja(tw).sposobnost?.naziv;
        if (tw && naziv) this.fx.oblacic(tw.x, 16, tw.z, `${naziv}!`);
        this.o.zvuk.sposobnost(e.kod);
        this.fx.sposobnost(e.kod, e.x, e.z, tw);
        if (e.kod === 'sah-mat') this.figure.mat(e.x, e.z);
      } else if (e.t === 'pojavio') {
        // novi protivnik u igri: kratak savjet kad se prvi put pojavi
        const p = this.st.protivnici.find((q) => q.id === e.id);
        if (e.iz !== undefined) this.protivnici.izasao(e.id, e.iz);
        else if (p && PROTIVNICI[p.vrsta].boss) this.o.zvuk.sirena();
        if (this.o.zadatak) continue; // ko dolazi u zadatku, piše u njegovom opisu i u najavi
        if (p && !this.najavljeni.has(p.vrsta) && prviTalasi(this.o.mapa.cetvrt)[p.vrsta] === this.st.talas && !BEZ_NAJAVE.includes(p.vrsta)) {
          this.najavljeni.add(p.vrsta);
          this.najavi(p.vrsta);
        } else if (p) {
          const d = (['civil', 'termosica'] as const).find((k) => p[k] && !this.najavljeni.has(k) && prviDodaci(this.o.mapa.cetvrt)[k] === this.st.talas);
          if (d) { this.najavljeni.add(d); this.najaviDodatak(d); }
        }
      } else if (e.t === 'kraj-talasa') {
        this.zivo(); // zvono, natpisi i smjena svjetla idu punom brzinom
        this.o.talas(e.talas);
        if (this.st.faza === 'talas') this.o.zvuk.talas(); // bez pauze: već ide sljedeći
        else if (this.st.faza === 'priprema') this.o.zvuk.zvono();
        if (e.zarada) this.majstori.zarada(this.st);
        const z = e.zarada ? ` · Suvenirnice +${fmt(e.zarada)}` : '';
        this.javi(`${this.st.faza === 'talas' ? `Talas ${this.st.talas} je krenuo` : `Talas ${e.talas} preživljen`}: +${fmt(e.bonus)} KM${z}${this.st.faza === 'priprema' ? this.sljedeciSam() : ''}`, 3200);
        this.scena.postaviDoba(this.doba(e.talas + 1));
      } else if (e.t === 'pobjeda') this.kraj(true);
      else if (e.t === 'poraz') this.kraj(false);
    }
  }

  /** Dan, sumrak ili noć za talas n; u zadatku kao u istom talasu obične partije. */
  private doba(n: number): ReturnType<typeof dobaZaTalas> { return dobaZaTalas(redniTalas(this.o.zadatak, Math.max(1, n))); }

  private najaviZadatak(z: Zadatak): void {
    this.javi('', 7000);
    const el = this.q('[data-poruka]');
    el.classList.add('cc-novi');
    el.style.setProperty('--boja', '#e8705a');
    el.innerHTML = `<i class="cc-novi-pecat">${IKONE.pecat}</i><span><b>${z.naziv}</b>${z.opis}</span>`;
  }

  /** Koliko puta sporije od igre ide skidanje sloja, da se i na ×3 stigne vidjeti. */
  private sporije(): number { return Math.sqrt(this.tempo.brzina); }

  private crtaj(dt: number, dtStvarno: number): void {
    const st = this.st, t = this.tVis, tornjevi = new Map(st.tornjevi.map((x) => [x.id, x]));
    if (this.odabran !== null && !tornjevi.has(this.odabran)) this.zatvoriPanel();
    this.uzRub(dtStvarno);
    const { w, h } = this.scena.velicinaPlatna;
    this.gomila.pocni(); this.krugovi.pocni(); this.trake.pocni(w, h);
    this.oznake();
    // odneseni tornjevi nisu na svom mjestu: njih crta `Parking`
    const naMjestu = st.tornjevi.some((x) => x.odnesen) ? { ...st, tornjevi: st.tornjevi.filter((x) => !x.odnesen) } : st;
    this.majstori.crtaj(naMjestu, t, dt, dtStvarno);
    this.majstori.prstenovi(naMjestu);
    this.figure.crtaj(st, t, dt, this.odabran);
    this.scena.grad.krosnje.osvjezi(st.tornjevi, dtStvarno);
    this.krovovi(dtStvarno);
    this.protivnici.crtaj(st, t, dt, this.scena.zum.z, dt / this.sporije());
    this.parking.crtaj(st, t, dt);
    this.ptice.crtaj(st, t, dt);
    this.fx.projektili(st, tornjevi);
    this.fx.zone(st.zone, tornjevi);
    this.fx.omamljeni(st.tornjevi, st.protivnici);
    this.fx.tick(dt, Math.min(0.1, dtStvarno));
    this.gomila.zavrsi(); this.krugovi.zavrsi(); this.trake.zavrsi();
    this.boss();
    this.scena.crtaj(dtStvarno, t);
    this.fx.natpisi(Math.min(0.1, dtStvarno));
  }

  /** Domet izabranog tornja i duha. */
  private oznake(): void {
    const tw = this.st.tornjevi.find((x) => x.id === this.odabran);
    if (tw) {
      const s = statTornja(tw);
      if (s.domet > 0 && !s.cijelaMapa && !tw.odnesen) this.krugovi.postavi(tw.x, tw.z, s.domet, '#ffd38a', 1, OBLIK.domet);
      this.krugovi.postavi(tw.x, tw.z, 7, '#ffd38a', 1, OBLIK.isprekidan, 0.38);
      this.dometIspodKrova(tw.x, tw.z);
    }
    const d = this.duh;
    if (d?.g.visible) {
      this.krugovi.postavi(d.g.position.x, d.g.position.z, Math.max(TORNJEVI[d.vrsta].domet, 7), d.ok ? '#8fe07a' : '#ff6a5a', 1, OBLIK.domet);
      this.dometIspodKrova(d.g.position.x, d.g.position.z);
    }
  }
  /** Manji krug do kojeg toranj gađa ispod krova, ako je krov toliko blizu. */
  private dometIspodKrova(x: number, z: number): void {
    if (doKrova(stazeMape(this.st.mapa), x, z) < POD_KROVOM_R) this.krugovi.postavi(x, z, POD_KROVOM_R, '#9fe0ff', 1, OBLIK.isprekidan);
  }

  /** Krov iznad puta se providi dok je neko ispod njega, i dok se kraj njega postavlja ili gleda toranj. */
  private krovovi(dt: number): void {
    const k = this.scena.grad.krovovi;
    if (!k.length) return;
    const st = this.st, staze = stazeMape(st.mapa), tw = this.duh?.g.visible ? this.duh.g.position : st.tornjevi.find((x) => x.id === this.odabran);
    const ispod = st.protivnici.some((p) => !PROTIVNICI[p.vrsta].leti && podKrovom(staze[p.put], p.s)) || (!!tw && doKrova(staze, tw.x, tw.z) < POD_KROVOM_R);
    for (const q of k) q.osvjezi(ispod, dt);
  }

  private boss(): void {
    const b = this.st.protivnici.find((p) => PROTIVNICI[p.vrsta].boss);
    const el = this.q('[data-boss]');
    this.q('[data-mapa]').classList.toggle('cc-ima-bosa', !!b);
    if (!b) { el.hidden = true; return; }
    el.hidden = false;
    el.querySelector('b')!.textContent = saDodacima(PROTIVNICI[b.vrsta].naziv, { oprema: b.oprema });
    el.querySelector<HTMLElement>('span')!.style.width = `${Math.max(0, (b.hp / b.maxHp) * 100)}%`;
    el.querySelector('em')!.textContent = `${fmt(Math.ceil(Math.max(0, b.hp)))} / ${fmt(b.maxHp)}`;
  }

  /** Pokreni kratku CSS animaciju iznova. */
  private poskoci(el: HTMLElement, klasa: string): void { el.classList.remove(klasa); void el.offsetWidth; el.classList.add(klasa); }

  private postaviNisko(nisko: boolean): void { this.fx.nisko = this.protivnici.nisko = this.majstori.nisko = this.figure.nisko = nisko; }

  // ---------------- zum ----------------

  private osvjeziZum(): void {
    const z = this.scena.zumKojiSlijedi.z;
    this.q<HTMLButtonElement>('[data-zum="1"]').disabled = z >= NAJVECI - 0.01;
    this.q<HTMLButtonElement>('[data-zum="-1"]').disabled = z <= NAJMANJI + 0.01;
  }
  private zumiraj(smjer: number): void {
    const { w, h } = this.scena.velicinaPlatna;
    this.scena.zumirajOko(smjer > 0 ? 1.5 : 1 / 1.5, w / 2, h / 2, true);
    this.osvjeziZum();
  }
  /** Dok se toranj vuče uz rub zumirane mape, mapa klizi za njim. */
  private uzRub(dt: number): void {
    if (!this.vucem || !this.prst || this.scena.zum.z <= 1) return;
    const r = this.scena.renderer.domElement.getBoundingClientRect(), R = 40, v = 420 * Math.min(0.1, dt);
    const x = this.prst.x - r.left, y = this.prst.y - r.top;
    if (x < 0 || y < 0 || x > r.width || y > r.height) return;
    const dx = x < R ? 1 - x / R : x > r.width - R ? -(1 - (r.width - x) / R) : 0, dy = y < R ? 1 - y / R : y > r.height - R ? -(1 - (r.height - y) / R) : 0;
    if (dx || dy) { this.scena.povuci(dx * v, dy * v); this.pomjeriDuha(this.prst.x, this.prst.y); }
  }

  // ---------------- HUD ----------------

  private osvjeziHud(sve = false): void {
    const st = this.st, h = this.hud;
    if (sve || st.novac !== h.novac) {
      if (!sve && st.novac > h.novac) this.poskoci(this.q('[data-km]'), 'cc-skok');
      h.novac = st.novac;
      this.q('[data-km] b').textContent = fmt(st.novac);
      this.el.querySelectorAll<HTMLButtonElement>('.cc-slot').forEach((b) => {
        const v = b.dataset.vrsta as VrstaTornja, c = cijenaTornja(st, v);
        b.querySelector('i')!.textContent = `${fmt(c)} KM`;
        const zakljucan = !st.dostupni.includes(v);
        b.classList.toggle('cc-siromah', st.novac < c && !zakljucan);
        b.classList.toggle('cc-zakljucan', zakljucan);
        b.toggleAttribute('aria-disabled', zakljucan);
        if (zakljucan) {
          b.querySelector('i')!.innerHTML = IKONE.brava;
          b.title = gdjeSeOtkljucava(v) ?? 'Zaključan';
        } else b.removeAttribute('title');
      });
      this.osvjeziKase();
      if (this.odabran !== null) this.popuniPanel();
    }
    this.osvjeziCilj();
    this.osvjeziSposobnosti();
    if (sve || st.zivoti !== h.zivoti) { h.zivoti = st.zivoti; this.q('[data-zivoti] b').textContent = fmt(st.zivoti); }
    const talas = st.talas === 0 ? `Talas 0/${st.brojTalasa}` : st.slobodna || st.talas > st.brojTalasa ? `Talas ${st.talas}` : `Talas ${st.talas}/${st.brojTalasa}`;
    if (sve || talas !== h.talas) { h.talas = talas; this.q('[data-talas]').textContent = talas; }
    this.najavaTalasa();
    const pusti = st.faza === 'talas' ? 'Talas traje…' : this.samZa > 0 ? `Pusti ih! · ${Math.ceil(this.samZa)}` : 'Pusti ih!';
    if (sve || pusti !== h.pusti) {
      h.pusti = pusti;
      const b = this.q<HTMLButtonElement>('[data-pusti]');
      b.disabled = st.faza !== 'priprema';
      b.textContent = pusti;
    }
  }

  /** Zadatak s ciljem ili granicom tornjeva: dokle se stiglo, u uglu mape. */
  private osvjeziCilj(): void {
    const { zadatak: z, tornjevi } = this.st;
    if (!z) return;
    const c = stanjeCilja(this.st), dijelovi: string[] = [], najvise = z.pravila.najviseTornjeva;
    if (najvise) dijelovi.push(`Tornjevi <b>${tornjevi.length}/${najvise}</b>`);
    if (c && z.cilj) {
      const ispunjen = c.ima >= c.treba ? ' class="cc-da"' : '';
      dijelovi.push(z.cilj.vrsta === 'zarada' ? `Zarađeno <b${ispunjen}>${fmt(c.ima)}</b> od ${fmt(c.treba)} KM` : `Šteta ${NAZIV_STETE[z.cilj.tip]} <b${ispunjen}>${c.ima} %</b> od ${c.treba} %`);
    }
    const html = dijelovi.join(' · '), kljuc = `${html}:${tornjevi.length}`, el = this.q('[data-cilj]');
    if (kljuc === this.hud.cilj) return;
    this.hud.cilj = kljuc;
    el.hidden = !html;
    el.innerHTML = html;
    // ko je već potrošio svoje mjesto, u traci je zatamnjen
    this.el.querySelectorAll<HTMLElement>('.cc-slot').forEach((b) => b.classList.toggle('cc-nema-mjesta', granicaTornjeva(this.st, b.dataset.vrsta as VrstaTornja) !== null));
  }

  /** Dugme za sve kase odjednom; ima ga tek kad kasu imaju bar dvije Suvenirnice. */
  private osvjeziKase(): void {
    const { broj, ukupno } = kase(this.st), b = this.q<HTMLButtonElement>('[data-sve-kase]');
    b.hidden = broj < 2;
    b.disabled = ukupno <= 0;
    b.title = `Pokupi iz svih kasa: ${fmt(ukupno)} KM`;
    b.setAttribute('aria-label', b.title);
    b.querySelector('b')!.textContent = fmt(ukupno);
  }

  private pokupiSve(): void {
    const iznos = isprazniSveKase(this.st);
    if (!iznos) return;
    this.javi(`Iz svih kasa: +${fmt(iznos)} KM`);
    this.o.zvuk.pare();
  }

  /** Ko dolazi u sljedećem talasu; skloni se dok se toranj postavlja ili je otvoren njegov panel. */
  private najavaTalasa(): void {
    const st = this.st, el = this.q('[data-najava]');
    el.hidden = st.faza !== 'priprema' || !!this.izabrana || this.odabran !== null;
    if (el.hidden) return;
    const sirina = this.scena.velicinaPlatna.w, kljuc = `${st.talas}:${sirina}`;
    if (kljuc === this.hud.najava) return;
    this.hud.najava = kljuc;
    const n = st.talas + 1, t = talasPartije(st, n), svi = sastav(t, (v) => !st.zadatak && prviTalasi(st.mapa.cetvrt)[v] === n);
    // koliko sličica stane pored dugmadi za zum; ostatak je „+3“
    const stane = Math.floor((sirina - 90) / 38), prikaz = svi.length > stane ? svi.slice(0, stane - 1) : svi;
    const ime = (d: (typeof svi)[number]) => `${saDodacima(PROTIVNICI[d.vrsta].naziv, d)} ×${d.broj}`;
    const tema = t.naziv;
    el.classList.toggle('cc-n-tema', !!tema);
    el.setAttribute('aria-label', `${tema ? `${tema}, ${OPIS_TEME[tema]}. ` : ''}U talasu ${n} dolazi: ${svi.map(ime).join(', ')}`);
    el.innerHTML = `<small>Talas ${n}: ${tema ? `<b>${tema}</b><i>${OPIS_TEME[tema]}</i>` : 'dolazi'}</small><div>${prikaz.map((d, i) =>
      `<button data-ko="${i}" aria-label="${ime(d)}: šta je ispod" class="${d.boss ? 'cc-n-boss' : d.oprema ? 'cc-n-oprema' : ''}">${d.novo && !BEZ_NAJAVE.includes(d.vrsta) ? '<em>novo</em>' : ''}<img src="${this.slike.protivnici[d.vrsta]}" alt="">${znakDodataka(d)}<b>${d.broj}</b></button>`).join('')}${svi.length > prikaz.length ? `<span class="cc-n-jos">+${svi.length - prikaz.length}</span>` : ''}</div>`;
    el.querySelectorAll<HTMLButtonElement>('[data-ko]').forEach((b) => b.addEventListener('click', () => {
      const d = prikaz[Number(b.dataset.ko)], u = ukupno(d.vrsta, d), { zivoti } = PROTIVNICI[d.vrsta];
      this.oProtivniku(d.vrsta, `${saDodacima(PROTIVNICI[d.vrsta].naziv, d)}: ${slojeva(u.slojeva)}`, `Zdravlje ${fmt(u.hp)} · fildžani ${zivoti === 'sve' ? 'svi' : zivoti} · ${fmt(u.km)} KM`, d, 5000);
    }));
  }

  /** Dugmad sposobnosti: prave se kad se promijeni spisak, a punjenje se samo osvježava. Najviše ih je šest; ostale otvara „+“. */
  private osvjeziSposobnosti(): void {
    const lista = sposobnosti(this.st);
    const el = this.q('[data-sposobnosti]');
    const str = stranicaDugmadi(lista.length, this.spStrana);
    const kljuc = `${str.od}:${lista.map((s) => s.kod).join(',')}`;
    if (kljuc !== this.spKljuc) {
      this.spKljuc = kljuc;
      el.innerHTML = lista.map((s, i) => i < str.od || i >= str.do ? '' : `<button class="cc-sp" data-kod="${s.kod}" title="${s.naziv} (tipka ${i + 1})" aria-label="${s.naziv}"><span class="cc-sp-krug">${IKONA_SPOSOBNOSTI[s.kod]}</span><b>${s.naziv}</b><i></i></button>`).join('')
        + (str.jos ? `<button class="cc-sp cc-sp-jos" data-jos aria-label="Još ${str.jos} sposobnosti" title="Još ${str.jos} sposobnosti"><span class="cc-sp-krug">${IKONE.plus}</span><i>${str.jos}</i></button>` : '');
    }
    const talas = this.st.faza === 'talas';
    let skrivena = false;
    lista.forEach((s, i) => {
      const spremna = s.spremno > 0 && (talas || s.kod === 'pazar') && this.st.faza !== 'poraz' && this.st.faza !== 'pobjeda';
      if (i < str.od || i >= str.do) { skrivena ||= spremna; return; }
      const b = el.children[i - str.od] as HTMLButtonElement;
      b.style.setProperty('--p', String(s.spremno > 0 ? 1 : s.napunjeno));
      b.classList.toggle('cc-spremna', spremna);
      b.querySelector('i')!.textContent = s.ukupno > 1 ? `${s.spremno}/${s.ukupno}` : '';
    });
    // „+“ svijetli kad je spremna neka koja se ne vidi
    el.querySelector('[data-jos]')?.classList.toggle('cc-spremna', skrivena);
  }

  private sposobnost(kod: KodSposobnosti): void {
    const r = upotrijebi(this.st, kod);
    if (!r.ok) { this.javi(ODBIJENA_SPOSOBNOST[r.razlog]); return; }
    this.obradi(r.ev);
  }

  private javi(tekst: string, ms = 2400): void {
    const el = this.q('[data-poruka]');
    el.textContent = tekst; el.hidden = false;
    el.classList.remove('cc-novi');
    clearTimeout(this.poruka);
    this.poruka = setTimeout(() => { el.hidden = true; }, ms);
  }

  /** Nov protivnik: sličica, ime i savjet, u njegovoj boji. */
  private najavi(v: VrstaProtivnika): void {
    this.javi('', 6500);
    const el = this.q('[data-poruka]');
    el.classList.add('cc-novi');
    el.style.setProperty('--boja', BOJA_PROTIVNIKA[v]);
    el.innerHTML = `<img alt="" src="${this.slike.protivnici[v]}"><span><b>Novo: ${PROTIVNICI[v].naziv}</b>${SAVJET_PROTIVNIKA[v]}</span>`;
  }

  /** Prvi put na ovom uređaju: iz oborenog je izašao slabiji. Sačeka ako se upravo najavljuje nov protivnik. */
  private savjetSlojevi(v: VrstaProtivnika): void {
    const el = this.q('[data-poruka]');
    if (vidioSlojeve() || (!el.hidden && el.classList.contains('cc-novi'))) return;
    upisiSlojeve();
    const [d] = ispod(v);
    this.oProtivniku(v, 'Nije gotovo!', `Kad ${PROTIVNICI[v].naziv} padne, ${d.broj > 1 ? `izađu ${d.broj} × ` : 'izađe '}${PROTIVNICI[d.vrsta].naziv}. Svaki jači protivnik krije slabijeg.`, {}, 7000);
  }

  /** Protivnik i sličice svih koji iz njega izađu (dodir na najavu, savjet o slojevima). */
  private oProtivniku(v: VrstaProtivnika, naslov: string, tekst: string, d: Dodaci, ms: number): void {
    this.javi('', ms);
    const el = this.q('[data-poruka]'), slika = (x: VrstaProtivnika, opis: string) => `<img alt="${opis}" src="${this.slike.protivnici[x]}">`;
    el.classList.add('cc-novi');
    el.style.setProperty('--boja', BOJA_PROTIVNIKA[v]);
    el.innerHTML = `${slika(v, '')}<span><b>${naslov}</b>${tekst}<span class="cc-lanac">${nizSlojeva(v, d, slika)}</span></span>`;
  }

  /** Isto to za dodatak: umjesto slike protivnika je njegov znak iz najave. */
  private najaviDodatak(d: 'civil' | 'termosica'): void {
    this.javi('', 6500);
    const el = this.q('[data-poruka]');
    el.classList.add('cc-novi');
    el.style.setProperty('--boja', '#ffd45a');
    el.innerHTML = `<i class="cc-novi-znak">${DODATAK[d].ikona}</i><span><b>Novo: ${DODATAK[d].naziv}</b>${DODATAK[d].opis}</span>`;
  }

  // ---------------- talasi i tempo ----------------

  private pusti(): void {
    if (this.st.faza !== 'priprema') return;
    this.samZa = 0;
    this.snimak = sacuvaj(this.st);
    if (this.snimak) this.o.sacuvaj({ snimak: this.snimak, povratak: this.povratakIskoristen, poraz: false });
    this.zivotiPrije = this.st.zivoti;
    pustiTalas(this.st);
    this.o.zvuk.talas();
    this.scena.postaviDoba(this.doba(this.st.talas));
  }

  private promijeniTempo(t: Partial<Tempo>): void {
    Object.assign(this.tempo, t);
    this.o.sacuvajTempo?.({ ...this.tempo });
    this.osvjeziTempo();
  }

  private osvjeziTempo(): void {
    const b = this.q('[data-brzina]'), { brzina, sam } = this.tempo;
    b.textContent = `×${brzina}`;
    b.setAttribute('aria-label', `Brzina igre: ×${brzina}`);
    b.classList.toggle('cc-ukljuceno', brzina > 1);
    this.q('[data-sam]').setAttribute('aria-pressed', String(sam));
    this.q('[data-sam]').classList.toggle('cc-ukljuceno', sam);
  }

  private promijeniSam(): void {
    const sam = !this.tempo.sam;
    this.promijeniTempo({ sam });
    this.samZa = 0;
    this.javi(sam ? 'Talasi idu sami. Stanu pred bossom i kad neko prođe.' : 'Talasi čekaju „Pusti ih!“', 3200);
    // usred partije kreće odmah, a prije prvog talasa se prvo gradi
    if (this.st.faza === 'priprema' && this.st.talas > 0) this.sljedeciSam();
  }

  /** Poslije talasa: pokreni odbrojavanje do sljedećeg ili vrati razlog zašto se stalo (za poruku). */
  private sljedeciSam(): string {
    if (!this.tempo.sam) return '';
    const st = this.st, z = zastoStaje(talasPartije(st, st.talas + 1), this.zivotiPrije - st.zivoti);
    if (!z) { this.samZa = SAM_ZA; return ''; }
    return z === 'boss' ? '. Sljedeći je boss: pusti ga kad budeš spreman' : '. Neko je prošao: provjeri odbranu, pa „Pusti ih!“';
  }

  /** Talas koji kreće sam; čeka dok igrač postavlja toranj. */
  private odbrojavaj(dt: number): void {
    if (this.samZa <= 0 || this.st.faza !== 'priprema' || this.izabrana) return;
    this.samZa -= dt;
    if (this.samZa <= 0) this.pusti();
  }

  // ---------------- ulaz ----------------

  private vezi(): void {
    // preglednik pušta zvuk tek poslije dodira
    this.el.addEventListener('pointerdown', () => { this.o.zvuk.otkljucaj(); this.zivo(); }, { capture: true });
    this.el.addEventListener('pointermove', () => this.zivo(), { capture: true, passive: true });
    this.el.addEventListener('wheel', () => this.zivo(), { capture: true, passive: true });
    this.q('[data-pauza]').addEventListener('click', () => this.pauziraj(true));
    this.q('[data-brzina]').addEventListener('click', () => this.promijeniTempo({ brzina: sljedecaBrzina(this.tempo.brzina) }));
    this.q('[data-sam]').addEventListener('click', () => this.promijeniSam());
    this.q('[data-pusti]').addEventListener('click', () => { this.pusti(); this.odustani(); });
    // traka tornjeva: dodir bira toranj, prevlačenje ga spušta na mapu
    this.el.querySelectorAll<HTMLButtonElement>('.cc-slot').forEach((b) => {
      const v = b.dataset.vrsta as VrstaTornja;
      b.addEventListener('pointerdown', (e) => { if (this.st.dostupni.includes(v)) this.slotDolje(e, v); });
      // zaključan toranj kaže gdje se otključava; ako prst samo pomjera traku, nema ni dodira
      b.addEventListener('click', () => { if (!this.st.dostupni.includes(v)) { this.odustani(); this.javi(`${TORNJEVI[v].naziv}: ${malo(gdjeSeOtkljucava(v) ?? 'zaključan')}`, 3200); } });
    });
    const traka = this.q('.cc-slotovi');
    traka.addEventListener('wheel', (e) => {
      if (traka.scrollWidth <= traka.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      traka.scrollLeft += e.deltaY; // točkić miša pomjera traku
      e.preventDefault();
    }, { passive: false });
    new Geste(this.scena, {
      dodir: (x, y) => this.dodir(x, y),
      lebdi: (x, y) => { if (this.izabrana) this.pomjeriDuha(x, y); },
      odlazi: () => { if (this.duh && !this.vucem) this.duh.g.visible = false; },
      zum: () => this.osvjeziZum(),
    });
    this.el.querySelectorAll<HTMLButtonElement>('[data-zum]').forEach((b) => b.addEventListener('click', () => this.zumiraj(Number(b.dataset.zum))));
    this.q('[data-sve-kase]').addEventListener('click', () => { if (!this.pauza) this.pokupiSve(); });
    window.addEventListener('keydown', this.tipka);
    document.addEventListener('visibilitychange', this.skriveno);
    this.q('[data-panel]').addEventListener('click', (e) => this.panelKlik(e));
    this.q('[data-sposobnosti]').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-kod]');
      if (b && !this.pauza) this.sposobnost(b.dataset.kod as KodSposobnosti);
      else if ((e.target as HTMLElement).closest('[data-jos]')) { this.spStrana++; this.osvjeziSposobnosti(); }
    });
  }

  /** Kad se aplikacija skloni (poziv, drugi tab), igra staje sama. */
  private skriveno = () => {
    if (document.hidden && !this.pauza) this.pauziraj(true);
    else if (!document.hidden) this.probudi(); // telefon zna isprazniti platno dok je aplikacija u pozadini
  };

  private zatvoriPrirucnik(): void {
    this.prirucnik?.destroy();
    this.prirucnik = null;
    this.q<HTMLButtonElement>('[data-a="prirucnik"]')?.focus();
  }

  private zivo(): void { this.zivoDo = performance.now() + ZIVO_MS; }

  private tipka = (e: KeyboardEvent) => {
    this.zivo();
    if (this.prirucnik) { if (e.key === 'Escape') this.zatvoriPrirucnik(); return; }
    if (e.key === 'Escape') { if (this.izabrana) this.odustani(); else if (this.odabran !== null) this.zatvoriPanel(); else this.pauziraj(!this.pauza); }
    if (/^[1-9]$/.test(e.key) && !this.pauza) { const s = sposobnosti(this.st)[Number(e.key) - 1]; if (s) this.sposobnost(s.kod); }
    if (!this.pauza) {
      if (e.key === '+' || e.key === '=') this.zumiraj(1);
      else if (e.key === '-') this.zumiraj(-1);
      else if (e.key === '0') { this.scena.postaviZum(PUN, true); this.osvjeziZum(); }
      else if (/^Arrow/.test(e.key) && this.scena.zumKojiSlijedi.z > 1) {
        const k = 90; e.preventDefault();
        this.scena.povuci(e.key === 'ArrowLeft' ? k : e.key === 'ArrowRight' ? -k : 0, e.key === 'ArrowUp' ? k : e.key === 'ArrowDown' ? -k : 0, true);
      }
    }
    if (e.key === ' ' && this.st.faza === 'priprema' && !this.pauza && document.activeElement === document.body) { e.preventDefault(); this.q<HTMLButtonElement>('[data-pusti]').click(); }
  };

  private vucem = false;
  /** Gdje je prst dok se toranj vuče s trake. */
  private prst: { x: number; y: number } | null = null;
  /**
   * Prst na traci tornjeva: dodir bira toranj (ili odustaje od već izabranog), prevlačenje ga nosi na
   * mapu. Kad je traka duža od ekrana, pokret ulijevo ili udesno pomjera traku: tada preglednik
   * preuzme prst (`pointercancel`) i ništa se ne izabere.
   */
  private slotDolje(e: PointerEvent, v: VrstaTornja): void {
    if (this.st.faza === 'pobjeda' || this.st.faza === 'poraz') return;
    const vec = this.izabrana === v;
    const x0 = e.clientX, y0 = e.clientY;
    let pomaknut = false;
    const pomak = (m: PointerEvent) => {
      if (!pomaknut) {
        if (Math.hypot(m.clientX - x0, m.clientY - y0) <= 10) return;
        pomaknut = true;
        this.izaberi(v);
      }
      this.vucem = true;
      this.prst = { x: m.clientX, y: m.clientY };
      this.pomjeriDuha(m.clientX, m.clientY);
    };
    const gore = (u: PointerEvent) => {
      window.removeEventListener('pointermove', pomak);
      window.removeEventListener('pointerup', gore);
      window.removeEventListener('pointercancel', gore);
      this.vucem = false;
      this.prst = null;
      if (pomaknut) {
        const r = this.scena.renderer.domElement.getBoundingClientRect();
        const naMapi = u.clientX >= r.left && u.clientX <= r.right && u.clientY >= r.top && u.clientY <= r.bottom;
        if (naMapi && u.type === 'pointerup') this.spusti(u.clientX, u.clientY); else this.odustani();
      } else if (u.type === 'pointerup') { if (vec) this.odustani(); else { this.izaberi(v); this.el.querySelector('.cc-slot.cc-izabran')?.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' }); } }
    };
    window.addEventListener('pointermove', pomak);
    window.addEventListener('pointerup', gore);
    window.addEventListener('pointercancel', gore);
  }

  private izaberi(v: VrstaTornja): void {
    this.zatvoriPanel();
    this.izabrana = v;
    this.el.querySelectorAll('.cc-slot').forEach((b) => b.classList.toggle('cc-izabran', (b as HTMLElement).dataset.vrsta === v));
    if (this.duh?.vrsta !== v) {
      if (this.duh) this.scena.scene.remove(this.duh.g);
      this.duh = this.napraviDuha(v);
      this.scena.scene.add(this.duh.g);
    }
    this.duh!.g.visible = false;
    this.pokaziTlo();
    const granica = granicaTornjeva(this.st, v);
    if (granica) this.javi(this.granica(granica));
    else if (this.st.novac < cijenaTornja(this.st, v)) this.javi('Nema dovoljno KM za ovaj toranj');
    else this.javi('Dodirni mjesto na mapi ili prevuci toranj');
  }

  /** Zašto zadatak ne da još jedan toranj. */
  private granica(razlog: 'previse' | 'jedan'): string {
    return razlog === 'jedan' ? 'U ovom zadatku svaki toranj ide samo jednom' : `U ovom zadatku smiju biti najviše ${this.st.zadatak!.pravila.najviseTornjeva} tornja`;
  }

  private odustani(): void {
    this.izabrana = null;
    this.el.querySelectorAll('.cc-slot').forEach((b) => b.classList.remove('cc-izabran'));
    if (this.duh) this.duh.g.visible = false;
    this.tlo.visible = false;
  }

  /** Najbliže slobodno mjesto do (x, z), najviše 4 m dalje (lakše na telefonu). */
  private mjesto(x: number, z: number): { x: number; z: number } | null {
    if (slobodnoMjesto(this.st, x, z)) return { x, z };
    for (let r = 0.75; r <= 4; r += 0.75) {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
        if (slobodnoMjesto(this.st, px, pz)) return { x: px, z: pz };
      }
    }
    return null;
  }

  private pomjeriDuha(cx: number, cy: number): void {
    if (!this.izabrana || !this.duh) return;
    const p = this.scena.naTlu(cx, cy);
    if (!p) { this.duh.g.visible = false; return; }
    const m = this.mjesto(p.x, p.z);
    const ok = !!m && this.st.novac >= cijenaTornja(this.st, this.izabrana) && !granicaTornjeva(this.st, this.izabrana);
    const q = m ?? p;
    this.duh.g.visible = true;
    this.duh.g.position.set(q.x, 0, q.z);
    this.duh.ok = ok;
  }

  private spusti(cx: number, cy: number): void {
    const v = this.izabrana;
    if (!v) return;
    const p = this.scena.naTlu(cx, cy);
    const m = p && this.mjesto(p.x, p.z);
    if (!m) { this.javi('Ovdje ne može: toranj ide na slobodno tlo uz put'); this.o.zvuk.ne(); this.pomjeriDuha(cx, cy); return; }
    const r = postaviToranj(this.st, v, m.x, m.z);
    if (!r.ok) {
      this.o.zvuk.ne();
      this.javi(r.razlog === 'previse' || r.razlog === 'jedan' ? this.granica(r.razlog) : r.razlog === 'novac' ? 'Nema dovoljno KM' : r.razlog === 'mjesto' ? 'Ovdje ne može' : 'Toranj još nije otključan');
      return;
    }
    this.o.zvuk.postavi();
    this.odustani();
  }

  private dodir(cx: number, cy: number): void {
    if (this.izabrana) { this.spusti(cx, cy); return; }
    const p = this.scena.naTlu(cx, cy);
    if (!p) return;
    let naj: Toranj | null = null, d = 7.5;
    for (const tw of this.st.tornjevi) { const dd = Math.hypot(tw.x - p.x, tw.z - p.z); if (dd < d) { d = dd; naj = tw; } }
    if (naj) this.otvoriPanel(naj.id); else this.zatvoriPanel();
  }

  // ---------------- domet i duh ----------------

  private napraviTlo(): THREE.InstancedMesh {
    const S = this.o.mapa.slobodno;
    const g = new THREE.PlaneGeometry(S.korak * 0.94, S.korak * 0.94); g.rotateX(-Math.PI / 2);
    const im = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#4fcf63', transparent: true, opacity: 0.5, depthWrite: false }), S.sirina * S.visina);
    im.renderOrder = 1; im.frustumCulled = false; im.count = 0; im.visible = false;
    return im;
  }

  /** Pokaži sva mjesta na koja toranj sada može stati. */
  private pokaziTlo(): void {
    const S = this.o.mapa.slobodno, m = new THREE.Matrix4();
    let n = 0;
    for (let j = 0; j < S.visina; j++) for (let i = 0; i < S.sirina; i++) {
      if (S.redovi[j][i] !== '.') continue;
      const x = S.x0 + (i + 0.5) * S.korak, z = S.z0 + (j + 0.5) * S.korak;
      if (!slobodnoMjesto(this.st, x, z)) continue;
      this.tlo.setMatrixAt(n++, m.makeTranslation(x, 0.34, z));
    }
    this.tlo.count = n;
    this.tlo.instanceMatrix.needsUpdate = true;
    this.tlo.visible = true;
  }

  private napraviDuha(v: VrstaTornja): Duh {
    const g = new THREE.Group(), model = toranjKaoGrupa(v), Z = zajednicki(), D = (this.duhMat ??= materijaliDuha());
    model.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = m.material === Z.n ? D.n : D.p; m.castShadow = false; m.renderOrder = 3; } });
    g.add(model);
    g.visible = false;
    return { g, vrsta: v, ok: false };
  }
  private duhMat: { n: THREE.Material; p: THREE.Material } | null = null;

  // ---------------- panel tornja ----------------

  private otvoriPanel(id: number): void {
    this.odabran = id;
    this.popuniPanel();
    this.q('[data-panel]').hidden = false;
  }

  private zatvoriPanel(): void {
    this.odabran = null;
    this.q('[data-panel]').hidden = true;
  }

  /** Šta Suvenirnica donosi na kraju talasa, s turom i sezonom. */
  private opisZarade(tw: Toranj): string {
    const s = statTornja(tw), { iznos, vrsta } = zaradaTornja(this.st, tw);
    const tura = s.tura ? ` Tura: ${vrsta} od ${s.tura.vrsta} vrste majstora (+${vrsta * s.tura.iznos} KM).` : '';
    return `${s.kasa ? `U kasu stavi ${fmt(iznos)} KM` : `Donosi ${fmt(iznos)} KM`} na kraju talasa.${tura}`;
  }

  private popuniPanel(): void {
    const tw = this.st.tornjevi.find((t) => t.id === this.odabran);
    if (!tw) { this.zatvoriPanel(); return; }
    const pod = TORNJEVI[tw.vrsta], s = statTornja(tw), st = this.st;
    const prodaja = Math.round(tw.ulozeno * 0.7) + tw.kasa;
    const mete = tw.odnesen
      ? `<div class="cc-parking"><span><b>Na parkingu</b>Odnio ga je Veliki pauk, pa ne radi. Vraća se na kraju talasa.</span><button class="cc-kupi${st.novac < CIJENA_PARKINGA ? ' cc-siromah' : ''}" data-parking>Vrati · ${CIJENA_PARKINGA} KM</button></div>`
      : s.takt ? '<p class="cc-opis">Svira svima u krugu odjednom, pa ne bira koga gađa.</p>'
      : s.meta > 0
      ? `<div class="cc-mete" role="group" aria-label="Koga gađa">${METE.map((m) => `<button data-meta="${m}" aria-pressed="${tw.meta === m}">${NAZIV_METE[m]}</button>`).join('')}</div>`
      : s.figure ? `<p class="cc-opis">Na putu: <b>${st.figure.filter((g) => g.toranj === tw.id).length} od ${s.figure.najvise}</b> figura. Koje niko ne obori, ostaju za sljedeći talas.</p>`
      : `<p class="cc-opis">${this.opisZarade(tw)}</p>`;
    const sve = kase(st);
    const kasa = s.kasa
      ? `<div class="cc-kasa"><span>Kasa: <b>${fmt(tw.kasa)}</b> / ${fmt(s.kasa.max)} KM · raste ${Math.round(s.kasa.rast * 100)} % po talasu</span><button data-kasa ${tw.kasa > 0 ? '' : 'disabled'}>Pokupi</button>${sve.broj > 1 ? `<button class="cc-sve" data-kase ${sve.ukupno > 0 ? '' : 'disabled'}>Pokupi iz svih kasa (${sve.broj}) · ${fmt(sve.ukupno)} KM</button>` : ''}</div>`
      : '';
    const bezNadogradnji = !!st.zadatak?.pravila.bezNadogradnji;
    const grane = bezNadogradnji ? '<p class="cc-opis">U ovom zadatku nema nadogradnji.</p>' : NADOGRADNJE[tw.vrsta].map((g, i) => {
      const nivo = tw.grane[i], druga = tw.grane[1 - i];
      const tacke = g.koraci.map((_, j) => `<i class="${j < nivo ? 'cc-da' : dozvoljeno(j + 1, druga) ? '' : 'cc-brava'}"></i>`).join('');
      let tijelo: string;
      if (nivo >= 4) tijelo = `<p class="cc-gotovo">Sve nadogradnje grane</p>`;
      else if (!dozvoljeno(nivo + 1, druga)) tijelo = `<p class="cc-zakljucano">${IKONE.brava}Zaključano: druga grana je već preko 2 (najviše 4/2)</p>`;
      else {
        const k = g.koraci[nivo], c = cijenaNadogradnje(st, tw, i as 0 | 1)!;
        tijelo = `<b>${k.naziv}</b><small>${k.opis}</small><button class="cc-kupi${st.novac < c ? ' cc-siromah' : ''}" data-grana="${i}">${fmt(c)} KM</button>`;
      }
      return `<div class="cc-grana"><div class="cc-gnaslov"><span>${g.naziv}</span><span class="cc-tacke" aria-label="${nivo} od 4">${tacke}</span></div>${tijelo}</div>`;
    }).join('');
    const html = `
      <div class="cc-ph"><img src="${this.slike.tornjevi[tw.vrsta]}" alt=""><div><h4>${pod.naziv}</h4><small>${s.meta > 0 || s.figure ? `Oborio: ${tw.pobijedio}` : 'Ne napada'} · ${tw.grane[0]}/${tw.grane[1]}</small></div>
      ${tw.odnesen || !smijeProdati(st) ? '<span class="cc-prodaj-ne"></span>' : `<button class="cc-prodaj" data-prodaj>Prodaj · ${fmt(prodaja)} KM</button>`}<button class="cc-ikona cc-zatvori" data-zatvori aria-label="Zatvori">${IKONE.x}</button></div>
      ${mete}${kasa}<div class="cc-grane${bezNadogradnji ? ' cc-bez' : ''}">${grane}</div>`;
    const p = this.q('[data-panel]');
    if (p.dataset.html !== html) { p.innerHTML = html; p.dataset.html = html; }
  }

  private panelKlik(e: Event): void {
    const b = (e.target as HTMLElement).closest('button');
    if (!b || this.odabran === null) return;
    if (b.dataset.zatvori !== undefined) this.zatvoriPanel();
    else if (b.dataset.prodaj !== undefined) {
      const iznos = prodajToranj(this.st, this.odabran);
      if (iznos !== null) { this.javi(`Prodano: +${fmt(iznos)} KM`); this.o.zvuk.pare(); }
      this.zatvoriPanel();
    } else if (b.dataset.meta) { promijeniMetu(this.st, this.odabran, b.dataset.meta as Meta); this.popuniPanel(); }
    else if (b.dataset.grana) {
      const r = nadogradi(this.st, this.odabran, Number(b.dataset.grana) as 0 | 1);
      if (r.ok) { this.javi(`${r.korak.naziv}${r.korak.izmjene.sposobnost ? ': novo dugme gore desno' : ''}`); this.o.zvuk.nadogradi(); }
      else {
        this.o.zvuk.ne();
        this.javi(r.razlog === 'novac' ? 'Nema dovoljno KM' : r.razlog === 'zakljucano' ? 'Zaključano: najviše 4/2 ili 2/4' : 'Ne može');
      }
      this.popuniPanel();
    } else if (b.dataset.parking !== undefined) {
      if (platiParking(this.st, this.odabran) !== null) { this.javi('Vraćen s parkinga: do kraja talasa ga više ne dira'); this.o.zvuk.pare(); this.o.zvuk.postavi(); }
      else { this.o.zvuk.ne(); this.javi('Nema dovoljno KM'); }
      this.popuniPanel();
    } else if (b.dataset.kase !== undefined) { this.pokupiSve(); this.popuniPanel(); }
    else if (b.dataset.kasa !== undefined) {
      const tw = this.st.tornjevi.find((t) => t.id === this.odabran);
      const iznos = isprazniKasu(this.st, this.odabran);
      if (iznos !== null && tw) { this.fx.km(tw.x, 10, tw.z, iznos); this.o.zvuk.pare(); }
      this.popuniPanel();
    }
  }

  // ---------------- pauza i kraj ----------------

  private prozor(html: string, akcije: Record<string, () => void>): void {
    const p = this.q('[data-prozor]');
    p.innerHTML = `<div class="cc-karta" role="dialog" aria-modal="true">${html}</div>`;
    p.classList.toggle('cc-slavi', html.startsWith('<div class="cc-medalja'));
    p.hidden = false;
    p.querySelectorAll<HTMLButtonElement>('[data-a]').forEach((b) => b.addEventListener('click', () => akcije[b.dataset.a!]()));
    p.querySelector<HTMLButtonElement>('[data-a]')?.focus();
  }
  private zatvoriProzor(): void { this.q('[data-prozor]').hidden = true; }

  private pauziraj(da: boolean): void {
    if (this.st.faza === 'pobjeda' || this.st.faza === 'poraz') return;
    this.pauza = da;
    this.probudi();
    if (!da) { this.zatvoriProzor(); return; }
    const z = this.o.zadatak;
    this.prozor(`<h3>Pauza</h3><p>${z ? `<b>${z.naziv}</b> · ${this.o.mapa.naziv}<br>${z.opis}` : `${this.o.mapa.naziv} · ${NAZIV_TEZINE[this.o.tezina]}`}</p>
      <div class="cc-dugmad"><button class="cc-glavno" data-a="nastavi">Nastavi</button><button data-a="prirucnik">Priručnik</button><button data-a="kvalitet">Grafika: ${this.scena.visokKvalitet ? 'Visoka' : 'Niska'}</button><button data-a="meni">Izbor mape</button><button data-a="izlaz">Izađi iz igre</button></div>
      <p class="cc-izvor">Ulice i zgrade: © OpenStreetMap contributors (ODbL)</p>`, {
      nastavi: () => this.pauziraj(false),
      kvalitet: () => { this.postaviGrafiku(this.scena.visokKvalitet ? 'niska' : 'visoka'); this.pauziraj(true); },
      prirucnik: () => { this.prirucnik = new Prirucnik(this.el, { tezina: this.st.tezina, cetvrt: this.o.mapa.cetvrt, dostupni: this.st.dostupni, zatvori: () => this.zatvoriPrirucnik() }); },
      meni: () => this.o.uMeni(),
      izlaz: () => this.o.izadji(),
    });
  }

  /** Izbor igrača: vrijedi odmah (osim antialiasa, koji se mijenja od sljedeće partije) i pamti se. */
  private postaviGrafiku(g: Grafika): void {
    this.scena.postaviKvalitet(g === 'visoka', true);
    this.postaviNisko(g === 'niska');
    this.o.sacuvajGrafiku?.(g);
  }

  private kraj(pobjeda: boolean): void {
    this.odustani();
    this.zatvoriPanel();
    const st = this.st;
    if (this.o.zadatak) { this.krajZadatka(this.o.zadatak, pobjeda); return; }
    if (pobjeda) {
      // poslije pobjede nema šta nastaviti, osim Slobodne igre (ona se opet sačuva na početku talasa)
      this.o.sacuvaj(null);
      this.o.zvuk.pobjeda();
      this.fx.slavlje();
      const novo = this.o.pobjeda(st.tezina);
      // novi tornjevi se mogu koristiti odmah, i u Slobodnoj igri
      st.dostupni = VRSTE_TORNJEVA.filter((v) => st.dostupni.includes(v) || novo.tornjevi.includes(v));
      this.osvjeziHud(true);
      const mape = novo.mape.map((id) => opisMape(id)!);
      const otkljucano = [
        ...mape.filter((m) => m.cetvrt === this.o.mapa.cetvrt).map((m) => `mapa <b>${m.naziv}</b>`),
        // nova četvrt se otvori cijela, pa se ne nabrajaju njene mape
        ...new Set(mape.filter((m) => m.cetvrt !== this.o.mapa.cetvrt).map((m) => `četvrt <b>${nazivCetvrti(m.cetvrt)}</b>`)),
        ...novo.tornjevi.map((v) => `toranj <b>${TORNJEVI[v].naziv}</b>`),
        ...(novo.zadaci ? [`<b>${zadaciMape(this.o.mapa.id).length} zadatka</b> na ovoj mapi`] : []),
      ];
      this.prozor(`<div class="cc-medalja cc-medalja-${st.tezina}" aria-hidden="true"></div>
        <h3>Pobjeda!</h3><p>Mapa ${this.o.mapa.naziv} je odbranjena: preživjeli ste svih ${st.brojTalasa} talasa na težini ${NAZIV_TEZINE[st.tezina]}.</p>
        ${novo.medalja ? `<p class="cc-novo">Nova medalja: ${this.o.mapa.naziv}, ${NAZIV_TEZINE[st.tezina]}</p>` : ''}
        ${otkljucano.length ? `<p class="cc-novo">Otključano: ${nabroj(otkljucano)}</p>` : ''}
        <div class="cc-dugmad"><button class="cc-glavno" data-a="slobodno">Slobodna igra</button><button data-a="meni">Izbor mape</button></div>`, {
        slobodno: () => { nastaviSlobodno(this.st); this.zatvoriProzor(); this.javi('Slobodna igra: talasi su sve jači'); },
        meni: () => this.o.uMeni(),
      });
      return;
    }
    this.o.zvuk.poraz();
    const mozeOd = !!this.snimak && !this.povratakIskoristen;
    // izgubljena partija ostaje sačuvana samo dok ima povratak (nastavak iz menija ga troši)
    this.o.sacuvaj(mozeOd ? { snimak: this.snimak!, povratak: false, poraz: true } : null);
    this.prozor(`<div class="cc-razbijen" aria-hidden="true">${IKONE.razbijen}</div><h3>Razbijeni fildžani</h3><p>Policija je prošla u talasu ${st.talas}.</p>
      <div class="cc-dugmad">${mozeOd ? `<button class="cc-glavno" data-a="od">Probaj od talasa ${this.snimak!.talas + 1}</button>` : ''}<button ${mozeOd ? '' : 'class="cc-glavno"'} data-a="ponovo">Probaj ponovo od početka</button><button data-a="meni">Izbor mape</button></div>
      ${mozeOd ? '<p class="cc-opis">Od posljednjeg talasa se može nastaviti jednom u partiji.</p>' : ''}`, {
      od: () => {
        this.povratakIskoristen = true;
        this.o.sacuvaj({ snimak: this.snimak!, povratak: true, poraz: false });
        this.restart(this.snimak!);
      },
      ponovo: () => { this.povratakIskoristen = false; this.snimak = null; this.o.sacuvaj(null); this.restart(null); },
      meni: () => this.o.uMeni(),
    });
  }

  /** Kraj zadatka: pečat, ili šta je nedostajalo. Nema nastavka od talasa, jer je kratak. */
  private krajZadatka(z: Zadatak, uspjeh: boolean): void {
    const st = this.st, c = stanjeCilja(st), karta = this.o.mapa.naziv;
    this.osvjeziHud(true);
    const akcije = { ponovo: () => this.restart(null), meni: () => this.o.uMeni() };
    if (uspjeh) {
      this.o.zvuk.pobjeda();
      this.fx.slavlje();
      const nov = this.o.pecat?.() ?? false;
      this.prozor(`<div class="cc-medalja-pecat" aria-hidden="true">${IKONE.pecat}</div><h3>${z.naziv}: uspjeh!</h3>
        <p>${karta}: odbijeno je svih ${st.brojTalasa} talasa, a ostalo ti je ${fildzanRijec(st.zivoti)}.</p>
        ${nov ? '<p class="cc-novo">Nov pečat! Na rang-listi vrijedi kao medalja.</p>' : ''}
        <div class="cc-dugmad"><button class="cc-glavno" data-a="meni">Nazad na zadatke</button><button data-a="ponovo">Igraj opet</button></div>`, akcije);
      return;
    }
    this.o.zvuk.poraz();
    // svi talasi su prošli, ali cilj nije ispunjen
    const cilj = st.zivoti > 0 ? z.cilj : undefined;
    const zasto = !cilj || !c ? `Policija je prošla u talasu ${st.talas} od ${st.brojTalasa}.`
      : cilj.vrsta === 'zarada' ? `Talasi su odbijeni, ali zarada je ${fmt(c.ima)} od ${fmt(c.treba)} KM.` : `Talasi su odbijeni, ali šteta ${NAZIV_STETE[cilj.tip]} je ${c.ima} % od potrebnih ${c.treba} %.`;
    this.prozor(`${cilj ? '' : `<div class="cc-razbijen" aria-hidden="true">${IKONE.razbijen}</div>`}<h3>${cilj ? 'Zamalo!' : 'Razbijeni fildžani'}</h3><p>${zasto}</p><p class="cc-opis">${z.naziv}: ${z.opis}</p>
      <div class="cc-dugmad"><button class="cc-glavno" data-a="ponovo">Probaj ponovo</button><button data-a="meni">Nazad na zadatke</button></div>`, akcije);
  }

  /** Nova partija ili nastavak snimka, s tornjevima koji su sada otključani. */
  private nova(snimak: Snimak | null): Stanje {
    if (!snimak) return novaIgra(this.o.mapa, this.o.tezina, { seed: (Date.now() % 1e9) | 0, dostupni: this.o.dostupni, zadatak: this.o.zadatak });
    const st = ucitaj(this.o.mapa, snimak);
    st.dostupni = VRSTE_TORNJEVA.filter((v) => st.dostupni.includes(v) || this.o.dostupni.includes(v));
    return st;
  }

  /** Nova partija na istoj sceni (od početka ili od snimka). */
  private restart(snimak: Snimak | null): void {
    this.majstori.ocisti(); this.figure.ocisti(); this.protivnici.ocisti(); this.parking.ocisti(); this.fx.ocisti();
    this.st = this.nova(snimak);
    this.najavljeni.clear();
    this.samZa = 0;
    this.pauza = false;
    this.probudi();
    this.zatvoriProzor();
    this.scena.postaviDoba(this.doba(this.st.talas + 1), true);
    this.osvjeziHud(true);
    if (this.o.zadatak) this.najaviZadatak(this.o.zadatak);
    else this.javi(snimak ? `Nastavak prije talasa ${snimak.talas + 1}` : 'Nova partija');
  }

  destroy(): void {
    this.prirucnik?.destroy();
    cancelAnimationFrame(this.raf);
    clearTimeout(this.poruka);
    window.removeEventListener('keydown', this.tipka);
    document.removeEventListener('visibilitychange', this.skriveno);
    this.ro.disconnect();
    this.fx.dispose();
    this.gomila.dispose();
    this.duhMat?.n.dispose(); this.duhMat?.p.dispose();
    this.scena.dispose();
    this.el.remove();
  }
}

