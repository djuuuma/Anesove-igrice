/**
 * Tabla 9 × 9 kao niz od 81 broja (0 = prazno), red po red. Skup brojeva je maska od 9 bita:
 * bit 0 = broj 1 … bit 8 = broj 9.
 */
export const POLJA: readonly number[] = Array.from({ length: 81 }, (_, i) => i);
export const SVI_BROJEVI = 511;

export const red = (i: number) => Math.floor(i / 9);
export const kolona = (i: number) => i % 9;
export const kutija = (i: number) => Math.floor(red(i) / 3) * 3 + Math.floor(kolona(i) / 3);

/** 27 jedinica: 0–8 redovi, 9–17 kolone, 18–26 kutije. */
export const JEDINICE: readonly (readonly number[])[] = [red, kolona, kutija].flatMap((f) =>
  Array.from({ length: 9 }, (_, k) => POLJA.filter((i) => f(i) === k)),
);

export const jediniceOd = (i: number): readonly number[] => [red(i), 9 + kolona(i), 18 + kutija(i)];

/** VIDI[i][j]: polja i i j dijele red, kolonu ili kutiju (polje ne vidi samo sebe). */
export const VIDI: readonly (readonly boolean[])[] = POLJA.map((i) =>
  POLJA.map((j) => i !== j && (red(i) === red(j) || kolona(i) === kolona(j) || kutija(i) === kutija(j))),
);
export const SUSJEDI: readonly (readonly number[])[] = POLJA.map((i) => POLJA.filter((j) => VIDI[i][j]));

export const bit = (broj: number) => 1 << (broj - 1);

export function brojBita(maska: number): number {
  let n = 0;
  for (let m = maska; m; m &= m - 1) n++;
  return n;
}

export const brojeviIz = (maska: number): number[] => [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => maska & bit(d));

/** Pročitaj tablu iz 81 cifre; loš zapis je greška u podacima nivoa. */
export function procitajTablu(tekst: string): number[] {
  if (!/^[0-9]{81}$/.test(tekst)) throw new Error('Tabla mora imati 81 cifru.');
  return Array.from(tekst, Number);
}
