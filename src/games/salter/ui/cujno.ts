/** Zvuk za ono što se desi samo u okviru (jezgro o tome ne šalje signal). Sluša ga `zvuk.ts`. */
export type Cujno = 'pecat' | 'papir' | 'fascikla' | 'kljuc' | 'vrata' | 'kolut' | 'tipka' | 'makaze' | 'stvar' | 'list' | 'potpis' | 'novine';

let slusalac: ((c: Cujno) => void) | null = null;

export const cujno = (c: Cujno): void => slusalac?.(c);
export const slusajOkvir = (f: ((c: Cujno) => void) | null): void => {
  slusalac = f;
};
