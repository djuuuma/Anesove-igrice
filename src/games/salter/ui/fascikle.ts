import type { Izracun, Pogled, SalterId, Signal, Stanje, UlazOkvira } from '../ugovor';
import { cujno } from './cujno';
import { atribut, html, klasa, mirno, nadji, pokreni, pomak, vidljivo, type Satovi } from './dom';
import { Katalog } from './nabavka';
import type { Poruke } from './poruke';
import { FasciklaSaltera, type Koliko } from './salteri';
import { FasciklaStela } from './stele';

const JEZICCI = ['salteri', 'nabavka', 'stele'] as const;
export type Jezicak = (typeof JEZICCI)[number];
const IME: Readonly<Record<Jezicak, string>> = { salteri: 'Šalteri', nabavka: 'Nabavka', stele: 'Štele' };

const KOLUT: readonly { id: Koliko; ime: string; opis: string }[] = [
  { id: 'x1', ime: '×1', opis: 'po jednog' },
  { id: 'prag', ime: 'do praga', opis: 'do sljedećeg praga' },
  { id: 'najvise', ime: 'najviše', opis: 'koliko se može platiti' },
];

/** Visina jezičaka i koliko fascikla viri ispod njih dok je zatvorena (px). */
const JEZICAK = 46;
const VIRI = 7;

/**
 * Tri fascikle na dnu. Zatvorene samo vire, a otvorena se izvuče preko donjeg dijela scene. Klizi na
 * opruzi koju prst u svakom trenutku može uhvatiti: jezičak se dodirne ili povuče.
 */
export class Fascikle {
  readonly el: HTMLElement;
  private jezicci: HTMLElement[];
  private listovi: HTMLElement[];
  private kolut: HTMLElement;
  private list: HTMLElement;
  private koliko = 0;
  private koja: Jezicak = 'salteri';
  private salteri: FasciklaSaltera;
  private katalog: Katalog;
  private stele: FasciklaStela;
  private zadnje: { s: Stanje; i: Izracun } | null = null;
  private otkrivene = new Set<Jezicak>();
  otvorena = false;

  private visina = 240;
  /** Porodično stablo traži više mjesta; tada se ne pečatira, pa scena ne mora ostati cijela. */
  private visinaStabla = 420;
  private sigurno = 0;
  private y = 999;
  private v = 0;
  private postavljena = 0;
  private kadar = 0;
  private proslo = 0;
  private prst: { id: number; y0: number; od: number; zadnji: number; kad: number; brzina: number; vuce: boolean; j: HTMLElement | null } | null = null;

  constructor(ulaz: UlazOkvira, satovi: Satovi, poruke: Poruke, private o: { kljuc: () => void; idi: (p: Pogled) => void; promjena: () => void }) {
    this.salteri = new FasciklaSaltera(ulaz, satovi, { kljuc: o.kljuc, idi: (id: SalterId | null) => o.idi(id ?? 'sto') });
    this.katalog = new Katalog(ulaz, satovi, poruke);
    this.stele = new FasciklaStela(ulaz);
    this.el = html(`<div class="sa-fascikle" data-koja="salteri"><div class="sa-jezicci" role="tablist">${JEZICCI.map(
      (j) => `<button type="button" role="tab" class="sa-jezicak sa-j-${j} sa-nema" data-j="${j}" tabindex="-1"><span class="sa-viri"></span><span class="sa-natpis"><b>${IME[j]}</b></span></button>`,
    ).join('')}<button type="button" class="sa-kolut"><span class="sa-kolut-traka">${KOLUT.map((k) => `<b>${k.ime}</b>`).join('')}</span></button></div>
      <div class="sa-fascikla"></div></div>`);
    this.jezicci = [...this.el.querySelectorAll<HTMLElement>('.sa-jezicak')];
    this.listovi = [this.salteri.el, this.katalog.el, this.stele.el];
    for (const l of this.listovi) l.setAttribute('role', 'tabpanel');
    this.list = nadji(this.el, '.sa-fascikla');
    this.list.append(...this.listovi);
    const red = nadji(this.el, '.sa-jezicci');
    red.addEventListener('pointerdown', (e) => this.dolje(e, red));
    red.addEventListener('pointermove', (e) => this.pomak(e));
    red.addEventListener('pointerup', (e) => this.gore(e));
    red.addEventListener('pointercancel', (e) => this.gore(e));
    for (const j of this.jezicci)
      // Tastatura; prst ide kroz pokazivač, da se jezičak može i povući.
      j.addEventListener('click', (e) => e.detail === 0 && this.dodir(j.dataset.j as Jezicak));
    this.kolut = nadji(this.el, '.sa-kolut');
    this.kolut.after(this.katalog.telefon);
    this.kolut.onclick = () => {
      this.koliko = (this.koliko + 1) % KOLUT.length;
      cujno('kolut');
      this.okreniKolut();
    };
    this.okreniKolut();
    this.pokazi('salteri');
  }

  /* ───────────── otkrivanje i izbor ───────────── */

