import { MJESTA, type Izracun, type Karijera, type MjestoId, type PecatUspjeha, type Rub, type Stanje, type UlazOkvira } from '../ugovor';
import { KARTA, MJESTA_TEKST, POZNANICI } from '../tekst';
import { atribut, html, klasa, nadji, pisi, pokreni, pomak, vidljivo, type Satovi } from './dom';
import { trzni } from './dugme';
import { ZNAK } from './ikone';
import { PORTRET_POZNANIKA } from './poznanici';

const REDOM: readonly PecatUspjeha[] = ['zeleni', 'plavi', 'crveni'];
/** Koliko karta ostavlja mjesta naslovu gore i dugmadima dolje, a koliko i pozivnici iznad njih (px). */
const RUB_KARTE: Rub = { gore: 74, dolje: 84, pokriveno: 0 };
const POZIV_VISINA = 92;
/** Najkraća nogara putokaza. */
const NOGA = 16;
/** Koliko poslije zadnje promjene table još gledaju gdje je reljef. */
const PRATI_MS = 700;
const RAZMAK = 5;
/** Tabla ovih mjesta stoji ispred makete, a ne iznad nje; inače bi prekrila maketu iza sebe. */
const ISPRED: ReadonlySet<MjestoId> = new Set(['visoko', 'neum', 'trebinje', 'sarajevo']);
/** Visina makete prema razmaku između Neuma i Trebinja na ekranu. */
const MAKETA = 0.29;

interface Putokaz {
  id: MjestoId;
  el: HTMLButtonElement;
  noga: HTMLElement;
  tabla: HTMLElement;
  w: number;
  h: number;
  x: number;
  y: number;
}

/**
 * Karta za premještaj. Reljef crta scena, a okvir na njega zabode putokaze: žute table naselja s
 * otisnutim pečatima i slikom poznanika. Zatvorena mjesta su prekrivena, kao na gradilištu.
 */
export class Karta {
  readonly el = html(`<div class="sa-karta" hidden><div class="sa-karta-naslov"><b>${KARTA.naslov}</b></div><div class="sa-putokazi"></div>
    <div class="sa-karta-poziv" hidden></div><div class="sa-karta-dno"><button type="button" class="sa-okvir-dugme sa-u-album">${KARTA.album}</button><p class="sa-karta-rijec" role="status"></p><button type="button" class="sa-okvir-dugme sa-sa-karte">${ZNAK.nazad}<span>${KARTA.nazad}</span></button></div></div>`);
  private putokazi: Putokaz[];
  private rijec = nadji(this.el, '.sa-karta-rijec');
  private pozivEl = nadji(this.el, '.sa-karta-poziv');
  rub: Rub = RUB_KARTE;
  private kadar = 0;
  private raspored = '';
  private zadnje: { s: Stanje; i: Izracun } | null = null;
  private satRijeci = 0;
  private izabrano: MjestoId | null = null;
  private nacrtano = false;
  private pratiDo = 0;
  otvorena = false;

  constructor(private ulaz: UlazOkvira, private satovi: Satovi, private o: { izabrano: (m: MjestoId) => void; album: () => void; nazad: () => void; poziv: () => HTMLElement | null }) {
    this.putokazi = MJESTA.map((id) => {
      const el = html<HTMLButtonElement>(`<button type="button" class="sa-putokaz"><span class="sa-noga"></span><span class="sa-naselje"><b>${MJESTA_TEKST[id].ime}</b><span class="sa-naselje-pecati">${REDOM.map((p) => `<i class="sa-u-${p}"></i>`).join('')}</span><span class="sa-foto" hidden></span></span></button>`);
      el.onclick = () => this.mjesto(id);
      return { id, el, noga: nadji(el, '.sa-noga'), tabla: nadji(el, '.sa-naselje'), w: 0, h: 0, x: 0, y: 0 };
    });
    nadji(this.el, '.sa-putokazi').append(...this.putokazi.map((p) => p.el));
    nadji(this.el, '.sa-u-album').onclick = o.album;
    nadji(this.el, '.sa-sa-karte').onclick = o.nazad;
  }

