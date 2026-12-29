/** Crtanje bez WebGL2: isto tlo, a klikeri su gotove sličice koje se samo okreću. */
import { CELIK, MJEHURI, OKO, PORCULAN, PRASINA, type Vrsta } from '../vrste';
import type { Crtac, Crtani } from './crtac';

const S = 96;
const rgb = (b: readonly number[], a = 1) => `rgba(${b.map((x) => Math.round(x * 255)).join(',')},${a})`;

function sara(v: Vrsta): HTMLCanvasElement {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, r = S / 2;
  c.width = c.height = S;
  g.translate(r, r);
  g.beginPath();
  g.arc(0, 0, r - 1, 0, 7);
  g.clip();
  g.fillStyle = v.tip === PORCULAN || v.tip === CELIK ? rgb(v.a) : rgb(v.a.map((x) => x * 0.55 + 0.12), 0.82);
  g.fillRect(-r, -r, S, S);
  g.lineCap = 'round';
  if (v.tip === MJEHURI || v.tip === PRASINA) {
    g.fillStyle = rgb(v.b, 0.85);
    for (let i = 0; i < 16; i++) { g.beginPath(); g.arc(Math.sin(i * 2.4) * r * 0.66, Math.cos(i * 1.7) * r * 0.66, v.tip === MJEHURI ? 5 : 2.6, 0, 7); g.fill(); }
  } else if (v.tip !== CELIK) {
    for (const [boja, k] of [[v.a, 0], [v.b, 1]] as const) {
      g.strokeStyle = rgb(boja);
      g.lineWidth = v.tip === OKO ? 13 : 9;
      for (let i = k; i < 4; i += 2) { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(Math.cos(i * 1.57) * r * 0.6, Math.sin(i * 1.57) * r * 0.6, Math.cos(i * 1.57 + 0.9) * r * 0.8, Math.sin(i * 1.57 + 0.9) * r * 0.8); g.stroke(); }
    }
  }
  return c;
}

export class Rezerva implements Crtac {
  koraka = 16;
  private readonly g: CanvasRenderingContext2D;
  private readonly slicice = new Map<Vrsta, HTMLCanvasElement>();
  private pozadina: HTMLCanvasElement | null = null;
  private gustina = 1;

  constructor(private readonly platno: HTMLCanvasElement) {
    this.g = platno.getContext('2d')!;
  }

  velicina(w: number, h: number, gustina: number) {
    this.gustina = gustina;
    this.platno.width = Math.round(w * gustina);
    this.platno.height = Math.round(h * gustina);
  }

  tlo(slika: HTMLCanvasElement) { this.pozadina = slika; }

  crtaj(klikeri: readonly Crtani[]) {
    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (this.pozadina) g.drawImage(this.pozadina, 0, 0, this.platno.width, this.platno.height);
    g.setTransform(this.gustina, 0, 0, this.gustina, 0, 0);
    for (const { x, y, r } of klikeri) {
      const s = g.createRadialGradient(x + r * 0.45, y + r * 0.5, r * 0.3, x + r * 0.45, y + r * 0.5, r * 1.25);
      s.addColorStop(0, 'rgba(8,12,16,.6)'); s.addColorStop(1, 'rgba(8,12,16,0)');
      g.fillStyle = s;
      g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
    }
    for (const { x, y, r, vrsta, o } of klikeri) {
      let slika = this.slicice.get(vrsta);
      if (!slika) this.slicice.set(vrsta, (slika = sara(vrsta)));
      g.save();
      g.translate(x, y);
      g.rotate(Math.atan2(o[1]!, o[0]!));
      g.drawImage(slika, -r, -r, r * 2, r * 2);
      g.restore();
      const s = g.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.05, x, y, r);
      s.addColorStop(0, 'rgba(255,255,255,.95)'); s.addColorStop(0.16, 'rgba(255,255,255,.25)'); s.addColorStop(0.6, 'rgba(255,255,255,0)'); s.addColorStop(1, 'rgba(6,10,14,.5)');
      g.fillStyle = s;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
    }
  }

  unisti() { this.slicice.clear(); }
}
