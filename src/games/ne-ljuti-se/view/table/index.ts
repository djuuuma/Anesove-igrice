import { STRANE, type Mjesto, type Strana, type Tabla } from '../../logic/table';
import { figura } from '../figura';
import { bjelasnica } from './bjelasnica';
import { cilim } from './cilim';
import { X } from './crtez';
import { jezero } from './jezero';
import { klasicna } from './klasicna';

const CRTEZI: Readonly<Record<string, (t: Tabla) => string>> = { klasicna, jezero, bjelasnica, cilim };
export const crtez = (t: Tabla): string => CRTEZI[t.id]!(t);

/** Sredina table za dugme na početku. */
export const malaTabla = (t: Tabla) => `<svg viewBox="0 200 900 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${crtez(t)}</svg>`;

/** Cijela tabla kao jedna slika, s figurama onih koji sjede za stolom. */
export function slikaTable(t: Tabla, igraju: readonly Strana[]): string {
  const k = 1.24, stoji = (m: Mjesto, s: Strana) => `<g class="nlj-p${s}" data-l="mirno">${figura(s, `x="${X(m[0]) - 50 * k}" y="${X(m[1]) - 108 * k}" width="${100 * k}" height="${130 * k}"`)}</g>`;
  const l = STRANE.filter((s) => igraju.includes(s)).flatMap((s) => t.dom[s]!.map((m): [Mjesto, Strana] => [m, s])).sort((a, b) => a[0][1] - b[0][1]);
  return `<svg viewBox="-20 -40 940 1390" aria-hidden="true">${crtez(t)}${l.map(([m, s]) => stoji(m, s)).join('')}</svg>`;
}
