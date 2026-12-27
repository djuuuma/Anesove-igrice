import { countWord, type WordForms } from '../../../lib/rijeci';

/** Brojevi u igri: 1.234 · 1,2 mil. · 3,4 mlrd. · 5 bil. (docs/plan-salter.md §4). */

const JEDINICE = [
  [1e12, 'bil.'],
  [1e9, 'mlrd.'],
  [1e6, 'mil.'],
] as const;

const tacke = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, '.');

/** Jedna decimala samo dok je broj mali (odsječena, da nikad ne piše više nego što ima). */
function kratko(n: number): string {
  const t = Math.floor(n * 10 + 1e-6);
  return n < 100 && t % 10 ? `${Math.floor(t / 10)},${t % 10}` : tacke(Math.floor(n + 1e-9));
}

/** Iznos u KM bez oznake valute. Decimale ima samo ispod 10 i u milionima i više. */
export function novac(v: number): string {
  if (!(v > 0)) return '0';
  for (const [j, ime] of JEDINICE) if (v >= j) return `${kratko(v / j)} ${ime}`;
  return v < 10 ? kratko(v) : tacke(Math.floor(v + 1e-9));
}

/** Cijena se zaokružuje nagore, da igrač s tačno toliko novca zaista može kupiti. */
export function cijena(v: number): string {
  if (v < 1e6) return tacke(Math.ceil(v - 1e-9));
  const j = JEDINICE.find(([x]) => v >= x)![0];
  const korak = v < 100 * j ? j / 10 : j;
  return novac(Math.ceil(v / korak - 1e-9) * korak);
}

/** m:ss, a preko sata h:mm:ss. */
export function vrijeme(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const dva = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  return h ? `${h}:${dva(Math.floor(s / 60) % 60)}:${dva(s % 60)}` : `${Math.floor(s / 60)}:${dva(s % 60)}`;
}

/** Broj s riječju u ispravnom obliku: „2 štele“. */
export const uz = (n: number, oblici: WordForms): string => `${tacke(Math.floor(n))} ${countWord(Math.floor(n), oblici)}`;

export const MINUTA: WordForms = ['minutu', 'minute', 'minuta'];
export const ZAPOSLENI: WordForms = ['zaposleni', 'zaposlena', 'zaposlenih'];
export const STELE_RIJEC: WordForms = ['štela', 'štele', 'štela'];
