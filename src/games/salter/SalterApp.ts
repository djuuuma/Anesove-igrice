import type { GameContext } from '../types';
import type { Akcija, Izracun, Jezgro, MjestoId, Okvir, Scena, Signal, Stanje, Zvuk } from './ugovor';
import { napraviJezgro } from './logic/jezgro';
import { mjereZnacki } from './logic/znacke';
import type { Cuvar } from './net/nalog';
import { napraviOkvir } from './ui/okvir';
import { napraviScenu } from './view/scena';
import { napraviZvuk } from './zvuk';

export { dvaSpisa } from './ui/dvaspisa';

/** Pomak prsta (px) poslije kojeg je dodir prevlačenje. */
const PRAG_POMAKA = 10;
/** Držanje na papiru počinje poslije ovoliko ms. */
const DRZI_MS = 220;
const CUVAJ_MS = 10_000;
/** Poslije dodira se crta punom brzinom, i prije nego što se na sceni išta pomjeri. */
const ZIVO_MS = 350;
/** Kadrova u sekundi dok papir ili drugi ekran pokriva scenu. */
const POKRIVENO = 10;
/** Najduže čekanje da se skloni slika launchera iznad igre, i da se nacrta prvi kadar ispod nje. */
const UVOD_MS = 8000;
const PRVI_KADAR_MS = 15_000;

/** Spaja jezgro, 3D scenu, okvir i zvuk (`ugovor.ts`). Svoja pravila nema. */
export class SalterApp {
  private jezgro: Jezgro;
  private scena: Scena;
  private okvir: Okvir;
  private zvuk: Zvuk;
  private platno = document.createElement('canvas');
  private kadar = 0;
  private zadnji = 0;
  private odCuvanja = 0;
  /** Stanje pri zadnjem čuvanju: dok je isto, nema šta novo poslati na nalog. */
  private sacuvano: Stanje;
  private znacke: Record<string, number> = {};
  /** Pokriva igru dok se ne nacrta prvi kadar, kad uvoda launchera više nema. */
  private zastor: HTMLElement | null = null;
  private uDolasku = false;
  /** Prvi kadar još nije nacrtan / slika launchera je još preko igre. */
  private sprema = true;
  private zastrto = true;
  private prst: { id: number; x0: number; naPapiru: boolean; vuce: boolean; sat: number; drzi: boolean } | null = null;
  private stao = false;
  private ugasen = false;
  private gasi: (() => void)[] = [];
  private rub = { gore: -1, dolje: -1, pokriveno: -1 };

  /** `cuvar` šalje napredak na nalog (gost ga nema), a `obavijest` se pokaže čim igra krene. */
  constructor(private korijen: HTMLElement, private ctx: GameContext, private cuvar: Cuvar | null = null, obavijest = '') {
    korijen.textContent = '';
    this.platno.className = 'sa-platno';
    korijen.append(this.platno);
    if (korijen.dataset.ucitava === undefined) {
      this.zastor = document.createElement('div');
      this.zastor.className = 'sa-ucitava sa-ucitava-preko';
      this.zastor.innerHTML = '<b>Učitavam…</b>';
      korijen.append(this.zastor);
    }
    this.jezgro = napraviJezgro({ igrac: ctx.playerId, sada: () => Date.now() });
    this.sacuvano = this.jezgro.stanje;
    this.scena = napraviScenu(this.platno);
    this.zvuk = napraviZvuk({ zvuk: ctx.soundOn, vibracija: ctx.vibrationOn });
    this.okvir = napraviOkvir(korijen, {
      izvrsi: (a) => this.izvrsi(a),
      idiNa: (p) => this.scena.idiNa(p),
      tacka: (sta) => this.scena.tacka(sta),
      mapa: (da, izabrano) => this.scena.mapa(da, izabrano),
      tackaMjesta: (m) => this.scena.tackaMjesta(m),
      pripremi: (f) => this.scena.pripremi(f),
      izabrani: (gleda, lideri) => this.scena.izabrani(gleda, lideri),
      izlaz: () => ctx.onExit(),
    });
    this.gasi.push(this.jezgro.slusaj((s) => this.signal(s)));

    this.slusaj(this.platno, 'pointerdown', (e) => this.dolje(e));
    this.slusaj(this.platno, 'pointermove', (e) => this.pomak(e));
    this.slusaj(this.platno, 'pointerup', (e) => this.gore(e));
    this.slusaj(this.platno, 'pointercancel', (e) => this.gore(e));
    this.slusaj(korijen, 'pointerdown', () => {
      this.zvuk.otkljucaj();
      this.zivoDo = performance.now() + ZIVO_MS;
    });
    // Brojke za probu na pravom telefonu: /salter?brzina
    if (new URLSearchParams(location.search).has('brzina')) this.brojila = brojila(korijen, () => this.scena.statistika());
    this.slusaj(korijen, 'contextmenu', (e) => e.preventDefault());
    const vid = () => this.vidljivost();
    document.addEventListener('visibilitychange', vid);
    window.addEventListener('pagehide', vid);
    const ro = new ResizeObserver(() => this.velicina());
    ro.observe(korijen);
    this.gasi.push(() => {
      document.removeEventListener('visibilitychange', vid);
      window.removeEventListener('pagehide', vid);
      ro.disconnect();
    });

    this.primijeni();
    this.velicina();
    this.zavedeno();
    this.javiZnacke();
    if (this.jezgro.stanje.pecata === 0 && this.jezgro.stanje.zaradjeno === 0) this.dolazak(this.jezgro.stanje.mjesto);
    this.kadar = requestAnimationFrame(this.petlja);
    const sat = window.setTimeout(() => this.otkrij(), PRVI_KADAR_MS);
    this.gasi.push(() => window.clearTimeout(sat));
    void this.kadSeVidi().then(() => {
      this.zastrto = false;
      if (obavijest) this.obavijesti(obavijest);
    });
    if (import.meta.env.DEV) {
      // Za provjeru u skrivenom pregledniku, gdje requestAnimationFrame stoji: __salter.kadar(1/60).
      (window as unknown as { __salter?: unknown }).__salter = {
        jezgro: this.jezgro, scena: this.scena, okvir: this.okvir, kadar: (dt: number) => this.jedanKadar(dt),
      };
    }
  }

