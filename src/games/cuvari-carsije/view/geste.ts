/**
 * Dodiri po mapi: dodir, štipanje (zum), prevlačenje kad je zumirano, točkić miša i dodirna ploha.
 * Dodir se javlja samo ako se prst nije pomjerio i ako nije bilo štipanja.
 */
import type { Scena } from './scena';

export interface GesteOpcije {
  dodir(x: number, y: number): void;
  /** Miš iznad mape bez pritisnutog dugmeta (duh tornja). */
  lebdi(x: number, y: number): void;
  odlazi(): void;
  /** Slika se pomjerila ili zumirala. */
  zum(): void;
}

const PRAG = 12;

export class Geste {
  private prsti = new Map<number, { x: number; y: number }>();
  private pocetak = { x: 0, y: 0 };
  private pomjeren = false;
  private c: HTMLCanvasElement;

  constructor(private scena: Scena, private o: GesteOpcije) {
    const c = this.c = scena.renderer.domElement;
    c.addEventListener('pointerdown', this.dolje);
    c.addEventListener('pointermove', this.pomak);
    c.addEventListener('pointerup', this.gore);
    c.addEventListener('pointercancel', this.gore);
    // bez ovoga preglednik poslije dodira pošalje i klik: panel tornja se otvori pod prstom, pa klik pogodi njegovo dugme (npr. „Prodaj“)
    c.addEventListener('touchend', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    c.addEventListener('pointerleave', () => { if (!this.prsti.size) o.odlazi(); });
    c.addEventListener('wheel', this.tocak, { passive: false });
    // Safari: štipanje na dodirnoj plohi ne smije zumirati stranicu
    c.addEventListener('gesturestart', (e) => e.preventDefault());
  }

  /** Mjesto na platnu (CSS pikseli). */
  private na(x: number, y: number): [number, number] { const r = this.c.getBoundingClientRect(); return [x - r.left, y - r.top]; }

  private dolje = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try { this.c.setPointerCapture(e.pointerId); } catch { /* prst je već podignut */ }
    this.prsti.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.prsti.size === 1) { this.pocetak = { x: e.clientX, y: e.clientY }; this.pomjeren = false; }
    else this.pomjeren = true;
  };

  private pomak = (e: PointerEvent) => {
    const p = this.prsti.get(e.pointerId);
    if (!p) { if (e.pointerType === 'mouse') this.o.lebdi(e.clientX, e.clientY); return; }
    const x0 = p.x, y0 = p.y;
    if (this.prsti.size === 1) {
      if (!this.pomjeren) {
        if (Math.hypot(e.clientX - this.pocetak.x, e.clientY - this.pocetak.y) < PRAG) return;
        this.pomjeren = true;
      }
      p.x = e.clientX; p.y = e.clientY;
      if (this.scena.zum.z > 1) { this.scena.povuci(p.x - x0, p.y - y0); this.o.zum(); }
      return;
    }
    if (this.prsti.size !== 2) { p.x = e.clientX; p.y = e.clientY; return; }
    const drugi = [...this.prsti].find(([id]) => id !== e.pointerId)![1];
    const d0 = Math.hypot(x0 - drugi.x, y0 - drugi.y), d1 = Math.hypot(e.clientX - drugi.x, e.clientY - drugi.y);
    p.x = e.clientX; p.y = e.clientY;
    const [mx, my] = this.na((x0 + drugi.x) / 2, (y0 + drugi.y) / 2);
    if (d0 > 8) this.scena.zumirajOko(d1 / d0, mx, my);
    this.scena.povuci((p.x - x0) / 2, (p.y - y0) / 2);
    this.o.zum();
  };

  private gore = (e: PointerEvent) => {
    if (!this.prsti.delete(e.pointerId)) return;
    if (!this.prsti.size && !this.pomjeren && e.type === 'pointerup') this.o.dodir(e.clientX, e.clientY);
  };

  private tocak = (e: WheelEvent) => {
    e.preventDefault();
    // štipanje na dodirnoj plohi stiže kao točkić s ctrl, sitnim koracima
    const korak = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY, sitno = e.ctrlKey || Math.abs(korak) < 40;
    const [x, y] = this.na(e.clientX, e.clientY);
    this.scena.zumirajOko(Math.exp(-Math.max(-120, Math.min(120, korak)) * (e.ctrlKey ? 0.01 : 0.0022)), x, y, !sitno);
    this.o.zum();
  };
}
