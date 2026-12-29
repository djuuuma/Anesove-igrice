/** Kesa: izabrani kliker velik i okreće se pod prstom, ispod svih 24. Zaključani su samo obris kredom. */
import { pobjedaTekst, ukupnoZvjezdica, zvjezdicaTekst, type Napredak } from '../logic/napredak';
import { otkljucana, VRSTE, type Vrsta } from '../vrste';
import { kotrljaj, okret, type Crtani } from './crtac';
import { mirno, NAZAD } from './izgled';
import { tloPrazno } from './nacrtaj';
import type { Mjere, Platno, Prizor } from './Platno';

const uslovTekst = (v: Vrsta, pobjede: number, zv: number): string => {
  if (!v.uslov) return 'U kesi od početka';
  if ('pobjede' in v.uslov) return pobjede >= v.uslov.pobjede ? `Osvojen za ${akuzativ(pobjedaTekst(v.uslov.pobjede))}` : `Treba ${pobjedaTekst(v.uslov.pobjede)} protiv komšije, imaš ${pobjede}`;
  return zv >= v.uslov.zvjezdice ? `Osvojen za ${akuzativ(zvjezdicaTekst(v.uslov.zvjezdice))}` : `Treba ${zvjezdicaTekst(v.uslov.zvjezdice)} u izazovima, imaš ${zv}`;
};
/** „1 pobjeda“ → „1 pobjedu“; ostali brojevi su isti. */
const akuzativ = (t: string) => t.replace(/^(\d*1 \w+)a$/, '$1u');

export class Kesa implements Prizor {
  readonly el = document.createElement('div');
  readonly naEkranu = true;
  private izabran = 0;
  private gledan = 0;
  private veliki: Crtani;
  private readonly mali: Crtani[];
  private napredak: Napredak = { nivoi: {}, pobjede: 0 };
  private vuce: { id: number; x: number; y: number } | null = null;
  private brzina: [number, number] = [0, 0];

