/** Dugmad sposobnosti na mapi: najviše šest odjednom, da ne pokriju igru. */
export const NAJVISE_DUGMADI = 6;

export interface Stranica {
  /** Vide se dugmad od `od` do `do` (bez `do`). */
  od: number;
  do: number;
  /** Koliko ih je skriveno; ako ih ima, posljednje mjesto uzima „+“. */
  jos: number;
}

/** Koja se dugmad vide poslije `dodira` na „+“. Poslije posljednje grupe opet dolazi prva. */
export function stranicaDugmadi(broj: number, dodira: number): Stranica {
  if (broj <= NAJVISE_DUGMADI) return { od: 0, do: broj, jos: 0 };
  const po = NAJVISE_DUGMADI - 1, od = (dodira % Math.ceil(broj / po)) * po, kraj = Math.min(broj, od + po);
  return { od, do: kraj, jos: broj - (kraj - od) };
}
