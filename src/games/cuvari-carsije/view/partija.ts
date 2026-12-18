/**
 * Ekran igre: 3D mapa, gornja traka (KM, fildžani, talas), traka tornjeva, „Pusti ih!“, ×2,
 * pauza, panel tornja s nadogradnjama, dugmad sposobnosti, sitniš i kraj partije. Logika ide u fiksnim koracima (`korak`, 60 u sekundi
 * igre), a prikaz samo čita stanje.
 */
import * as THREE from 'three';
import { NADOGRADNJE, type KodSposobnosti } from '../data/nadogradnje';
import { PROTIVNICI } from '../data/protivnici';
import { TORNJEVI } from '../data/tornjevi';
import {
  DT, cijenaNadogradnje, cijenaTornja, isprazniKasu, korak, nadogradi, nastaviSlobodno, novaIgra, pokupiSitnis, postaviToranj,
  prodajToranj, promijeniMetu, pustiTalas, sacuvaj, slobodnoMjesto, sposobnosti, ucitaj, upotrijebi, type Snimak,
} from '../logic/igra';
import { type Novo, trebaZaToranj } from '../logic/napredak';
import { stazeMape } from '../logic/put';
import { dozvoljeno, statTornja } from '../logic/statistika';
import { METE, VRSTE_TORNJEVA, type Dogadjaj, type Meta, type Protivnik, type Stanje, type Tezina, type Toranj, type VrstaProtivnika, type VrstaTornja } from '../logic/types';
import { PRVI_TALAS } from '../data/talasi';
import { mapaPoId } from '../maps';
import type { Mapa } from '../maps/types';
import type { Grafika, SacuvanaPartija } from './cuvanje';
import { MOST_Y } from './grad';
import { HODA, kljucModela, napraviProtivnike, rotacije } from './likovi';
import { Efekti, visinaMete } from './fx';
import { hsh } from './kit';
import { Scena, dobaZaTalas } from './scena';
import { Prirucnik } from './prirucnik';
import { Gomila } from './spoji';
import { type ModelTornja, kljucTornja, krila, napraviToranj, slicice } from './tornjevi';
import { IKONE, NAZIV_TEZINE, SAVJET_PROTIVNIKA } from './tekst';
import type { CcZvuk } from './zvuk';

/** Ovi se ne najavljuju: prvi talasi imaju svoju poruku, a džip izlazi iz kolone. */
const BEZ_NAJAVE: VrstaProtivnika[] = ['parking', 'patrola', 'dzip'];
const NAZIV_METE: Record<Meta, string> = { prvi: 'Prvi', zadnji: 'Zadnji', najjaci: 'Najjači', najblizi: 'Najbliži' };
/** Boja protivnika po stanju (množi njegove boje). */
const BOJA = {
  bez: new THREE.Color(1, 1, 1), led: new THREE.Color(0.6, 0.86, 1.4), vatra: new THREE.Color(1.4, 0.78, 0.5),
  oznaka: new THREE.Color(1.35, 0.7, 0.7), sporo: new THREE.Color(0.8, 0.95, 1.15),
};
const bojaProtivnika = (p: Protivnik) =>
  p.zaledjen > 0 ? BOJA.led : p.gori > 0 ? BOJA.vatra : p.oznacen > 0 ? BOJA.oznaka : p.usporen > 0 ? BOJA.sporo : BOJA.bez;
const ODBIJENA_SPOSOBNOST = { nema: 'Nema te sposobnosti', 'puni-se': 'Još se puni', 'nije-talas': 'Radi samo dok traje talas', 'nema-protivnika': 'Nema koga' } as const;
/** 4808 → „4.808“ (ne oslanja se na jezik preglednika). */
const fmt = (n: number) => String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

export interface PartijaOpcije {
  mapa: Mapa;
  tezina: Tezina;
  /** Otključani tornjevi (plan §8). */
  dostupni: VrstaTornja[];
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
}

interface Duh { g: THREE.Group; prsten: THREE.Mesh; vrsta: VrstaTornja }

export class Partija {
  readonly el: HTMLDivElement;
  private st: Stanje;
  private scena: Scena;
  private gomila: Gomila;
  private fx: Efekti;
  private rot: { a: THREE.MeshStandardMaterial[]; b: THREE.MeshStandardMaterial[] };
  private modeli = new Map<number, ModelTornja & { zamah: number; kljuc: string }>();
  private spKljuc = '';
  private prirucnik: Prirucnik | null = null;
  private slike: Record<string, string>;
  private izabrana: VrstaTornja | null = null;
  private odabran: number | null = null;
  private duh: Duh | null = null;
  private domet: THREE.Group;
  /** Zelena mjesta na koja toranj može stati (vide se dok se toranj postavlja). */
  private tlo: THREE.InstancedMesh;
  private brzina = 1;
  private pauza = false;
  private akum = 0;
  private tVis = 0;
  private zadnje = 0;
  private raf = 0;
  private snimak: Snimak | null = null;
  private povratakIskoristen = false;
  /** Protivnici čiji je savjet već pokazan u ovoj partiji. */
  private najavljeni = new Set<VrstaProtivnika>();
  private poruka: ReturnType<typeof setTimeout> | undefined;
  private ro: ResizeObserver;
  private mostovi: [number, number][][];
  private hud = { novac: -1, zivoti: -1, talas: '', faza: '' };
  private q = <T extends HTMLElement = HTMLElement>(s: string) => this.el.querySelector<T>(s)!;