  private slusaj<K extends keyof HTMLElementEventMap>(el: HTMLElement, ime: K, f: (e: HTMLElementEventMap[K]) => void) {
    el.addEventListener(ime, f);
    this.gasi.push(() => el.removeEventListener(ime, f));
  }

  private zivoDo = 0;

  /** Kadrova samo koliko treba (plan §12): suvišni kadrovi griju telefon. */
  private petlja = (t: number) => {
    this.kadar = requestAnimationFrame(this.petlja);
    if (this.stao) return;
    const tempo = this.uDolasku || t < this.zivoDo ? 60 : this.okvir.naMapi ? 30 : this.okvir.pokriva ? POKRIVENO : Math.min(60, this.scena.tempo);
    // Ekran ne otkucava tačno, pa se kadar pusti i malo prije vremena; inače bi 60 postalo 30.
    if (this.zadnji && t - this.zadnji < 1000 / tempo - 5) return;
    const dt = this.zadnji ? Math.min(0.25, (t - this.zadnji) / 1000) : 0;
    this.zadnji = t;
    this.jedanKadar(dt);
    this.brojila?.(t, tempo);
  };

  private jedanKadar(dt: number) {
    // Dok se gleda dolazak, vrijeme mjesta stoji.
    if (!this.uDolasku) this.jezgro.korak(dt * 1000);
    this.primijeni();
    this.odCuvanja += dt * 1000;
    if (this.odCuvanja > CUVAJ_MS) this.sacuvaj();
    const r = this.okvir.rub();
    if (r.gore !== this.rub.gore || r.dolje !== this.rub.dolje || r.pokriveno !== this.rub.pokriveno) this.velicina();
    // Dolazak čeka na svom prvom kadru dok ga igrač ne vidi.
    this.scena.crtaj(this.uDolasku && this.zastrto ? 0 : Math.min(0.05, dt));
    if (this.sprema && this.scena.gotova) this.otkrij();
  }

  /** Zapis na uređaj, a uz njega i koliko toga nalog još nema. */
  sacuvaj() {
    const ms = this.odCuvanja;
    this.odCuvanja = 0;
    const s = this.jezgro.stanje;
    this.cuvar?.otkucaj(ms, this.jezgro.sacuvaj() && s !== this.sacuvano);
    this.sacuvano = s;
    this.javiZnacke();
  }

  obavijesti(tekst: string) {
    this.okvir.obavijesti(tekst);
  }

  /** Stigao je odgovor s naloga. */
  zavedeno() {
    this.okvir.zavedeno(this.cuvar?.zavedeno() ?? null);
  }

