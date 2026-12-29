/** Sitnice zajedničke ekranima. */
export const mirno = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

const ZVIJEZDA = 'M12 2 15 8.6 22 9.4 16.8 14.2 18.3 21.200 12 17.700 5.700 21.200 7.200 14.200 2 9.400 9 8.600Z';
/** Tri zvjezdice, `n` punih (ukras; broj se kaže i tekstom). */
export const zvjezdiceSvg = (n: number) =>
  `<span class="kl-zv" aria-hidden="true">${[1, 2, 3].map((k) => `<svg viewBox="0 0 24 24"${k <= n ? ' class="kl-puna"' : ''}><path d="${ZVIJEZDA}"/></svg>`).join('')}</span>`;

const crta = (put: string) => `<svg viewBox="0 0 26 26" class="kl-crta" aria-hidden="true"><path d="${put}"/></svg>`;
export const SPISAK = crta('M6 8h14M6 13h14M6 18h14');
export const PONOVO = crta('M19.500 13a6.500 6.500 0 1 1-2-4.700M18 4.500v4.200h-4.200');
export const NAZAD = crta('M16 6l-7 7 7 7');

/** `1240` → „1 240“. */
export const broj = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0');

/** Pauza koja se prekida zajedno s ekranom. */
export class Vrijeme {
  private readonly tajmeri = new Set<ReturnType<typeof setTimeout>>();
  za(ms: number): Promise<void> {
    return new Promise((ok) => {
      const t = setTimeout(() => { this.tajmeri.delete(t); ok(); }, ms);
      this.tajmeri.add(t);
    });
  }
  ugasi() {
    for (const t of this.tajmeri) clearTimeout(t);
    this.tajmeri.clear();
  }
}
