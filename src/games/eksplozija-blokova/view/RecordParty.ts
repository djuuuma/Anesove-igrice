import { CANDY } from './draw';

/**
 * Vatromet i kiša konfeta iza kartice „Novi rekord!“.
 * Najjači je odmah na početku, pa se smiruje i na kraju stane (da ne troši bateriju);
 * dodir ga uvijek ponovo pokrene.
 */

interface Rocket {
  x: number;
  y: number;
  /** Visina na kojoj puca. */
  ty: number;
  color: string;
  loud: boolean;
}

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  size: number;
  color: string;
  age: number;
  life: number;
  /** Iskra iz vatrometa usporava i gasi se; konfeta polako pada do dna. */
  spark: boolean;
}

const COLORS = [...CANDY.slice(1), '#ffd23f', '#ffffff'];
const MAX_BITS = 600;
/** Dokle pada kiša konfeta, dokle se čuje vatromet i kad se samo ugasi (ms). */
const RAIN_MS = 5000;
const LOUD_MS = 4500;
const SHOW_MS = 20000;
const ROCKET_SPEED = 900;

const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

export class RecordParty {
  private canvas = document.createElement('canvas');
  private g = this.canvas.getContext('2d')!;
  private ro: ResizeObserver;
  private w = 0;
  private h = 0;
  private raf = 0;
  private last = 0;
  /** Proteklo vrijeme predstave (stoji dok je aplikacija u pozadini). */
  private time = 0;
  private nextRocket = 0;
  private rainDebt = 0;
  private rockets: Rocket[] = [];
  private bits: Bit[] = [];

  /** `onBang` se zove kad pukne vatromet koji treba da se čuje. */
  constructor(
    private host: HTMLElement,
    private onBang: () => void,
  ) {
    this.canvas.className = 'slozi-party';
    this.canvas.setAttribute('aria-hidden', 'true');
    host.prepend(this.canvas);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    this.wake();
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.canvas.remove();
  }

  /** Vatromet tačno tamo gdje je igrač dodirnuo (koordinate prozora). */
  burstAt(clientX: number, clientY: number) {
    const rect = this.host.getBoundingClientRect();
    this.explode(clientX - rect.left, clientY - rect.top, pick(COLORS), true);
    this.wake();
  }

  private resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = this.host.clientWidth;
    this.h = this.host.clientHeight;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private wake() {
    if (this.raf) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private launch() {
    this.rockets.push({
      x: this.w * (0.1 + Math.random() * 0.8),
      y: this.h + 10,
      // Većinom iznad kartice, gdje se najbolje vidi
      ty: this.h * (0.06 + Math.random() * 0.28),
      color: pick(COLORS),
      loud: this.time < LOUD_MS,
    });
  }

  private add(bit: Bit) {
    if (this.bits.length < MAX_BITS) this.bits.push(bit);
  }

  private explode(x: number, y: number, color: string, loud: boolean) {
    const second = pick(COLORS);
    const count = 46;
    const power = 190 + Math.random() * 130;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.15;
      // Dva prstena: vanjski u glavnoj boji, unutrašnji u drugoj
      const inner = i % 3 === 0;
      const speed = power * (inner ? 0.5 : 0.85 + Math.random() * 0.3);
      this.add({
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        rot: a,
        vr: (Math.random() - 0.5) * 10,
        size: 5 + Math.random() * 5,
        color: inner ? second : color,
        age: 0,
        life: 0.9 + Math.random() * 0.6,
        spark: true,
      });
    }
    if (loud) this.onBang();
  }

  private spawn(dt: number) {
    if (this.time < RAIN_MS) {
      this.rainDebt += dt * 38;
      while (this.rainDebt >= 1) {
        this.rainDebt--;
        this.add({
          x: Math.random() * this.w,
          y: -14,
          vx: (Math.random() - 0.5) * 60,
          vy: 130 + Math.random() * 150,
          rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 9,
          size: 7 + Math.random() * 6,
          color: pick(COLORS),
          age: 0,
          life: 8,
          spark: false,
        });
      }
    }
    if (this.time < SHOW_MS && this.time >= this.nextRocket) {
      this.launch();
      const gap = this.time < LOUD_MS ? 330 : 1300;
      this.nextRocket = this.time + gap * (0.7 + Math.random() * 0.6);
    }
  }

  private frame = (now: number) => {
    // Nakon povratka iz pozadine ne preskači naglo
    const dt = Math.min(Math.max(now - this.last, 0), 50) / 1000;
    this.last = now;
    this.time += dt * 1000;
    this.spawn(dt);

    const { g } = this;
    g.clearRect(0, 0, this.w, this.h);

    this.rockets = this.rockets.filter((r) => {
      r.y -= ROCKET_SPEED * dt;
      if (r.y <= r.ty) {
        this.explode(r.x, r.ty, r.color, r.loud);
        return false;
      }
      const trail = g.createLinearGradient(0, r.y, 0, r.y + 60);
      trail.addColorStop(0, '#fff6c8');
      trail.addColorStop(1, 'rgba(255, 210, 63, 0)');
      g.fillStyle = trail;
      g.fillRect(r.x - 2, r.y, 4, 60);
      return true;
    });

    this.bits = this.bits.filter((b) => {
      b.age += dt;
      if (b.age >= b.life || b.y > this.h + 20) return false;
      if (b.spark) {
        const drag = Math.exp(-1.9 * dt);
        b.vx *= drag;
        b.vy = b.vy * drag + 130 * dt;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.vr * dt;
      const left = 1 - b.age / b.life;
      const size = b.spark ? b.size * (0.4 + 0.6 * left) : b.size;
      // Konfeta se „prevrće“ dok pada
      const flip = b.spark ? 1 : 0.35 + 0.65 * Math.abs(Math.cos(b.age * 5 + b.size));
      g.save();
      g.globalAlpha = b.spark ? Math.min(1, left * 1.8) : 1;
      g.translate(b.x, b.y);
      g.rotate(b.rot);
      g.fillStyle = b.color;
      g.fillRect(-size / 2, (-size * flip) / 2, size, size * flip);
      g.restore();
      return true;
    });

    const active = this.time < SHOW_MS || this.rockets.length > 0 || this.bits.length > 0;
    this.raf = active ? requestAnimationFrame(this.frame) : 0;
  };
}