  /** Launcher čuva i šalje; ovdje se samo ne ponavlja ono što već zna. */
  private javiZnacke() {
    const mjere = mjereZnacki(this.jezgro.stanje.karijera);
    for (const [id, v] of Object.entries(mjere)) if (v > (this.znacke[id] ?? 0)) this.ctx.onAchievement(id, v);
    this.znacke = mjere;
  }

  /** Ispod uvoda ima šta da se vidi, pa ga launcher smije skloniti. */
  private otkrij() {
    this.sprema = false;
    delete this.korijen.dataset.ucitava;
    this.zastor?.remove();
    this.zastor = null;
  }

  private brojila: ((t: number, tempo: number) => void) | null = null;
  private prikazano: { s: Stanje; i: Izracun } | null = null;

  /** Prikaz dobije novo stanje samo kad se promijenilo. */
  private primijeni() {
    const s = this.jezgro.stanje;
    const i = this.jezgro.izracun;
    if (this.prikazano?.s === s && this.prikazano.i === i) return;
    this.prikazano = { s, i };
    this.scena.primijeni(s, i);
    this.okvir.primijeni(s, i);
    this.zvuk.primijeni(s, i);
  }

  private izvrsi(a: Akcija): boolean {
    const uspjelo = this.jezgro.izvrsi(a);
    this.primijeni();
    return uspjelo;
  }

  private signal(s: Signal) {
    // Prikaz prvo dobije stanje, pa signal: tako novi papir ili stranka već postoje.
    this.primijeni();
    this.scena.signal(s);
    this.okvir.signal(s);
    this.zvuk.signal(s);
    if (this.vazno(s)) {
      this.cuvar?.vazno();
      this.javiZnacke();
    }
    if (s.tip === 'premjestaj') this.dolazak(s.mjesto);
  }

  /** Ono što se ne smije izgubiti (docs/plan-salter-nalog.md §2). Penzija je izlazak iz vrha poslije kraja. */
  private vazno(s: Signal): boolean {
    if (s.tip === 'sjednica') return s.sta === 'saglasni';
    if (s.tip === 'vrh') return s.faza === null && this.jezgro.stanje.karijera.kraj;
    return s.tip === 'uspjeh' || s.tip === 'stela' || s.tip === 'premjestaj' || s.tip === 'mandat';
  }

  private dolazak(mjesto: MjestoId) {
    this.uDolasku = true;
    this.korijen.classList.add('sa-dolazak');
    void this.scena.dolazak(mjesto).finally(() => {
      // Ugašena igra ne dira element: u njemu je možda već nova.
      if (this.ugasen) return;
      this.uDolasku = false;
      this.korijen.classList.remove('sa-dolazak');
    });
  }

  /** Riješi se kad se slika launchera skloni s igre. */
  private kadSeVidi(): Promise<void> {
    let od = 0;
    return new Promise((gotovo) => {
      const gledaj = () => {
        if (this.sprema && !this.ugasen) return void requestAnimationFrame(gledaj);
        od ||= performance.now();
        const r = this.korijen.getBoundingClientRect();
        const gore = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (this.ugasen || (gore && this.korijen.contains(gore)) || performance.now() - od > UVOD_MS) gotovo();
        else requestAnimationFrame(gledaj);
      };
      gledaj();
    });
  }