  /** Fascikle stižu jedna po jedna, kad prvi put imaju šta ponuditi. */
  otkrij(ima: Readonly<Record<Jezicak, boolean>>): void {
    let nova = false;
    JEZICCI.forEach((j, n) => {
      if (!ima[j] || this.otkrivene.has(j)) return;
      this.otkrivene.add(j);
      nova = true;
      const e = this.jezicci[n]!;
      klasa(e, 'sa-nema', false);
      e.tabIndex = 0;
      if (this.zadnje) {
        cujno('fascikla');
        pokreni(e, [{ transform: 'translateY(70px)' }, { transform: 'translateY(-9px)', offset: 0.6 }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.3,.7,.3,1)' });
      }
    });
    if (nova) {
      this.o.promjena();
      this.klizi(this.zadnje === null);
    }
  }

  /** Otvoreno stablo pokrije cijeli sto. */
  get preko(): boolean {
    return this.otvorena && this.koja === 'stele';
  }

  ima(j: Jezicak): boolean {
    return this.otkrivene.has(j);
  }

  private dodir(j: Jezicak): void {
    if (this.otvorena && j === this.koja) this.otvori(false);
    else {
      const druga = j !== this.koja;
      if (druga && this.otvorena) {
        this.salteri.sklopi();
        this.o.idi('sto');
      }
      this.pokazi(j);
      if (this.otvorena && druga) this.razdijeli();
      this.otvori(true);
    }
  }

  private pokazi(j: Jezicak): void {
    if (j === 'stele' && (j !== this.koja || !this.otvorena)) this.stele.otvorena();
    this.koja = j;
    this.el.dataset.koja = j;
    this.postaviVisinu();
    JEZICCI.forEach((id, n) => {
      klasa(this.jezicci[n]!, 'sa-otvoren', id === j && this.otvorena);
      atribut(this.jezicci[n]!, 'aria-selected', String(id === j && this.otvorena));
      vidljivo(this.listovi[n]!, id === j);
    });
    if (this.zadnje) this.primijeni(this.zadnje.s, this.zadnje.i);
  }

  otvori(da: boolean): void {
    if (da !== this.otvorena) {
      this.otvorena = da;
      klasa(this.el, 'sa-otvorena', da);
      cujno('fascikla');
      this.pokazi(this.koja);
      if (!da) {
        this.salteri.sklopi();
        this.katalog.spusti();
        this.o.idi('sto');
      }
      this.o.promjena();
    }
    this.klizi();
  }

  /** Drugi list se podigne iz fascikle. Miče se kao cjelina: listić po listić bi telefon crtao svaki posebno. */
  private razdijeli(): void {
    pokreni(this.listovi[JEZICCI.indexOf(this.koja)]!, [{ transform: 'translateY(90px) rotate(1.2deg)', opacity: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 230, easing: 'cubic-bezier(.2,.85,.3,1)' });
  }

  private okreniKolut(): void {
    const k = KOLUT[this.koliko]!;
    pomak(nadji(this.kolut, '.sa-kolut-traka'), `translateY(${(-this.koliko * 100) / KOLUT.length}%)`);
    atribut(this.kolut, 'aria-label', `Zapošljava ${k.opis}. Dodirni za drugi izbor.`);
    this.salteri.postaviKoliko(k.id);
    if (this.zadnje) this.primijeni(this.zadnje.s, this.zadnje.i);
  }

  /* ───────────── klizanje ───────────── */

  velicina(visina: number, visinaStabla: number): void {
    this.sigurno = parseFloat(getComputedStyle(this.el).paddingBottom) || 0;
    this.visina = visina;
    this.visinaStabla = visinaStabla;
    this.postaviVisinu();
    if (!this.prst) this.klizi(true);
  }

  private get lista(): number {
    return this.koja === 'stele' ? this.visinaStabla : this.visina;
  }

  /** Kad druga fascikla ima drugu visinu, jezičci ostanu gdje jesu, pa ih opruga odnese na novo mjesto. */
  private postaviVisinu(): void {
    const v = this.lista;
    if (v === this.postavljena) return;
    this.y += v - this.postavljena;
    this.postavljena = v;
    this.list.style.height = `${v}px`;
    this.el.style.height = `${JEZICAK + v + this.sigurno}px`;
    this.crtaj();
  }

  /** Koliko fascikla zauzima dolje kad se smiri. */
  rub(): number {
    if (!this.otkrivene.size) return this.sigurno + 6;
    return JEZICAK + this.sigurno + (this.otvorena && this.koja !== 'stele' ? this.visina : VIRI);
  }

  /** Neprozirna visina od dna; dok se fascikla miče ili je prst drži, iza nje se još vidi soba. */
  get pokriveno(): number {
    return this.otvorena && !this.kadar && !this.prst ? this.lista + this.sigurno : 0;
  }

  private get cilj(): number {
    if (this.otvorena) return 0;
    return this.otkrivene.size ? this.lista - VIRI : JEZICAK + this.lista - 6;
  }

  private crtaj(): void {
    // Ispod nule (prst vuče preko kraja) opire se.
    const y = this.y < 0 ? -Math.sqrt(-this.y) * 1.6 : this.y;
    this.el.style.transform = `translateY(${y.toFixed(1)}px)`;
  }

  private klizi(odmah = false): void {
    // U skrivenom prozoru rAF stoji, pa fascikla samo skoči na mjesto.
    if (odmah || mirno() || document.hidden) {
      cancelAnimationFrame(this.kadar);
      this.kadar = 0;
      this.v = 0;
      this.y = this.cilj;
      this.crtaj();
      klasa(this.el, 'sa-klizi', false);
      return;
    }
    klasa(this.el, 'sa-klizi', true);
    if (!this.kadar) {
      this.proslo = 0;
      this.kadar = requestAnimationFrame(this.korak);
    }
  }

  private korak = (t: number) => {
    const dt = this.proslo ? Math.min(0.04, (t - this.proslo) / 1000) : 0.016;
    this.proslo = t;
    for (let i = 0; i < 4; i++) {
      const h = dt / 4;
      this.v += ((this.cilj - this.y) * 430 - this.v * 33) * h;
      this.y += this.v * h;
    }
    const stigla = Math.abs(this.cilj - this.y) < 0.3 && Math.abs(this.v) < 6;
    if (stigla) this.y = this.cilj;
    this.crtaj();
    this.kadar = stigla ? 0 : requestAnimationFrame(this.korak);
    if (stigla) {
      this.v = 0;
      klasa(this.el, 'sa-klizi', false);
    }
  };

  private dolje(e: PointerEvent, red: HTMLElement): void {
    if (this.prst || (e.target as Element).closest('.sa-kolut, .sa-telefon')) return;
    const j = (e.target as Element).closest<HTMLElement>('.sa-jezicak');
    if (!j && !this.otvorena) return;
    cancelAnimationFrame(this.kadar);
    this.kadar = 0;
    this.prst = { id: e.pointerId, y0: e.clientY, od: this.y, zadnji: e.clientY, kad: e.timeStamp, brzina: this.v, vuce: false, j };
    try {
      red.setPointerCapture(e.pointerId);
    } catch {
      // Umjetan dodir iz provjere.
    }
  }

  private pomak(e: PointerEvent): void {
    const p = this.prst;
    if (!p || p.id !== e.pointerId) return;
    const dt = Math.max(1, e.timeStamp - p.kad) / 1000;
    p.brzina += ((e.clientY - p.zadnji) / dt - p.brzina) * 0.45;
    p.zadnji = e.clientY;
    p.kad = e.timeStamp;
    if (!p.vuce && Math.abs(e.clientY - p.y0) < 7) return;
    klasa(this.el, 'sa-klizi', true);
    if (!p.vuce) {
      p.vuce = true;
      if (!this.otvorena && p.j) {
        const y = this.y;
        this.pokazi(p.j.dataset.j as Jezicak);
        // Druga visina ispod prsta: hvatište se pomjeri s njom.
        p.od += this.y - y;
      }
    }
    this.y = Math.min(JEZICAK + this.lista + this.sigurno, p.od + e.clientY - p.y0);
    this.crtaj();
  }

  private gore(e: PointerEvent): void {
    const p = this.prst;
    if (!p || p.id !== e.pointerId) return;
    this.prst = null;
    if (!p.vuce) {
      if (p.j && e.type === 'pointerup') this.dodir(p.j.dataset.j as Jezicak);
      else this.klizi();
      return;
    }
    this.v = p.brzina;
    // Gdje bi se sama zaustavila odlučuje je li otvorena.
    this.otvori(this.y + p.brzina * 0.16 < this.lista * 0.5);
  }

  /* ───────────── stanje ───────────── */

  primijeni(s: Stanje, i: Izracun): void {
    this.zadnje = { s, i };
    // Osvježava se samo ono što se vidi; ostalo dobije zadnje stanje kad se otvori.
    if (this.otvorena || this.prst?.vuce) this.osvjezi(s, i);
    vidljivo(this.kolut, this.otvorena && this.koja === 'salteri' && s.salteri.maticni.zaposleni > 0);
    // Marka proviri iza jezička kad se ima šta kupiti.
    const moze = [FasciklaSaltera.moze(i), i.nabavka.some((n) => n.moze), FasciklaStela.moze(i)];
    JEZICCI.forEach((j, n) => klasa(this.jezicci[n]!, 'sa-moze', moze[n]! && !(this.otvorena && j === this.koja)));
  }

  private osvjezi(s: Stanje, i: Izracun): void {
    if (this.koja === 'salteri') this.salteri.primijeni(s, i);
    else if (this.koja === 'nabavka') this.katalog.primijeni(s.odozgo, i);
    else this.stele.primijeni(s, i);
  }

  pogled(p: Pogled): void {
    this.salteri.pogled(p);
  }

  signal(s: Signal): void {
    this.salteri.signal(s);
    this.katalog.signal(s);
    this.stele.signal(s);
  }

  unisti(): void {
    cancelAnimationFrame(this.kadar);
  }
}
