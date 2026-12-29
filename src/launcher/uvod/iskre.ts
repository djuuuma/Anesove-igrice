/** Iskre uvoda: jedno platno preko ekrana, dijelovi u obliku koji pripada igri. Traju oko sekunde. */
import { KARO, PIK, SRCE } from '../scene/dijelovi';
import type { Iskre, OblikIskre } from './tip';

interface Dio {
  x: number;
  y: number;
  vx: number;
  vy: number;
  u: number;
  vu: number;
  v: number;
  boja: string;
  zivot: number;
  i: number;
}

const SLOVA = 'ŠLAGČIKEŽO';
let karte: Path2D[] | null = null;

const crtaj: Record<OblikIskre, (g: CanvasRenderingContext2D, d: Dio) => void> = {
  kocka(g, { v }) {
    g.beginPath();
    g.roundRect(-v, -v, 2 * v, 2 * v, v * 0.3);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.45)';
    g.fillRect(-v * 0.8, -v * 0.85, v * 1.6, v * 0.4);
    g.fillStyle = 'rgba(0,0,0,.22)';
    g.fillRect(-v * 0.8, v * 0.5, v * 1.6, v * 0.35);
  },
  slovo(g, { v, i }) {
    if (i % 2) {
      // Zvjezdica s četiri kraka
      g.beginPath();
      for (let k = 0; k < 8; k++) {
        const r = k % 2 ? v * 0.32 : v * 1.1;
        g.lineTo(r * Math.cos((k * Math.PI) / 4), r * Math.sin((k * Math.PI) / 4));
      }
      g.fill();
      return;
    }
    g.beginPath();
    g.roundRect(-v, -v, 2 * v, 2 * v, v * 0.4);
    g.fill();
    g.fillStyle = '#5b1f9a';
    g.font = `900 ${v * 1.6}px 'Baloo 2 Variable', 'Baloo 2', sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(SLOVA[i % SLOVA.length], 0, v * 0.12);
  },
  karta(g, { v, i }) {
    karte ??= [SRCE, PIK, KARO].map((p) => new Path2D(p));
    g.scale(v / 38, v / 38);
    g.translate(-50, -50);
    g.fill(karte[i % 3]);
  },
  oblak(g, { v }) {
    g.beginPath();
    g.arc(0, 0, v * 1.7, 0, 7);
    g.arc(v * 1.5, v * 0.4, v * 1.2, 0, 7);
    g.arc(-v * 1.5, v * 0.4, v * 1.1, 0, 7);
    g.fill();
  },
  zar(g, { v }) {
    const a = g.globalAlpha;
    g.globalAlpha = a * 0.25;
    g.beginPath();
    g.arc(0, 0, v * 1.3, 0, 7);
    g.fill();
    g.globalAlpha = a;
    g.beginPath();
    g.arc(0, 0, v * 0.5, 0, 7);
    g.fill();
  },
  papir(g, { v }) {
    g.fillRect(-v, -v * 1.35, v * 2, v * 2.7);
    g.fillStyle = 'rgba(75,58,140,.55)';
    for (const y of [-0.85, -0.4, 0.05]) g.fillRect(-v * 0.68, v * y, v * 1.3, v * 0.17);
    g.fillRect(v * 0.1, v * 0.5, v * 0.55, v * 0.5);
  },
  polje(g, { v, i }) {
    g.beginPath();
    g.roundRect(-v, -v, 2 * v, 2 * v, v * 0.45);
    g.fill();
    g.fillStyle = '#1a1c23';
    g.font = `800 ${v * 1.7}px 'Baloo 2 Variable', 'Baloo 2', sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String((i % 9) + 1), 0, v * 0.14);
  },
  kliker(g, { v }) {
    const lopta = (x: number, r: number, boja: string) => {
      g.fillStyle = boja;
      g.beginPath();
      g.arc(x, x, r, 0, 7);
      g.fill();
    };
    lopta(v * 0.35, v * 1.1, 'rgba(13,19,24,.35)');
    lopta(0, v, String(g.strokeStyle));
    lopta(v * 0.2, v * 0.72, 'rgba(13,19,24,.16)');
    lopta(-v * 0.34, v * 0.26, 'rgba(255,255,255,.9)');
  },
  latica(g, { v }) {
    g.beginPath();
    g.moveTo(0, -v * 1.4);
    g.quadraticCurveTo(v * 1.5, -v * 0.2, 0, v * 1.2);
    g.quadraticCurveTo(-v * 1.5, -v * 0.2, 0, -v * 1.4);
    g.fill();
  },
  snijeg(g, { v, i }) {
    if (i % 3) {
      g.beginPath();
      g.arc(0, 0, v * 0.7, 0, 7);
      g.fill();
      return;
    }
    g.lineWidth = v * 0.24;
    g.lineCap = 'round';
    g.beginPath();
    for (let k = 0; k < 3; k++) {
      const x = v * 1.15 * Math.cos((k * Math.PI) / 3);
      const y = v * 1.15 * Math.sin((k * Math.PI) / 3);
      g.moveTo(-x, -y);
      g.lineTo(x, y);
    }
    g.stroke();
  },
};

/** Pusti iskre iz tačke (x, y); vraća funkciju koja ih odmah gasi. */
export function pustiIskre(platno: HTMLCanvasElement, x: number, y: number, o: Iskre): () => void {
  const W = platno.clientWidth;
  const H = platno.clientHeight;
  const g = platno.getContext('2d');
  if (!g || !W || !H) return () => {};
  const gustina = Math.min(window.devicePixelRatio || 1, 2);
  platno.width = W * gustina;
  platno.height = H * gustina;
  const k = Math.min(1.5, H / 800);
  const dijelovi: Dio[] = Array.from({ length: o.broj }, (_, i) => {
    const u = (i / o.broj) * 2 * Math.PI + Math.random() * 0.4;
    const s = o.sila * k * (0.35 + Math.random() * 0.75);
    return {
      x: x + Math.cos(u) * 24,
      y: y + Math.sin(u) * 24,
      vx: Math.cos(u) * s,
      vy: Math.sin(u) * s - (o.teza > 0 ? o.sila * 0.3 * k : 0),
      u: Math.random() * 6,
      vu: (Math.random() - 0.5) * 14,
      v: (5 + Math.random() * 7) * k,
      boja: o.boje[i % o.boje.length],
      zivot: 0.65 + Math.random() * 0.45,
      i,
    };
  });
  let prije = performance.now();
  let t = 0;
  let r = requestAnimationFrame(function kadar(sad) {
    const dt = Math.min(0.034, Math.max(0, (sad - prije) / 1000));
    prije = sad;
    t += dt;
    g.setTransform(gustina, 0, 0, gustina, 0, 0);
    g.clearRect(0, 0, W, H);
    let ima = false;
    for (const d of dijelovi) {
      if (t > d.zivot) continue;
      ima = true;
      const otpor = Math.exp(-2.1 * dt);
      d.vx *= otpor;
      d.vy = d.vy * otpor + o.teza * k * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.u += d.vu * dt;
      g.save();
      g.translate(d.x, d.y);
      g.rotate(o.oblik === 'oblak' || o.oblik === 'kliker' ? 0 : d.u); // sjena i odsjaj ostaju na svojoj strani
      g.globalAlpha = Math.min(1, ((d.zivot - t) / d.zivot) * 2.4);
      g.fillStyle = d.boja;
      g.strokeStyle = d.boja;
      crtaj[o.oblik](g, d);
      g.restore();
    }
    if (ima) r = requestAnimationFrame(kadar);
  });
  return () => cancelAnimationFrame(r);
}
