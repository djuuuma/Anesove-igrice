import { GRANE, type GranaId, type Karijera } from '../ugovor';
import { BEZ_STELA, CIJENA_KORAKA, STELE, type Ucinci } from '../data/stele';

const zapamceno = new WeakMap<Karijera['koraci'], Readonly<Ucinci>>();

/** Šta trenutno donose sve kupljene štele. Pamti se, jer se čita u svakom koraku. */
export function ucinci(koraci: Karijera['koraci']): Readonly<Ucinci> {
  let u = zapamceno.get(koraci);
  if (!u) {
    const novi = { ...BEZ_STELA };
    for (const g of GRANE) for (const primijeni of STELE[g].slice(0, koraci[g])) primijeni(novi);
    zapamceno.set(koraci, (u = novi));
  }
  return u;
}

/** Cijena sljedećeg koraka u grani; null kad je grana puna. */
export const cijenaKoraka = (koraci: Karijera['koraci'], g: GranaId): number | null => CIJENA_KORAKA[koraci[g]] ?? null;

export const potroseno = (koraci: Karijera['koraci']): number =>
  GRANE.reduce((z, g) => z + CIJENA_KORAKA.slice(0, koraci[g]).reduce<number>((a, b) => a + b, 0), 0);

export const slobodnihStela = (k: Karijera): number => k.stele - potroseno(k.koraci);
