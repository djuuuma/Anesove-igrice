/**
 * Male DOM pomoćne funkcije koje dijele svi ekrani Slagalice (dvoboj, grupna igra i dijelovi
 * mini-igara). Bez stanja i bez veze s bazom.
 */

export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Sačekaj kraj animacije, ali najduže njeno trajanje + 400 ms. U skrivenoj kartici (igrač je
 * izašao iz aplikacije) animacije skoro stoje — let bodova bi zapeo; ovako se samo završi.
 */
export const played = async (anim: Animation) => {
  const ms = Number(anim.effect?.getTiming().duration) || 0;
  await Promise.race([anim.finished, wait(ms + 400)]);
  if (anim.playState !== 'finished') anim.finish();
};

export const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Centar elementa u koordinatama omotača `host` (preko njega leži sloj za animacije). */
export function centerOf(host: Element, el: Element) {
  const h = host.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  return { x: r.left - h.left + r.width / 2, y: r.top - h.top + r.height / 2 };
}
