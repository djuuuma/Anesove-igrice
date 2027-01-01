/** Ko sjedi za stolom. Vlasnik telefona je uvijek dole lijevo (crvena strana). */
import { STRANE, type Strana } from './table';

export type Sjedi = 'ja' | 'prijatelj' | 'racunar' | 'niko';
/** Po strani. */
export type Sastav = readonly [Sjedi, Sjedi, Sjedi, Sjedi];
export const JA: Strana = 3;
export const POCETNI: Sastav = ['racunar', 'racunar', 'racunar', 'ja'];

const LIKOVI: readonly { ime: string; opis: string; prvi: string }[] = [
  { ime: 'Amra', opis: 'na sigurno', prvi: 'Amra je prva!' },
  { ime: 'Dedo', opis: 'žuri kući', prvi: 'Dedo je prvi!' },
  { ime: 'Komšija', opis: 'svakog vraća', prvi: 'Komšija je prvi!' },
];
const BOJE = ['Plava', 'Žuta', 'Zelena', 'Crvena'] as const;

export const igraju = (s: Sastav): Strana[] => STRANE.filter((p) => s[p] !== 'niko');
export const jeCovjek = (s: Sastav, p: Strana) => s[p] === 'ja' || s[p] === 'prijatelj';
/** Igra sam protiv računara; inače se igrači zovu po bojama. */
export const jeSam = (s: Sastav) => !s.includes('prijatelj');
/** Ko sjedi gore gleda telefon s druge strane, pa se kocka okrene prema njemu. */
export const okrenut = (s: Sastav, p: Strana) => s[p] === 'prijatelj' && p < 2;

export function ime(s: Sastav, p: Strana): string {
  if (s[p] === 'racunar') return LIKOVI[p]!.ime;
  return s[p] === 'ja' && jeSam(s) ? 'Ti' : BOJE[p];
}
export function prviTekst(s: Sastav, p: Strana): string {
  if (s[p] === 'racunar') return LIKOVI[p]!.prvi;
  return s[p] === 'ja' && jeSam(s) ? 'Pobjeda!' : `${BOJE[p]} je prva!`;
}
/** Druga rečenica na pločici mjesta. */
export function opis(s: Sastav, p: Strana): string {
  if (s[p] === 'racunar') return LIKOVI[p]!.opis;
  return s[p] === 'prijatelj' ? 'prijatelj' : s[p] === 'niko' ? 'prazno' : jeSam(s) ? 'crvena' : 'ti';
}

/** Dodir na mjesto: računar → prijatelj → prazno. Bar još jedan neko uvijek ostane za stolom. */
export function promijeni(s: Sastav, p: Strana): Sastav {
  if (s[p] === 'ja') return s;
  const nova = [...s] as [Sjedi, Sjedi, Sjedi, Sjedi];
  nova[p] = s[p] === 'racunar' ? 'prijatelj' : s[p] === 'prijatelj' && igraju(s).length > 2 ? 'niko' : 'racunar';
  return nova;
}

export function procitajSastav(z: unknown): Sastav | null {
  if (!Array.isArray(z) || z.length !== 4 || z[JA] !== 'ja') return null;
  const ok = z.slice(0, JA).every((x) => x === 'prijatelj' || x === 'racunar' || x === 'niko');
  return ok && igraju(z as unknown as Sastav).length > 1 ? (z as unknown as Sastav) : null;
}
