/**
 * Slot mašina (slova Slagalice i brojevi Mog broja): sve se vrti, pa pločice staju jedna po
 * jedna po serverskom vremenu, da svi igrači vide isto.
 */
import { ALPHABET, tileLabel } from '../../logic/slagalica';

/** Prvih SLOT_SPIN_PART vrtnje se sve vrti; zadnja pločica staje na SLOT_END_PART. */
export const SLOT_SPIN_PART = 0.35;
export const SLOT_END_PART = 0.9;
/** Ako se početak vrtnje ne može odrediti, pretpostavi ovoliko (mora pratiti SQL). */
export const SPIN_FALLBACK_MS = 5000;

/**
 * Trenuci (serversko vrijeme) kad staje svaka od `n` pločica. `spinFrom` = updated_at reda u
 * trenutku generisanja (za vrijeme vrtnje se red ne mijenja), `end` = play_from.
 */
export function slotStops(spinFrom: number, end: number, n: number): number[] {
  let len = end - spinFrom;
  if (!(len >= 1000 && len <= 15_000)) len = SPIN_FALLBACK_MS;
  const first = end - len + len * SLOT_SPIN_PART;
  const last = end - len + len * SLOT_END_PART;
  const step = n > 1 ? (last - first) / (n - 1) : 0;
  return Array.from({ length: n }, (_, i) => Math.round(first + i * step));
}

/**
 * Vrtnja: elementi s data-spin dobijaju nasumične vrijednosti dok traje, a oni s data-stop
 * stanu u svoje vrijeme. Parovi: pitanje s data-type se „otkucava“.
 */
export class SpinTicker {
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly root: HTMLElement,
    private readonly now: () => number,
  ) {}

  start() {
    if (this.timer) return;
    const pick = (a: number[]) => a[Math.floor(Math.random() * a.length)];
    const pools: Record<string, () => number> = {
      small: () => 1 + Math.floor(Math.random() * 9),
      mid: () => pick([10, 15, 20]),
      big: () => pick([25, 50, 75, 100]),
      target: () => 100 + Math.floor(Math.random() * 900),
    };
    const letter = () => tileLabel(ALPHABET[Math.floor(Math.random() * ALPHABET.length)]);
    this.timer = setInterval(() => {
      const now = this.now();
      // Parovi: pitanje se „otkucava“ (napisani dio + nevidljivi ostatak, da se tekst ne pomjera).
      for (const q of this.root.querySelectorAll<HTMLElement>('[data-type]')) {
        const full = q.dataset.type ?? '';
        const n = Math.max(0, Math.floor((now - Number(q.dataset.typeFrom)) / Number(q.dataset.typeMs)));
        const [shown, ghost] = q.children;
        if (shown && ghost) {
          shown.textContent = full.slice(0, n);
          ghost.textContent = full.slice(n);
        }
      }
      for (const el of this.root.querySelectorAll<HTMLElement>('[data-spin]')) {
        const kind = el.dataset.spin!;
        if (el.dataset.stop && now >= Number(el.dataset.stop)) {
          // Slot mašina: ovo slovo je stalo — pokaži pravo slovo uz mali „poskok“.
          el.removeAttribute('data-spin');
          el.classList.remove('spin', 'sb-target-spin');
          el.classList.add('stop');
          if (el.dataset.vowel) el.classList.add('sb-tile-big');
          el.textContent = el.dataset.label ?? '';
          continue;
        }
        el.textContent = kind === 'letter' ? letter() : String(pools[kind]?.() ?? '');
      }
    }, 70);
  }

  stop() {
    clearInterval(this.timer);
    this.timer = undefined;
  }
}