  private mjesto(e: PointerEvent) {
    const r = this.platno.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  private dolje(e: PointerEvent) {
    if (this.uDolasku) {
      this.scena.preskoci();
      return;
    }
    if (this.okvir.pokriva) return;
    const { x, y } = this.mjesto(e);
    const p = this.scena.pogodak(x, y);
    if (this.okvir.naMapi) {
      this.okvir.mjesto(p?.sta === 'mjesto' ? p.mjesto : null);
      return;
    }
    // Na sjednici i pregovorima se dodiruju ljudi, i to odmah: igla ne čeka da se prst digne.
    if (p?.sta === 'clan') {
      this.izvrsi({ tip: 'clan', clan: p.clan });
      return;
    }
    if (this.jezgro.stanje.vrh?.faza === 'koalicija') {
      this.okvir.lider(p?.sta === 'lider' ? p.lider : null);
      return;
    }
    const naPapiru = p?.sta === 'papir';
    if (naPapiru) this.izvrsi({ tip: 'pecat' });
    // Drugi prst na papiru samo pečatira; prevlačenje i držanje prati prvi.
    if (this.prst) return;
    try {
      this.platno.setPointerCapture(e.pointerId);
    } catch {
      // Dodir je već završio (ili je umjetan, iz provjere).
    }
    const prst = { id: e.pointerId, x0: x, naPapiru, vuce: false, drzi: false, sat: 0 };
    if (naPapiru)
      prst.sat = window.setTimeout(() => {
        prst.drzi = true;
        this.izvrsi({ tip: 'drzi', ukljuceno: true });
      }, DRZI_MS);
    this.prst = prst;
  }

  private pomak(e: PointerEvent) {
    const p = this.prst;
    if (!p || p.id !== e.pointerId || p.naPapiru || this.jezgro.stanje.vrh) return;
    const dx = this.mjesto(e).x - p.x0;
    if (!p.vuce && Math.abs(dx) > PRAG_POMAKA) {
      p.vuce = true;
      this.scena.prevuci(0, 'pocetak');
    }
    if (p.vuce) this.scena.prevuci(dx, 'pomak');
  }

  private gore(e: PointerEvent) {
    const p = this.prst;
    if (!p || p.id !== e.pointerId) return;
    this.prst = null;
    window.clearTimeout(p.sat);
    if (p.drzi) this.izvrsi({ tip: 'drzi', ukljuceno: false });
    const { x, y } = this.mjesto(e);
    if (p.vuce) {
      this.scena.prevuci(x - p.x0, 'kraj');
      this.okvir.pogled(this.scena.pogled);
    } else if (!p.naPapiru && e.type === 'pointerup') {
      const sta = this.scena.pogodak(x, y);
      if (sta?.sta === 'tinta') this.izvrsi({ tip: 'tinta' });
      else if (sta?.sta === 'celnik') this.izvrsi({ tip: 'celnik' });
      else if (sta?.sta === 'pravilo') this.izvrsi({ tip: 'pravilo', mjesto: sta.mjesto, izbor: sta.izbor });
      else if (sta?.sta === 'salter') {
        this.scena.idiNa(sta.salter);
        this.okvir.pogled(sta.salter);
      }
    }
  }

  private vidljivost() {
    const skriveno = document.visibilityState === 'hidden';
    if (skriveno === this.stao) return;
    this.stao = skriveno;
    this.zadnji = 0;
    if (skriveno) {
      if (this.prst?.drzi) this.izvrsi({ tip: 'drzi', ukljuceno: false });
      window.clearTimeout(this.prst?.sat);
      this.prst = null;
      this.jezgro.pauza();
      this.sacuvaj();
      this.cuvar?.skriven();
    } else {
      this.cuvar?.vidljiv();
      this.jezgro.nastavi();
    }
    this.zvuk.pauza(skriveno);
  }

  private velicina() {
    this.okvir.velicina();
    this.rub = { ...this.okvir.rub() };
    const { clientWidth: w, clientHeight: h } = this.korijen;
    if (w && h) this.scena.velicina(w, h, window.devicePixelRatio || 1, this.rub);
  }

  destroy() {
    this.ugasen = true;
    cancelAnimationFrame(this.kadar);
    window.clearTimeout(this.prst?.sat);
    this.jezgro.pauza();
    this.sacuvaj();
    this.korijen.classList.remove('sa-dolazak');
    for (const f of this.gasi) f();
    this.okvir.unisti();
    this.zvuk.unisti();
    this.scena.unisti();
    this.jezgro.unisti();
    if (import.meta.env.DEV) delete (window as unknown as { __salter?: unknown }).__salter;
  }
}

/** Mali ispis u uglu: stvarni kadrovi, najduži kadar u zadnje 3 s, nivo kvaliteta i oštrina. Nema ga bez `?brzina`. */
function brojila(korijen: HTMLElement, statistika: Scena['statistika']) {
  const el = document.createElement('pre');
  el.style.cssText = 'position:absolute;z-index:99;left:4px;bottom:60px;margin:0;padding:3px 6px;font:11px/1.35 monospace;color:#fff;background:#000a;pointer-events:none';
  korijen.append(el);
  let od = 0;
  let zadnji = 0;
  let kadrova = 0;
  let najduzi = 0;
  return (t: number, tempo: number) => {
    if (zadnji) najduzi = Math.max(najduzi, t - zadnji);
    zadnji = t;
    kadrova++;
    if (t - od < 3000) return;
    const s = statistika();
    if (od) el.textContent = `${Math.round((kadrova * 1000) / (t - od))} od ${tempo} fps · najduži ${Math.round(najduzi)} ms\nkvalitet ${s.kvalitet} · ${s.pozivi} poziva · ${Math.round(s.trouglovi / 1000)}k`;
    od = t;
    kadrova = najduzi = 0;
  };
}