  constructor(private readonly platno: Platno, private readonly uzmi: (vrsta: number) => void, nazad: () => void) {
    this.veliki = { x: 0, y: 0, r: 1, vrsta: VRSTE[0]!, o: okret(0.5, 1.45, 0.9) };
    this.mali = VRSTE.map((vrsta, i) => ({ x: 0, y: 0, r: 1, vrsta, o: okret(i * 1.7, i * 2.3 + 0.5, i * 0.9) }));
    this.el.className = 'kl-ekran kl-kesa';
    this.el.innerHTML = `<header class="kl-zag"><button class="kl-ikona" aria-label="Meni">${NAZAD}</button><h2>Kesa</h2><span></span></header>
<div class="kl-izlog"></div><div class="kl-opis" role="status"><b></b><p></p></div><div class="kl-mreza">${VRSTE.map((v, i) => `<button data-vrsta="${i}" aria-label="${v.ime}"></button>`).join('')}</div><button class="kl-glavno">Igraj ovim</button>`;
    this.el.querySelector<HTMLElement>('.kl-ikona')!.onclick = nazad;
    this.el.querySelector<HTMLElement>('.kl-mreza')!.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-vrsta]');
      if (b) this.pogledaj(Number(b.dataset.vrsta));
    });
    this.el.querySelector<HTMLElement>('.kl-glavno')!.onclick = () => { if (this.moze(this.gledan)) this.uzmi(this.gledan); };
    const izlog = this.el.querySelector<HTMLElement>('.kl-izlog')!;
    izlog.addEventListener('pointerdown', (e) => {
      if (this.vuce) return;
      this.vuce = { id: e.pointerId, x: e.clientX, y: e.clientY };
      this.brzina = [0, 0];
      try { izlog.setPointerCapture(e.pointerId); } catch { /* prst je već dignut */ }
    });
    izlog.addEventListener('pointermove', (e) => {
      const v = this.vuce;
      if (!v || e.pointerId !== v.id) return;
      const dx = e.clientX - v.x, dy = e.clientY - v.y;
      kotrljaj(this.veliki, dx, dy);
      this.brzina = [dx * 40, dy * 40];
      v.x = e.clientX; v.y = e.clientY;
      this.platno.zakazi();
    });
    const pusti = (e: PointerEvent) => { if (e.pointerId === this.vuce?.id) { this.vuce = null; this.platno.zakazi(); } };
    izlog.addEventListener('pointerup', pusti);
    izlog.addEventListener('pointercancel', pusti);
  }

  prikazi(n: Napredak, izabran: number) {
    this.napredak = n;
    this.izabran = izabran;
    this.platno.prikazi(this);
    this.pogledaj(izabran);
  }

  private moze(i: number) { return otkljucana(VRSTE[i]!, this.napredak.pobjede, ukupnoZvjezdica(this.napredak)); }

  private pogledaj(i: number) {
    const v = VRSTE[i]!, zv = ukupnoZvjezdica(this.napredak), moze = this.moze(i), dugme = this.el.querySelector<HTMLButtonElement>('.kl-glavno')!;
    this.gledan = i;
    this.veliki.vrsta = v;
    this.brzina = mirno() ? [0, 0] : [240, 70];
    this.el.querySelector('.kl-opis b')!.textContent = v.ime;
    this.el.querySelector('.kl-opis p')!.textContent = uslovTekst(v, this.napredak.pobjede, zv);
    this.el.querySelector('.kl-zag span')!.textContent = `${VRSTE.filter((_, k) => this.moze(k)).length}/${VRSTE.length}`;
    dugme.disabled = !moze;
    dugme.textContent = !moze ? 'Još nije u kesi' : i === this.izabran ? 'Igraš ovim' : 'Igraj ovim';
    this.el.querySelectorAll<HTMLElement>('[data-vrsta]').forEach((b, k) => {
      b.setAttribute('aria-pressed', String(k === i));
      b.setAttribute('aria-label', `${VRSTE[k]!.ime}${this.moze(k) ? '' : ', zaključan'}`);
      b.classList.toggle('kl-nema', !this.moze(k));
    });
    this.platno.zakazi();
  }

  /** Mjesta se čitaju iz rasporeda dugmadi, pa crtež uvijek leži ispod njih. */
  private rasporedi() {
    const b = this.el.getBoundingClientRect(), sredina = (e: Element, udio: number): [number, number, number] => { const r = e.getBoundingClientRect(); return [r.left - b.left + r.width / 2, r.top - b.top + r.height / 2, Math.min(r.width, r.height) * udio]; };
    [this.veliki.x, this.veliki.y, this.veliki.r] = sredina(this.el.querySelector('.kl-izlog')!, 0.38);
    this.el.querySelectorAll('[data-vrsta]').forEach((e, i) => { const m = this.mali[i]!; [m.x, m.y, m.r] = sredina(e, 0.36); });
  }

  tlo(g: CanvasRenderingContext2D, m: Mjere) {
    this.rasporedi();
    const { x, y, r } = this.veliki;
    tloPrazno(g, m, [[x, y, r * 1.24]], this.mali.filter((_, i) => !this.moze(i)).map((l) => [l.x, l.y, l.r * 0.94] as const));
  }

  kadar(dt: number): boolean {
    if (this.vuce) return false;
    const [vx, vy] = this.brzina, v = Math.hypot(vx, vy);
    if (v < 6) { this.brzina = [0, 0]; return false; }
    kotrljaj(this.veliki, vx * dt, vy * dt);
    const k = Math.max(0, 1 - 1.5 * dt);
    this.brzina = [vx * k, vy * k];
    return true;
  }

  klikeri() { return [...this.mali.filter((_, i) => this.moze(i)), this.veliki]; }

  unisti() { this.el.remove(); }
}
