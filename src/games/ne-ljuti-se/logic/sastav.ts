/** Ko sjedi za stolom. Vlasnik telefona je uvijek dole lijevo (crvena strana). */
import { STRANE, type Strana } from './table';
import { jeIgrac, type Mjesto } from './uzivo';

export type Sjedi = 'ja' | 'prijatelj' | 'racunar' | 'niko';
/** Po strani. */
export type Sastav = readonly [Sjedi, Sjedi, Sjedi, Sjedi];
export const JA: Strana = 3;
export const POCETNI: Sastav = ['racunar', 'racunar', 'racunar', 'ja'];

export const LIKOVI: readonly { ime: string; opis: string; prvi: string }[] = [
  { ime: 'Amra', opis: 'oprezna', prvi: 'Amra je prva!' },
  { ime: 'Dedo', opis: 'žuri kući', prvi: 'Dedo je prvi!' },
  { ime: 'Komšija', opis: 'sve vraća', prvi: 'Komšija je prvi!' },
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

/** Ko igra, onako kako to treba ekranu: isto za partiju na telefonu i uživo. */
export interface Ljudi {
  ime(p: Strana): string;
  /** Naslov na kraju. */
  prvi(p: Strana): string;
  /** Igra li ta strana na ovom telefonu. */
  naTelefonu(p: Strana): boolean;
  /** Na ovom telefonu je samo jedan igrač, pa mu se obraća s „ti“. */
  sam: boolean;
  okrenut(p: Strana): boolean;
}
export const zaStolom = (s: Sastav): Ljudi => ({ ime: (p) => ime(s, p), prvi: (p) => prviTekst(s, p), naTelefonu: (p) => jeCovjek(s, p), sam: jeSam(s), okrenut: (p) => okrenut(s, p) });
/** Uživo svako ima svoj telefon; ostali se zovu svojim imenom, a slobodna mjesta mogu igrati likovi. */
export const naDaljinu = (mjesta: readonly (Mjesto | undefined)[], ja: Strana): Ljudi => {
  const ime = (p: Strana) => {
    const m = mjesta[p];
    return p === ja ? 'Ti' : jeIgrac(m) ? m.ime : LIKOVI[p]?.ime ?? BOJE[p];
  };
  return { ime, prvi: (p) => (p === ja ? 'Pobjeda!' : jeIgrac(mjesta[p]) ? `Pobjeđuje ${ime(p)}!` : LIKOVI[p]?.prvi ?? `${BOJE[p]} je prva!`), naTelefonu: (p) => p === ja, sam: true, okrenut: () => false };
};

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