  constructor(roditelj: HTMLElement, private o: PartijaOpcije) {
    const snimak = o.sacuvana?.snimak ?? null;
    this.st = this.nova(snimak);
    if (o.sacuvana) {
      this.snimak = snimak;
      // nastavak poslije poraza je jedini povratak u toj partiji
      this.povratakIskoristen = o.sacuvana.povratak || o.sacuvana.poraz;
      if (o.sacuvana.poraz) o.sacuvaj({ snimak: snimak!, povratak: true, poraz: false });
    }
    this.el = document.createElement('div');
    this.el.className = 'cc-igra';
    this.el.innerHTML = `
      <header class="cc-top">
        <span class="cc-stat" data-km title="KM">${IKONE.km}<b></b></span>
        <span class="cc-stat" data-zivoti title="Fildžani (životi)">${IKONE.fildzan}<b></b></span>
        <span class="cc-stat cc-talas" data-talas></span>
        <button class="cc-ikona" data-pauza aria-label="Pauza">${IKONE.pauza}</button>
      </header>
      <div class="cc-mapa" data-mapa>
        <div class="cc-fx" data-fx></div>
        <div class="cc-boss" data-boss hidden><b></b><i><span></span></i></div>
        <div class="cc-poruka" data-poruka role="status" hidden></div>
        <div class="cc-sposobnosti" data-sposobnosti></div>
        <div class="cc-panel" data-panel hidden></div>
      </div>
      <footer class="cc-dno">
        <div class="cc-slotovi">${VRSTE_TORNJEVA.map((v) => `<button class="cc-slot" data-vrsta="${v}"><img alt=""><b>${TORNJEVI[v].naziv.replace(' s oklagijom', '')}</b><i></i></button>`).join('')}</div>
        <div class="cc-akcije"><button class="cc-brzina" data-brzina aria-label="Brzina igre">×1</button><button class="cc-pusti" data-pusti>Pusti ih!</button></div>
      </footer>
      <div class="cc-prozor" data-prozor hidden></div>`;
    roditelj.append(this.el);

    const mapaEl = this.q('[data-mapa]');
    this.scena = new Scena(mapaEl, o.mapa, {
      grafika: o.grafika,
      naNisko: () => { this.fx.nisko = true; o.sacuvajGrafiku?.('niska'); },
    });
    mapaEl.prepend(this.scena.renderer.domElement);
    const varijante = napraviProtivnike();
    this.gomila = new Gomila(this.scena.scene);
    for (const [k, v] of varijante) this.gomila.dodaj(k, v);
    this.rot = rotacije(varijante);
    this.fx = new Efekti(this.scena, this.q('[data-fx]'));
    this.fx.nisko = !this.scena.visokKvalitet;
    this.domet = this.napraviDomet();
    this.scena.scene.add(this.domet);
    this.tlo = this.napraviTlo();
    this.scena.scene.add(this.tlo);
    this.mostovi = stazeMape(o.mapa).map((_, i) => o.mapa.putevi[i].mostovi);
    this.slike = slicice(VRSTE_TORNJEVA);
    this.el.querySelectorAll<HTMLButtonElement>('.cc-slot').forEach((b) => { b.querySelector('img')!.src = this.slike[b.dataset.vrsta!]; });
    this.scena.postaviDoba(dobaZaTalas(Math.max(1, this.st.talas + 1)), true);

    this.vezi();
    this.ro = new ResizeObserver(() => this.scena.velicina());
    this.ro.observe(mapaEl);
    this.osvjeziHud(true);
    this.zadnje = performance.now();
    this.raf = requestAnimationFrame(this.petlja);
    // za probu u pregledniku (samo razvojni server)
    if (import.meta.env.DEV) (window as unknown as { ccPartija: Partija }).ccPartija = this;
    if (!snimak) this.javi('Postavi majstore uz put, pa „Pusti ih!“', 3500);
    else this.javi(`Nastavak prije talasa ${snimak.talas + 1}`);
  }

  // ---------------- petlja ----------------