  otvori(s: Stanje, i: Izracun): void {
    this.otvorena = true;
    this.raspored = '';
    this.nacrtano = false;
    this.ulaz.mapa(true, null);
    vidljivo(this.el, true);
    const poziv = this.o.poziv();
    vidljivo(this.pozivEl, !!poziv);
    this.pozivEl.replaceChildren(...(poziv ? [poziv] : []));
    this.rub = poziv ? { ...RUB_KARTE, dolje: RUB_KARTE.dolje + POZIV_VISINA } : RUB_KARTE;
    this.primijeni(s, i);
    pisi(this.rijec, KARTA.dodir);
    // Table se izmjere jednom, dok je sve ostalo sklonjeno.
    for (const p of this.putokazi) [p.w, p.h] = [p.tabla.offsetWidth, p.tabla.offsetHeight];
    this.namjesti();
    this.putokazi.forEach((p, n) => pokreni(p.tabla, [{ transform: 'translateY(-46px) rotate(-7deg)', opacity: 0 }, { transform: 'translateY(3px) rotate(2deg)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 300, delay: 160 + n * 70, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'backwards' }));
    this.slijedi();
  }

  zatvori(): void {
    if (!this.otvorena) return;
    this.otvorena = false;
    cancelAnimationFrame(this.kadar);
    this.kadar = 0;
    vidljivo(this.el, false);
    this.ulaz.mapa(false, null);
  }

  /** Samo ono što se na karti vidi: pečati, poznanici i kuda se smije. */
  primijeni(s: Stanje, i: Izracun): void {
    const prije = this.zadnje?.s;
    this.zadnje = { s, i };
    if (!this.otvorena || (this.nacrtano && prije?.karijera === s.karijera && prije.mjesto === s.mjesto)) return;
    this.nacrtano = true;
    const k: Karijera = s.karijera;
    const sljedece = [...i.dostupnaMjesta].reverse().find((m) => !k.pecati[m]?.includes('zeleni'));
    for (const p of this.putokazi) {
      const pecati = k.pecati[p.id] ?? [];
      const moze = i.dostupnaMjesta.includes(p.id);
      klasa(p.el, 'sa-zaklonjeno', !moze);
      klasa(p.el, 'sa-ovdje', p.id === s.mjesto);
      klasa(p.el, 'sa-mami', p.id === sljedece && p.id !== s.mjesto);
      REDOM.forEach((v, n) => klasa(p.tabla.querySelectorAll('.sa-naselje-pecati i')[n]!, 'sa-ima', pecati.includes(v)));
      const foto = nadji(p.tabla, '.sa-foto');
      const poznat = k.poznanici.includes(p.id);
      if (poznat && !foto.firstElementChild) foto.innerHTML = PORTRET_POZNANIKA[p.id];
      vidljivo(foto, poznat);
      klasa(p.el, 'sa-poznato', poznat);
      atribut(p.el, 'aria-label', `${MJESTA_TEKST[p.id].ime}${p.id === s.mjesto ? ', ovdje ste' : moze ? '' : ', još zatvoreno'}, pečata ${pecati.length} od 3${poznat ? `, poznanik: ${POZNANICI[p.id].ime}` : ''}`);
    }
  }

  /** Dodir na mjesto: na tabli ili na samom reljefu. */
  mjesto(m: MjestoId | null): void {
    const z = this.zadnje;
    if (!z || !this.otvorena) return;
    if (m === null) return;
    if (!z.i.dostupnaMjesta.includes(m)) {
      trzni(this.putokazi.find((p) => p.id === m)!.tabla);
      const prije = MJESTA[MJESTA.indexOf(m) - 1];
      // Prvo nezavršeno na putu dovde, a ne samo susjedno.
      const prvo = MJESTA.find((x) => !z.s.karijera.pecati[x]?.includes('zeleni')) ?? prije;
      if (prvo) this.reci(KARTA.zatvoreno(MJESTA_TEKST[prvo].ime));
      return;
    }
    if (m === z.s.mjesto && !z.s.uspjeh.includes('zeleni')) {
      trzni(this.putokazi.find((p) => p.id === m)!.tabla);
      this.reci(KARTA.ovdje);
      return;
    }
    this.o.izabrano(m);
  }

  /** Mjesto se izdigne iz reljefa dok je nad kartom njegov nalog. */
  oznaci(m: MjestoId | null): void {
    if (!this.otvorena || m === this.izabrano) return;
    this.izabrano = m;
    this.ulaz.mapa(true, m);
    this.slijedi();
  }

  private reci(t: string): void {
    pisi(this.rijec, t);
    pokreni(this.rijec, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 160 });
    this.satovi.stani(this.satRijeci);
    this.satRijeci = this.satovi.za(3600, () => pisi(this.rijec, KARTA.dodir));
  }

  /* ───────────── raspored tabli ───────────── */

  /** Table prate reljef samo dok se on namješta; kad stane, stanu i one. */
  private prati = () => {
    if (!this.otvorena) return;
    const prije = this.raspored;
    this.namjesti();
    if (this.raspored !== prije || !this.raspored) this.pratiDo = performance.now() + PRATI_MS;
    this.kadar = performance.now() < this.pratiDo ? requestAnimationFrame(this.prati) : 0;
  };

  private slijedi(): void {
    this.pratiDo = performance.now() + PRATI_MS;
    if (!this.kadar) this.kadar = requestAnimationFrame(this.prati);
  }

  /** Table stoje iznad mjesta ili ispred njega, a gdje bi se poklopile, razmaknu se i nogara se nagne. */
  private namjesti(): void {
    const vrhovi = this.putokazi.map((p) => this.ulaz.tackaMjesta(p.id));
    if (vrhovi.some((t) => !t)) return;
    const kljuc = vrhovi.map((t) => `${Math.round(t!.x)},${Math.round(t!.y)}`).join(' ');
    if (kljuc === this.raspored) return;
    this.raspored = kljuc;
    const W = this.el.clientWidth;
    const H = this.el.clientHeight;
    const gdje = (id: MjestoId) => vrhovi[MJESTA.indexOf(id)]!;
    const maketa = MAKETA * Math.hypot(gdje('neum').x - gdje('trebinje').x, gdje('neum').y - gdje('trebinje').y);
    const tacke = this.putokazi.map((p, n) => ({ x: vrhovi[n]!.x, y: vrhovi[n]!.y + (ISPRED.has(p.id) ? maketa : 0) }));
    const donja = (p: Putokaz) => p.y + p.h;
    this.putokazi.forEach((p, n) => {
      p.x = tacke[n]!.x - p.w / 2;
      p.y = ISPRED.has(p.id) ? tacke[n]!.y + NOGA / 2 : tacke[n]!.y - NOGA - p.h;
    });
    for (let krug = 0; krug < 90; krug++) {
      let mirno = true;
      for (let a = 0; a < this.putokazi.length; a++)
        for (let b = a + 1; b < this.putokazi.length; b++) {
          const [p, q] = [this.putokazi[a]!, this.putokazi[b]!];
          const dx = Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x) + RAZMAK;
          const dy = Math.min(donja(p), donja(q)) - Math.max(p.y, q.y) + RAZMAK;
          if (dx <= 0 || dy <= 0) continue;
          mirno = false;
          if (dy < dx) {
            const s = (tacke[a]!.y <= tacke[b]!.y ? -1 : 1) * dy * 0.52;
            p.y += s;
            q.y -= s;
          } else {
            const s = (tacke[a]!.x <= tacke[b]!.x ? -1 : 1) * dx * 0.52;
            p.x += s;
            q.x -= s;
          }
        }
      for (const p of this.putokazi) {
        p.x = Math.max(8, Math.min(W - p.w - 8, p.x));
        p.y = Math.max(this.rub.gore + 6, Math.min(H - this.rub.dolje - p.h, p.y));
      }
      if (mirno) break;
    }
    this.putokazi.forEach((p, n) => {
      const t = tacke[n]!;
      pomak(p.el, `translate(${Math.round(p.x)}px,${Math.round(p.y)}px)`);
      // Nogara od donje ivice table do mjesta (ili od gornje, kad je tabla gurnuta ispod njega).
      const ispod = p.y > t.y;
      const ox = Math.max(12, Math.min(p.w - 12, t.x - p.x));
      const oy = ispod ? 4 : p.h - 4;
      const dx = t.x - p.x - ox;
      const dy = t.y - p.y - oy;
      p.noga.style.left = `${ox.toFixed(0)}px`;
      p.noga.style.top = `${oy.toFixed(0)}px`;
      pomak(p.noga, `rotate(${(Math.atan2(-dx, dy) * 57.3).toFixed(1)}deg) scaleY(${(Math.hypot(dx, dy) / 100).toFixed(3)})`);
      pomak(p.tabla, 'none');
    });
  }

  velicina(): void {
    this.raspored = '';
    if (this.otvorena) this.slijedi();
  }

  unisti(): void {
    cancelAnimationFrame(this.kadar);
  }
}
