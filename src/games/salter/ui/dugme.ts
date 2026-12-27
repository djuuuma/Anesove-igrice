import { html, nadji, pokreni, type Satovi } from './dom';

/**
 * Cijena na taksenoj marki: nazubljen papir, štampan okvir, gore šta se kupuje, a dolje iznos.
 * Dugme se ne isključuje kad nema novca, nego odbije (zvuk i trzaj daje signal `odbijeno`).
 */
export function marka(klase = ''): { el: HTMLButtonElement; gore: HTMLElement; dolje: HTMLElement } {
  const el = html<HTMLButtonElement>(
    `<button type="button" class="sa-marka ${klase}"><span class="sa-marka-papir"><small></small><b></b></span></button>`,
  );
  return { el, gore: nadji(el, 'small'), dolje: nadji(el, 'b') };
}

const CEKA_MS = 360;

/**
 * Kratak dodir kupi jednom; držanje kupuje dalje, sve brže. Kupuje se tek na otpuštanje, da listanje
 * prstom preko dugmeta ništa ne kupi.
 */
export function drzi(b: HTMLElement, radi: () => boolean, satovi: Satovi): void {
  let sat = 0;
  let ponovljeno = false;
  const stani = () => {
    if (sat) satovi.stani(sat);
    sat = 0;
  };
  const dalje = (razmak: number) => {
    ponovljeno = true;
    sat = radi() ? satovi.za(razmak, () => dalje(Math.max(55, razmak * 0.9))) : 0;
  };
  b.addEventListener('pointerdown', () => {
    stani();
    ponovljeno = false;
    sat = satovi.za(CEKA_MS, () => dalje(150));
  });
  for (const ime of ['pointerup', 'pointercancel', 'pointerleave'] as const) b.addEventListener(ime, stani);
  b.addEventListener('click', () => {
    if (!ponovljeno) radi();
    ponovljeno = false;
  });
}

/** Trzaj kad nešto ne može. */
export const trzni = (e: Element): void =>
  void pokreni(e, [{ transform: 'none' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-2px)' }, { transform: 'none' }], { duration: 220 });