  private petlja = (sad: number) => {
    const stvarno = Math.max(0, (sad - this.zadnje) / 1000);
    const dt = Math.min(0.1, stvarno);
    this.zadnje = sad;
    if (!this.pauza && this.st.faza === 'talas') {
      this.akum += dt * this.brzina;
      let n = 0;
      while (this.akum >= DT && n < 16 && this.st.faza === 'talas') { this.obradi(korak(this.st)); this.akum -= DT; n++; }
      if (n === 16) this.akum = 0;
    } else this.akum = 0;
    const dtv = this.pauza ? 0 : dt * this.brzina;
    this.tVis += dtv;
    this.crtaj(dtv, Math.min(1, stvarno));
    this.osvjeziHud();
    this.raf = requestAnimationFrame(this.petlja);
  };

  private obradi(ev: Dogadjaj[]): void {
    for (const e of ev) {
      if (e.t === 'pao') {
        const v = PROTIVNICI[e.vrsta];
        const y = v.leti ? visinaMete(e.vrsta) - 2 : 0;
        const veliki = !!v.boss || e.vrsta === 'pauk' || e.vrsta === 'marica' || e.vrsta === 'dzip';
        this.fx.puf(e.x, y, e.z, veliki);
        this.fx.km(e.x, y + 8, e.z, e.km);
        this.o.zvuk.puf(veliki);
      } else if (e.t === 'prosao') {
        this.o.zvuk.fildzan();
        const s = this.q('[data-zivoti]');
        s.classList.remove('cc-udarac'); void s.offsetWidth; s.classList.add('cc-udarac');
      } else if (e.t === 'napad') {
        const m = this.modeli.get(e.toranj);
        if (m) m.zamah = 0.3;
      } else if (e.t === 'omama') {
        const k = this.st.protivnici.find((p) => p.id === e.od);
        if (k) this.fx.oblacic(k.x, 14, k.z, 'Svi stoj!');
        this.o.zvuk.stoj();
      } else if (e.t === 'krug') this.fx.krug(e.x, e.z, e.r, e.oblik);
      else if (e.t === 'plamen') this.fx.plamen(e.x, e.z);
      else if (e.t === 'sposobnost') {
        const tw = this.st.tornjevi.find((t) => t.id === e.toranj);
        const naziv = tw && statTornja(tw).sposobnost?.naziv;
        if (tw && naziv) this.fx.oblacic(tw.x, 16, tw.z, `${naziv}!`);
        this.o.zvuk.sposobnost(e.kod);
        if (e.kod === 'zima') this.fx.blic('rgba(210, 240, 255, 0.65)');
        else if (e.kod === 'poplava') this.fx.blic('rgba(70, 150, 210, 0.55)');
        else if (e.kod === 'pazar' && tw) this.fx.km(tw.x, 10, tw.z, 1500);
        else if (e.kod === 'sofra') this.fx.puf(e.x, 0, e.z, true);
      } else if (e.t === 'pojavio') {
        // novi protivnik u igri: kratak savjet kad se prvi put pojavi
        const p = this.st.protivnici.find((q) => q.id === e.id);
        if (p && PROTIVNICI[p.vrsta].boss) this.o.zvuk.sirena();
        if (p && !this.najavljeni.has(p.vrsta) && PRVI_TALAS[p.vrsta] === this.st.talas && !BEZ_NAJAVE.includes(p.vrsta)) {
          this.najavljeni.add(p.vrsta);
          this.javi(`Novo: ${PROTIVNICI[p.vrsta].naziv}. ${SAVJET_PROTIVNIKA[p.vrsta]}`, 6500);
        }
      } else if (e.t === 'kraj-talasa') {
        this.o.talas(e.talas);
        if (this.st.faza !== 'pobjeda') this.o.zvuk.zvono();
        const z = e.zarada ? ` · Suvenirnice +${fmt(e.zarada)}` : '';
        this.javi(`Talas ${e.talas} preživljen: +${fmt(e.bonus)} KM${z}`);
        this.scena.postaviDoba(dobaZaTalas(e.talas + 1));
      } else if (e.t === 'pobjeda') this.kraj(true);
      else if (e.t === 'poraz') this.kraj(false);
    }
  }

