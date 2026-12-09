/**
 * Let bodova „+N“: zlatna pločica iskoči kod izvora, leti (s tragom) do rezultata igrača,
 * tamo prsnu konfete i rezultat se odbroji do nove vrijednosti. Ne zna ništa o igračima ni
 * bazi — pozivalac daje elemente i šta da radi s vrijednošću koja se odbrojava.
 */
import { centerOf, esc, played, wait } from './dom';

export interface FlyGainOpts {
  /** Omotač ekrana (koordinate leta) i sloj za animacije preko njega. */
  host: HTMLElement;
  fx: HTMLElement;
  /** Odakle let kreće i gdje je rezultat. */
  src: Element;
  dst: Element;
  gain: number;
  from: number;
  to: number;
  label?: string;
  /** Brži let (npr. Parovi: bodovi za svaki potez ne smiju kasniti za igrom). */
  fast?: boolean;
  /** Prikaz je zastario (nova runda, izlazak) — prekini. */
  stale: () => boolean;
  /** Element s rezultatom; traži se ponovo u svakom kadru jer se ekran može ponovo nacrtati. */
  scoreEl: () => HTMLElement | null;
  /** Vrijednost koja se upravo prikazuje (da je ponovno crtanje ekrana zadrži). */
  onValue: (v: number) => void;
}

export async function flyGain(o: FlyGainOpts): Promise<void> {
  const { host, fx, src, dst, gain, from, to, label = '', fast = false, stale } = o;
  const T = fast ? { pop: 300, hold: 250, fly: 600, count: 400 } : { pop: 380, hold: 750, fly: 950, count: 800 };
  src.closest('.sb-res')?.classList.add('sb-res-hit');
  const a = centerOf(host, src);
  const b = centerOf(host, dst);
  const pill = document.createElement('div');
  pill.className = 'sb-fly';
  pill.innerHTML = `<b>+${gain}</b>${label ? `<small>${esc(label)}</small>` : ''}`;
  fx.appendChild(pill);
  // Uvećana pločica (×1,4) mora ostati unutar ekrana.
  const half = (pill.offsetWidth * 1.4) / 2 + 8;
  const maxX = host.clientWidth - half;
  a.x = Math.max(half, Math.min(maxX, a.x));
  const at = (x: number, y: number, sc: number) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${sc})`;
  let trail: ReturnType<typeof setInterval> | undefined;
  try {
    await played(pill.animate([{ transform: at(a.x, a.y, 0) }, { transform: at(a.x, a.y - 10, 1.4) }], {
      duration: T.pop,
      easing: 'cubic-bezier(.3,1.6,.5,1)',
      fill: 'forwards',
    }));
    await wait(T.hold);
    if (stale()) return;
    trail = setInterval(() => {
      const r = pill.getBoundingClientRect();
      const h = host.getBoundingClientRect();
      const dot = document.createElement('i');
      dot.className = 'sb-fly-dot';
      dot.style.transform = `translate(${r.left - h.left + r.width / 2}px, ${r.top - h.top + r.height / 2}px)`;
      fx.appendChild(dot);
      dot.animate([{ opacity: 0.9, scale: '1' }, { opacity: 0, scale: '0.2' }], { duration: 400 });
      // Tajmer, ne `finished`: u skrivenoj kartici animacija stoji, a tačkice bi se gomilale.
      setTimeout(() => dot.remove(), 450);
    }, 30);
    const mid = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - 50 };
    await played(pill.animate(
      [
        { transform: at(a.x, a.y - 10, 1.4) },
        { transform: at(mid.x, mid.y, 1.1), offset: 0.5 },
        { transform: at(b.x, b.y, 0.35) },
      ],
      { duration: T.fly, easing: 'ease-in-out', fill: 'forwards' },
    ));
  } catch (e) {
    if (import.meta.env.DEV) console.warn('flyGain: animacija prekinuta', e);
    return;
  } finally {
    clearInterval(trail);
    pill.remove();
  }
  if (stale()) return;
  // Prasak konfeta na rezultatu
  for (let i = 0; i < 14; i++) {
    const c = document.createElement('i');
    c.className = 'sb-burst';
    c.style.background = `var(--sb-confetti-${(i % 6) + 1})`;
    const ang = (i / 14) * Math.PI * 2;
    const dist = 40 + Math.random() * 30;
    fx.appendChild(c);
    c.animate(
      [
        { transform: `translate(${b.x}px, ${b.y}px)`, opacity: 1 },
        {
          transform: `translate(${b.x + Math.cos(ang) * dist}px, ${b.y + Math.sin(ang) * dist}px) rotate(200deg)`,
          opacity: 0,
        },
      ],
      { duration: 650, easing: 'ease-out' },
    );
    setTimeout(() => c.remove(), 700);
  }
  // Rezultat poskoči, nakratko pozeleni i odbroji do nove vrijednosti
  const t0 = performance.now();
  let firstFrame = true;
  await new Promise<void>((resolve) => {
    let over = false;
    // Rezerva: u skrivenoj kartici requestAnimationFrame ne radi — skoči na konačan rezultat.
    const backup = setTimeout(() => step(t0 + T.count), T.count + 300);
    const step = (t: number) => {
      if (over) return;
      const p = Math.max(0, Math.min(1, (t - t0) / T.count));
      const v = Math.round(from + (to - from) * p);
      o.onValue(v);
      const el = o.scoreEl();
      if (el) {
        el.textContent = String(v);
        if (firstFrame || !el.classList.contains('hit')) {
          // ponovo pokreni poskok (i za drugi korak bodova)
          el.classList.remove('hit');
          void el.offsetWidth;
          el.classList.add('hit');
        }
        firstFrame = false;
      }
      if (p < 1 && !stale()) requestAnimationFrame(step);
      else {
        over = true;
        clearTimeout(backup);
        resolve();
      }
    };
    requestAnimationFrame(step);
  });
}
