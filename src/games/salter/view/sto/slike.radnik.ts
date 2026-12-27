import { Slikar, type GrbPikseli, type Posao } from './list';

/** Šta radnik prima. `vrati` je potrošena slika: ovdje se baci, da glavna nit nikad ne čisti megabajte. */
export type Zahtjev = { sta: 'pocni'; k: number } | { sta: 'grb'; grb: GrbPikseli | null } | { sta: 'vrati'; px: Uint8Array } | Posao;

export interface Odgovor {
  id: number;
  px: Uint8Array;
}

const ja = self as unknown as { onmessage: ((e: MessageEvent<Zahtjev>) => void) | null; postMessage(o: Odgovor, prenesi: Transferable[]): void };
let slikar = new Slikar(1);

ja.onmessage = ({ data: z }) => {
  if (z.sta === 'pocni') slikar = new Slikar(z.k);
  else if (z.sta === 'grb') slikar.postaviGrb(z.grb);
  else if (z.sta !== 'vrati') {
    const px = slikar.nacrtaj(z);
    ja.postMessage({ id: z.id, px }, [px.buffer]);
  }
};