  private crtaj(dt: number, dtStvarno: number): void {
    const st = this.st, t = this.tVis;
    // tornjevi
    const ids = new Set<number>();
    for (const tw of st.tornjevi) {
      ids.add(tw.id);
      let m = this.modeli.get(tw.id);
      const kljuc = kljucTornja(tw.vrsta, tw.grane);
      if (!m || m.kljuc !== kljuc) {
        // nova nadogradnja: novi model (okrenut kao stari)
        const ugao = m?.turn ? m.turn.rotation.y : Math.atan2(-tw.x, -tw.z);
        if (m) { this.scena.scene.remove(m.g); this.fx.puf(tw.x, 2, tw.z, true); }
        m = { ...napraviToranj(tw.vrsta, tw.grane), zamah: 0, kljuc };
        m.g.position.set(tw.x, 0, tw.z);
        if (m.turn) m.turn.rotation.y = ugao;
        this.scena.scene.add(m.g);
        this.modeli.set(tw.id, m);
      }
      this.animirajToranj(tw, m, dt, t);
    }
    for (const [id, m] of this.modeli) if (!ids.has(id)) { this.scena.scene.remove(m.g); this.modeli.delete(id); if (this.odabran === id) this.zatvoriPanel(); }
    // protivnici
    this.gomila.pocni();
    for (const p of st.protivnici) {
      const naMostu = this.mostovi[p.put]?.some(([a, b]) => p.s > a - 2 && p.s < b + 2);
      const hoda = HODA[p.vrsta];
      const f = hsh(p.id) * 6;
      const stoji = p.omamljen > 0 || p.zaledjen > 0 || p.jede > 0;
      const y = (naMostu && !PROTIVNICI[p.vrsta].leti ? MOST_Y : 0) + (hoda && !stoji ? Math.abs(Math.sin(t * 9 + f)) * 0.12 : PROTIVNICI[p.vrsta].leti ? Math.sin(t * 2 + f) * 0.4 : 0)
        - (p.prizemljen > 0 ? 10 : 0);
      this.gomila.postavi(kljucModela(p), p.x, y, p.z, p.ugao, f, p.zaledjen > 0 ? 0 : t, hoda && !stoji, p.oprema ? 1.12 : 1, bojaProtivnika(p));
    }
    this.gomila.zavrsi();
    const on = 0.5 + 0.5 * Math.sin(t * 10), b = this.scena.beacon;
    for (const m of this.rot.a) m.emissiveIntensity = (0.4 + 2.2 * on) * b;
    for (const m of this.rot.b) m.emissiveIntensity = (0.4 + 2.2 * (1 - on)) * b;
    const tornjevi = new Map(st.tornjevi.map((x) => [x.id, x]));
    this.fx.projektili(st, tornjevi);
    this.fx.zone(st.zone, tornjevi);
    this.fx.sitnis(st.sitnis);
    this.fx.omamljeni(st.tornjevi, st.protivnici, t);
    this.fx.tick(dt);
    this.boss();
    this.scena.crtaj(dtStvarno);
  }

  private animirajToranj(tw: Toranj, m: ModelTornja & { zamah: number }, dt: number, t: number): void {
    if (m.turn) {
      const a = tw.ugao, cur = m.turn.rotation.y;
      if (tw.punjenje > 0 || tw.vrsta === 'golubar') m.turn.rotation.y = cur + (((a - cur + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 10);
      const k = m.zamah > 0 ? 1 - m.zamah / 0.3 : 0;
      m.turn.position.y = tw.vrsta === 'nana' && m.zamah > 0 ? Math.sin(Math.PI * k) * 0.5 : 0;
      m.turn.rotation.z = tw.omamljen > 0 ? Math.sin(t * 30) * 0.05 : 0;
    }
    if (m.zamah > 0) m.zamah = Math.max(0, m.zamah - dt);
    m.smoke.forEach((s, i) => {
      const k = (t * 0.35 + i / m.smoke.length) % 1;
      s.position.y = 1.05 + k * 1.6; s.position.x = Math.sin(k * 5 + i) * 0.12; s.scale.setScalar(0.6 + k * 1.6);
      (s.material as THREE.MeshStandardMaterial).opacity = 0.55 * (1 - k);
    });
    m.flyers.forEach((p, i) => {
      const a = t * 0.9 + (i * Math.PI * 2) / m.flyers.length;
      p.position.set(Math.sin(a) * 7, 12 + Math.sin(t * 2 + i) * 1.2, -0.6 + Math.cos(a) * 7);
      p.rotation.y = a + Math.PI / 2;
      krila(p).forEach((w, j) => { w.rotation.z = (j ? -1 : 1) * Math.sin(t * 14 + i) * 0.6; });
    });
  }

  private boss(): void {
    const b = this.st.protivnici.find((p) => PROTIVNICI[p.vrsta].boss);
    const el = this.q('[data-boss]');
    if (!b) { el.hidden = true; return; }
    el.hidden = false;
    el.querySelector('b')!.textContent = PROTIVNICI[b.vrsta].naziv;
    el.querySelector<HTMLElement>('span')!.style.width = `${Math.max(0, (b.hp / b.maxHp) * 100)}%`;
  }

  // ---------------- HUD ----------------

  private osvjeziHud(sve = false): void {
    const st = this.st, h = this.hud;
    if (sve || st.novac !== h.novac) {
      h.novac = st.novac;
      this.q('[data-km] b').textContent = fmt(st.novac);
      this.el.querySelectorAll<HTMLButtonElement>('.cc-slot').forEach((b) => {
        const v = b.dataset.vrsta as VrstaTornja, c = cijenaTornja(st, v);
        b.querySelector('i')!.textContent = `${fmt(c)} KM`;
        const zakljucan = !st.dostupni.includes(v);
        b.classList.toggle('cc-siromah', st.novac < c && !zakljucan);
        b.classList.toggle('cc-zakljucan', zakljucan);
        b.disabled = zakljucan;
        if (zakljucan) {
          const m = mapaPoId(trebaZaToranj(v) ?? '');
          b.querySelector('i')!.innerHTML = IKONE.brava;
          b.title = m ? `Otključava se pobjedom na mapi ${m.naziv}` : 'Zaključan';
        } else b.removeAttribute('title');
      });
      if (this.odabran !== null) this.popuniPanel();
    }
    this.osvjeziSposobnosti();
    if (sve || st.zivoti !== h.zivoti) { h.zivoti = st.zivoti; this.q('[data-zivoti] b').textContent = fmt(st.zivoti); }
    const talas = st.talas === 0 ? `Talas 0/${st.brojTalasa}` : st.slobodna || st.talas > st.brojTalasa ? `Talas ${st.talas}` : `Talas ${st.talas}/${st.brojTalasa}`;
    if (sve || talas !== h.talas) { h.talas = talas; this.q('[data-talas]').textContent = talas; }
    if (sve || st.faza !== h.faza) {
      h.faza = st.faza;
      const b = this.q<HTMLButtonElement>('[data-pusti]');
      b.disabled = st.faza !== 'priprema';
      b.textContent = st.faza === 'talas' ? 'Talas traje…' : 'Pusti ih!';
    }
  }

  /** Dugmad sposobnosti: prave se kad se promijeni spisak, a punjenje se samo osvježava. */
  private osvjeziSposobnosti(): void {
    const lista = sposobnosti(this.st);
    const el = this.q('[data-sposobnosti]');
    const kljuc = lista.map((s) => s.kod).join(',');
    if (kljuc !== this.spKljuc) {
      this.spKljuc = kljuc;
      el.innerHTML = lista.map((s, i) => `<button class="cc-sp" data-kod="${s.kod}" title="${s.naziv} (tipka ${i + 1})"><span>${s.naziv}</span><i></i></button>`).join('');
    }
    const talas = this.st.faza === 'talas';
    lista.forEach((s, i) => {
      const b = el.children[i] as HTMLButtonElement;
      const spremna = s.spremno > 0 && (talas || s.kod === 'pazar') && this.st.faza !== 'poraz' && this.st.faza !== 'pobjeda';
      b.style.setProperty('--p', String(s.spremno > 0 ? 1 : s.napunjeno));
      b.classList.toggle('cc-spremna', spremna);
      b.querySelector('i')!.textContent = s.ukupno > 1 ? `${s.spremno}/${s.ukupno}` : '';
    });
  }

  private sposobnost(kod: KodSposobnosti): void {
    const r = upotrijebi(this.st, kod);
    if (!r.ok) { this.javi(ODBIJENA_SPOSOBNOST[r.razlog]); return; }
    this.obradi(r.ev);
  }

  private javi(tekst: string, ms = 2400): void {
    const el = this.q('[data-poruka]');
    el.textContent = tekst; el.hidden = false;
    clearTimeout(this.poruka);
    this.poruka = setTimeout(() => { el.hidden = true; }, ms);
  }

  // ---------------- ulaz ----------------

  private vezi(): void {
    // preglednik pušta zvuk tek poslije dodira
    this.el.addEventListener('pointerdown', () => this.o.zvuk.otkljucaj(), { capture: true });
    this.q('[data-pauza]').addEventListener('click', () => this.pauziraj(true));
    this.q('[data-brzina]').addEventListener('click', (e) => {
      this.brzina = this.brzina === 1 ? 2 : 1;
      const b = e.currentTarget as HTMLButtonElement;
      b.textContent = `×${this.brzina}`; b.setAttribute('aria-pressed', String(this.brzina === 2));
    });
    this.q('[data-pusti]').addEventListener('click', () => {
      if (this.st.faza !== 'priprema') return;
      this.snimak = sacuvaj(this.st);
      if (this.snimak) this.o.sacuvaj({ snimak: this.snimak, povratak: this.povratakIskoristen, poraz: false });
      pustiTalas(this.st);
      this.o.zvuk.talas();
      this.scena.postaviDoba(dobaZaTalas(this.st.talas));
      this.odustani();
    });
    // traka tornjeva: dodir bira toranj, prevlačenje ga spušta na mapu
    this.el.querySelectorAll<HTMLButtonElement>('.cc-slot').forEach((b) => {
      b.addEventListener('pointerdown', (e) => this.slotDolje(e, b.dataset.vrsta as VrstaTornja));
    });
    const c = this.scena.renderer.domElement;
    let pocetak: { x: number; y: number; id: number } | null = null;
    c.addEventListener('pointerdown', (e) => { pocetak = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
    c.addEventListener('pointermove', (e) => { if (this.izabrana && e.pointerType === 'mouse') this.pomjeriDuha(e.clientX, e.clientY); });
    c.addEventListener('pointerleave', () => { if (this.duh && !this.vucem) this.duh.g.visible = false; });
    c.addEventListener('pointerup', (e) => {
      if (!pocetak || pocetak.id !== e.pointerId) return;
      const tap = Math.hypot(e.clientX - pocetak.x, e.clientY - pocetak.y) < 12;
      pocetak = null;
      if (tap) this.dodir(e.clientX, e.clientY);
    });
    window.addEventListener('keydown', this.tipka);
    document.addEventListener('visibilitychange', this.skriveno);
    this.q('[data-panel]').addEventListener('click', (e) => this.panelKlik(e));
    this.q('[data-sposobnosti]').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-kod]');
      if (b && !this.pauza) this.sposobnost(b.dataset.kod as KodSposobnosti);
    });
  }

  /** Kad se aplikacija skloni (poziv, drugi tab), igra staje sama. */
  private skriveno = () => { if (document.hidden && !this.pauza) this.pauziraj(true); };

  private zatvoriPrirucnik(): void {
    this.prirucnik?.destroy();
    this.prirucnik = null;
    this.q<HTMLButtonElement>('[data-a="prirucnik"]')?.focus();
  }

  private tipka = (e: KeyboardEvent) => {
    if (this.prirucnik) { if (e.key === 'Escape') this.zatvoriPrirucnik(); return; }
    if (e.key === 'Escape') { if (this.izabrana) this.odustani(); else if (this.odabran !== null) this.zatvoriPanel(); else this.pauziraj(!this.pauza); }
    if (/^[1-7]$/.test(e.key) && !this.pauza) { const s = sposobnosti(this.st)[Number(e.key) - 1]; if (s) this.sposobnost(s.kod); }
    if (e.key === ' ' && this.st.faza === 'priprema' && !this.pauza && document.activeElement === document.body) { e.preventDefault(); this.q<HTMLButtonElement>('[data-pusti]').click(); }
  };

  private vucem = false;
  private slotDolje(e: PointerEvent, v: VrstaTornja): void {
    if (this.st.faza === 'pobjeda' || this.st.faza === 'poraz') return;
    const vec = this.izabrana === v;
    this.izaberi(v);
    const x0 = e.clientX, y0 = e.clientY;
    let pomaknut = false;
    const pomak = (m: PointerEvent) => {
      if (Math.hypot(m.clientX - x0, m.clientY - y0) > 10) pomaknut = true;
      if (!pomaknut) return;
      this.vucem = true;
      this.pomjeriDuha(m.clientX, m.clientY);
    };
    const gore = (u: PointerEvent) => {
      window.removeEventListener('pointermove', pomak);
      window.removeEventListener('pointerup', gore);
      window.removeEventListener('pointercancel', gore);
      this.vucem = false;
      if (pomaknut) {
        const r = this.scena.renderer.domElement.getBoundingClientRect();
        const naMapi = u.clientX >= r.left && u.clientX <= r.right && u.clientY >= r.top && u.clientY <= r.bottom;
        if (naMapi && u.type === 'pointerup') this.spusti(u.clientX, u.clientY); else this.odustani();
      } else if (vec) this.odustani();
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
    if (this.st.novac < cijenaTornja(this.st, v)) this.javi('Nema dovoljno KM za ovaj toranj');
    else this.javi('Dodirni mjesto na mapi ili prevuci toranj');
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
    const ok = !!m && this.st.novac >= cijenaTornja(this.st, this.izabrana);
    const q = m ?? p;
    this.duh.g.visible = true;
    this.duh.g.position.set(q.x, 0, q.z);
    (this.duh.prsten.material as THREE.MeshBasicMaterial).color.set(ok ? '#8fe07a' : '#ff6a5a');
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
      this.javi(r.razlog === 'novac' ? 'Nema dovoljno KM' : r.razlog === 'mjesto' ? 'Ovdje ne može' : 'Toranj još nije otključan');
      return;
    }
    this.o.zvuk.postavi();
    this.odustani();
  }

  private dodir(cx: number, cy: number): void {
    if (this.izabrana) { this.spusti(cx, cy); return; }
    const p = this.scena.naTlu(cx, cy);
    if (!p) return;
    const c = this.st.sitnis.find((n) => Math.hypot(n.x - p.x, n.z - p.z) < 5);
    if (c) {
      const iznos = pokupiSitnis(this.st, c.id);
      if (iznos !== null) { this.fx.km(c.x, 4, c.z, iznos); this.o.zvuk.pare(); }
      return;
    }
    let naj: Toranj | null = null, d = 7.5;
    for (const tw of this.st.tornjevi) { const dd = Math.hypot(tw.x - p.x, tw.z - p.z); if (dd < d) { d = dd; naj = tw; } }
    if (naj) this.otvoriPanel(naj.id); else this.zatvoriPanel();
  }

  // ---------------- domet i duh ----------------

  private napraviDomet(): THREE.Group {
    const g = new THREE.Group();
    const prsten = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 96), new THREE.MeshBasicMaterial({ color: '#ffd38a', transparent: true, opacity: 0.85, depthWrite: false }));
    const pun = new THREE.Mesh(new THREE.CircleGeometry(1, 96), new THREE.MeshBasicMaterial({ color: '#ffd38a', transparent: true, opacity: 0.12, depthWrite: false }));
    for (const m of [prsten, pun]) { m.rotation.x = -Math.PI / 2; m.renderOrder = 2; g.add(m); }
    prsten.position.y = 0.32; pun.position.y = 0.3;
    g.visible = false;
    return g;
  }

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
    const g = new THREE.Group();
    const model = napraviToranj(v).g;
    model.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) { const mat = (m.material as THREE.Material).clone(); mat.transparent = true; mat.opacity = 0.65; mat.depthWrite = false; m.material = mat; m.castShadow = false; }
    });
    g.add(model);
    const r = Math.max(TORNJEVI[v].domet, 7);
    const prsten = new THREE.Mesh(new THREE.RingGeometry(r - 0.5, r, 96), new THREE.MeshBasicMaterial({ color: '#8fe07a', transparent: true, opacity: 0.9, depthWrite: false }));
    prsten.rotation.x = -Math.PI / 2; prsten.position.y = 0.32; prsten.renderOrder = 2;
    const pun = new THREE.Mesh(new THREE.CircleGeometry(r, 96), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.1, depthWrite: false }));
    pun.rotation.x = -Math.PI / 2; pun.position.y = 0.3; pun.renderOrder = 2;
    g.add(prsten, pun);
    g.visible = false;
    return { g, prsten, vrsta: v };
  }

  // ---------------- panel tornja ----------------

  private otvoriPanel(id: number): void {
    this.odabran = id;
    this.popuniPanel();
    this.q('[data-panel]').hidden = false;
    this.pokaziDomet();
  }

  private pokaziDomet(): void {
    const tw = this.st.tornjevi.find((t) => t.id === this.odabran);
    if (!tw) return;
    const s = statTornja(tw), r = s.domet;
    this.domet.visible = r > 0 && !s.cijelaMapa;
    this.domet.position.set(tw.x, 0, tw.z);
    this.domet.scale.set(r, 1, r);
  }

  private zatvoriPanel(): void {
    this.odabran = null;
    this.q('[data-panel]').hidden = true;
    this.domet.visible = false;
  }

  private popuniPanel(): void {
    const tw = this.st.tornjevi.find((t) => t.id === this.odabran);
    if (!tw) { this.zatvoriPanel(); return; }
    const pod = TORNJEVI[tw.vrsta], s = statTornja(tw), st = this.st;
    const prodaja = Math.round(tw.ulozeno * 0.7) + tw.kasa;
    const mete = s.meta > 0
      ? `<div class="cc-mete" role="group" aria-label="Koga gađa">${METE.map((m) => `<button data-meta="${m}" aria-pressed="${tw.meta === m}">${NAZIV_METE[m]}</button>`).join('')}</div>`
      : `<p class="cc-opis">${s.kasa ? 'Zarada ide u kasu' : `Donosi ${fmt(s.zarada)} KM`} na kraju svakog talasa.</p>`;
    const kasa = s.kasa
      ? `<div class="cc-kasa"><span>Kasa: <b>${fmt(tw.kasa)}</b> / ${fmt(s.kasa.max)} KM · raste ${Math.round(s.kasa.rast * 100)} % po talasu</span><button data-kasa ${tw.kasa > 0 ? '' : 'disabled'}>Pokupi</button></div>`
      : '';
    const grane = NADOGRADNJE[tw.vrsta].map((g, i) => {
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
      <div class="cc-ph"><img src="${this.slike[tw.vrsta]}" alt=""><div><h4>${pod.naziv}</h4><small>${s.meta > 0 ? `Oborio: ${tw.pobijedio}` : 'Ne napada'} · ${tw.grane[0]}/${tw.grane[1]}</small></div>
      <button class="cc-prodaj" data-prodaj>Prodaj · ${fmt(prodaja)} KM</button><button class="cc-ikona cc-zatvori" data-zatvori aria-label="Zatvori">${IKONE.x}</button></div>
      ${mete}${kasa}<div class="cc-grane">${grane}</div>`;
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
      if (r.ok) { this.javi(`${r.korak.naziv}${r.korak.izmjene.sposobnost ? ': novo dugme gore desno' : ''}`); this.pokaziDomet(); this.o.zvuk.nadogradi(); }
      else {
        this.o.zvuk.ne();
        this.javi(r.razlog === 'novac' ? 'Nema dovoljno KM' : r.razlog === 'zakljucano' ? 'Zaključano: najviše 4/2 ili 2/4' : 'Ne može');
      }
      this.popuniPanel();
    } else if (b.dataset.kasa !== undefined) {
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
    p.hidden = false;
    p.querySelectorAll<HTMLButtonElement>('[data-a]').forEach((b) => b.addEventListener('click', () => akcije[b.dataset.a!]()));
    p.querySelector<HTMLButtonElement>('[data-a]')?.focus();
  }
  private zatvoriProzor(): void { this.q('[data-prozor]').hidden = true; }

  private pauziraj(da: boolean): void {
    if (this.st.faza === 'pobjeda' || this.st.faza === 'poraz') return;
    this.pauza = da;
    if (!da) { this.zatvoriProzor(); return; }
    this.prozor(`<h3>Pauza</h3><p>${this.o.mapa.naziv} · ${NAZIV_TEZINE[this.o.tezina]}</p>
      <div class="cc-dugmad"><button class="cc-glavno" data-a="nastavi">Nastavi</button><button data-a="prirucnik">Priručnik</button><button data-a="kvalitet">Grafika: ${this.scena.visokKvalitet ? 'Visoka' : 'Niska'}</button><button data-a="meni">Izbor mape</button><button data-a="izlaz">Izađi iz igre</button></div>
      <p class="cc-izvor">Ulice i zgrade: © OpenStreetMap contributors (ODbL)</p>`, {
      nastavi: () => this.pauziraj(false),
      kvalitet: () => { this.postaviGrafiku(this.scena.visokKvalitet ? 'niska' : 'visoka'); this.pauziraj(true); },
      prirucnik: () => { this.prirucnik = new Prirucnik(this.el, { tezina: this.st.tezina, zatvori: () => this.zatvoriPrirucnik() }); },
      meni: () => this.o.uMeni(),
      izlaz: () => this.o.izadji(),
    });
  }

  /** Izbor igrača: vrijedi odmah (osim antialiasa, koji se mijenja od sljedeće partije) i pamti se. */
  private postaviGrafiku(g: Grafika): void {
    this.scena.postaviKvalitet(g === 'visoka', true);
    this.fx.nisko = g === 'niska';
    this.o.sacuvajGrafiku?.(g);
  }

  private kraj(pobjeda: boolean): void {
    this.odustani();
    this.zatvoriPanel();
    const st = this.st;
    if (pobjeda) {
      // poslije pobjede nema šta nastaviti, osim Slobodne igre (ona se opet sačuva na početku talasa)
      this.o.sacuvaj(null);
      this.o.zvuk.pobjeda();
      const novo = this.o.pobjeda(st.tezina);
      // novi tornjevi se mogu koristiti odmah, i u Slobodnoj igri
      st.dostupni = VRSTE_TORNJEVA.filter((v) => st.dostupni.includes(v) || novo.tornjevi.includes(v));
      this.osvjeziHud(true);
      const naziv = (id: string) => mapaPoId(id)?.naziv ?? id;
      const otkljucano = [
        ...novo.mape.map((m) => `mapa <b>${naziv(m)}</b>`),
        ...novo.tornjevi.map((v) => `toranj <b>${TORNJEVI[v].naziv}</b>`),
      ];
      this.prozor(`<div class="cc-medalja cc-medalja-${st.tezina}" aria-hidden="true"></div>
        <h3>Pobjeda!</h3><p>Čaršija je odbranjena: preživjeli ste svih ${st.brojTalasa} talasa na težini ${NAZIV_TEZINE[st.tezina]}.</p>
        ${novo.medalja ? `<p class="cc-novo">Nova medalja: ${this.o.mapa.naziv}, ${NAZIV_TEZINE[st.tezina]}</p>` : ''}
        ${otkljucano.length ? `<p class="cc-novo">Otključano: ${otkljucano.join(' i ')}</p>` : ''}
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
    this.prozor(`<h3>Razbijeni fildžani</h3><p>Policija je prošla kroz čaršiju u talasu ${st.talas}.</p>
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

  /** Nova partija ili nastavak snimka, s tornjevima koji su sada otključani. */
  private nova(snimak: Snimak | null): Stanje {
    if (!snimak) return novaIgra(this.o.mapa, this.o.tezina, { seed: (Date.now() % 1e9) | 0, dostupni: this.o.dostupni });
    const st = ucitaj(this.o.mapa, snimak);
    st.dostupni = VRSTE_TORNJEVA.filter((v) => st.dostupni.includes(v) || this.o.dostupni.includes(v));
    return st;
  }

  /** Nova partija na istoj sceni (od početka ili od snimka). */
  private restart(snimak: Snimak | null): void {
    for (const m of this.modeli.values()) this.scena.scene.remove(m.g);
    this.modeli.clear();
    this.fx.ocisti();
    this.st = this.nova(snimak);
    this.najavljeni.clear();
    this.pauza = false;
    this.zatvoriProzor();
    this.scena.postaviDoba(dobaZaTalas(Math.max(1, this.st.talas + 1)), true);
    this.osvjeziHud(true);
    this.javi(snimak ? `Nastavak prije talasa ${snimak.talas + 1}` : 'Nova partija');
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
    this.scena.dispose();
    this.el.remove();
  }
}

