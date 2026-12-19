/**
 * Emajl značka kao SVG tekst (plan §4, izgled iz mockups/dostignuca-profil.html).
 * Stepen se vidi po obliku, ne samo po boji:
 *  - zaključano: neobojen lim, isprekidan rub, utisnuta ikonica;
 *  - bronza: goli štit, mat rub, jedna utisnuta zvjezdica;
 *  - srebro: štit + krilca + plava traka s dvije zvjezdice, sjajan rub (odsjaj svakih 7 s);
 *  - zlato: štit + lovorov vijenac + zvijezda na vrhu + crvena traka s tri zvjezdice, zrake i
 *    iskre (odsjaj svake 3 s);
 *  - podvig: okrugla mesingana značka s perlicama; tajna: okrugla s prelivajućim rubom.
 * `pokret: false` (npr. prefers-reduced-motion, ili mreža profila gdje se miče samo zlato) crta
 * isto, ali bez animacija. Čista funkcija: ikonice i boje su naše stalne vrijednosti.
 */
import { iconShapes, type IconName } from '../lib/icons';

export type ZnackaStanje =
  | { vrsta: 'stepen'; stepen: number }
  | { vrsta: 'podvig'; otkljucan: boolean }
  | { vrsta: 'tajna'; otkljucan: boolean };

export interface ZnackaOpcije {
  /** Emajl: svjetlija i tamnija boja (iz `accent` igre). */
  boje: readonly [string, string];
  ikonica: IconName;
  stanje: ZnackaStanje;
  /** Animacije (odsjaj, zrake, iskre); podrazumijevano da. */
  pokret?: boolean;
}

interface Metal {
  s: readonly string[];
  ico: string;
  edge: string;
}

/** Metal: više traka svjetla da izgleda kao pravi lim. */
const METAL: Record<'1' | '2' | '3' | 'm', Metal> = {
  1: { s: ['#4a240e', '#9a5a2a', '#d99a62', '#8a4f22', '#5a2e12'], ico: '#f6dcc0', edge: '#3a1c0a' },
  2: { s: ['#4d5762', '#c9d2da', '#ffffff', '#9aa6b2', '#5d6874'], ico: '#ffffff', edge: '#3a424c' },
  3: { s: ['#6b4300', '#e0a91e', '#fff6c8', '#f5c542', '#8a5a00'], ico: '#ffe58a', edge: '#4a2e00' },
  m: { s: ['#5a3a10', '#c08a3a', '#f3d9a0', '#b07a2a', '#6a4512'], ico: '#fff1d6', edge: '#3a2508' }, // mesing
};
const SHIELD = 'M32 3 56 11v19c0 15-11 25-24 31C19 55 8 45 8 30V11Z';
const VB = 'viewBox="-12 -14 88 88"';

let seq = 0;

const sc = (k: number) => `transform="translate(32 32) scale(${k}) translate(-32 -32)"`;
const f1 = (n: number) => n.toFixed(1);
const f2 = (n: number) => n.toFixed(2);

function grad(id: string, stops: readonly string[], x2 = 1, y2 = 1): string {
  return `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops
    .map((c, k) => `<stop offset="${k / (stops.length - 1)}" stop-color="${c}"/>`)
    .join('')}</linearGradient>`;
}

/** Lovorov vijenac: listovi duž luka lijevo, pa ogledalo desno. */
function laurel(fill: string, edge: string): string {
  const leaf = 'M0 0Q3.4-2.8 8 0Q3.4 2.8 0 0Z';
  let s = '';
  for (let k = 0; k < 7; k++) {
    const a = ((104 + k * 19) * Math.PI) / 180;
    const x = 32 + 31 * Math.cos(a);
    const y = 35 + 31 * Math.sin(a);
    const tan = (a * 180) / Math.PI + 90;
    s += `<path d="${leaf}" transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(tan - 32)})"/>`;
    s += `<path d="${leaf}" transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(tan + 30)})"/>`;
  }
  const stem = `<path d="M24.5 65.5A31 31 0 0 1 9 12" fill="none" stroke="${fill}" stroke-width="1.6"/>`;
  const one = `<g fill="${fill}" stroke="${edge}" stroke-width=".5">${stem}${s}</g>`;
  return one + `<g transform="translate(64 0) scale(-1 1)">${one}</g>`;
}

function wings(fill: string, edge: string): string {
  const w =
    `<g fill="${fill}" stroke="${edge}" stroke-width=".7">` +
    '<path d="M10 15C1 12-6 15-9 20c6 .5 12 1 19 3Z"/><path d="M10 23C1 21-5 25-7.5 30c6 0 11 0 17.5 1Z"/>' +
    '<path d="M10.5 31C3 31-2 35-4 39.5c5-.5 10-1.5 15.5-3Z"/></g>';
  return w + `<g transform="translate(64 0) scale(-1 1)">${w}</g>`;
}

function star(cx: number, cy: number, r: number): string {
  let p = '';
  for (let k = 0; k < 10; k++) {
    const a = (Math.PI / 5) * k - Math.PI / 2;
    const rr = k % 2 ? r * 0.45 : r;
    p += `${k ? 'L' : 'M'}${f2(cx + rr * Math.cos(a))} ${f2(cy + rr * Math.sin(a))}`;
  }
  return p + 'Z';
}

function sparkle(x: number, y: number, delay: number): string {
  return (
    `<path d="M0-5 1.1-1.1 5 0 1.1 1.1 0 5-1.1 1.1-5 0-1.1-1.1Z" fill="#fff8d0" transform="translate(${x} ${y})" opacity="0">` +
    `<animate attributeName="opacity" values="0;1;0;0" keyTimes="0;.15;.35;1" dur="2.6s" begin="${delay}s" repeatCount="indefinite"/></path>`
  );
}

function icon(name: IconName, color: string, y: number): string {
  return (
    `<g transform="translate(20 ${y})" style="color:${color}">` +
    `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" ` +
    `stroke-linecap="round" stroke-linejoin="round">${iconShapes(name)}</svg></g>`
  );
}

/** Značka kao SVG tekst (klasa `znacka`; veličinu daje CSS). */
export function znackaSvg({ boje, ikonica, stanje, pokret = true }: ZnackaOpcije): string {
  const id = `zn${++seq}`;
  const tiered = stanje.vrsta === 'stepen';
  const stepen = tiered ? Math.max(0, Math.min(3, Math.round(stanje.stepen))) : 0;
  const on = tiered ? stepen > 0 : stanje.otkljucan;
  const tajna = stanje.vrsta === 'tajna';
  const shape = (fill: string, extra = '') =>
    tiered ? `<path d="${SHIELD}" fill="${fill}" ${extra}/>` : `<circle cx="32" cy="32" r="28" fill="${fill}" ${extra}/>`;
  const iconY = tiered ? 17 : 20;

  if (!on) {
    return (
      `<svg class="znacka" ${VB} aria-hidden="true">` +
      shape('#2c2634', 'stroke="#5d5468" stroke-width="1.6" stroke-dasharray="3 3"') +
      shape('none', `${sc(0.84)} stroke="#3d3547" stroke-width="1.2"`) +
      icon(ikonica, '#6d6478', tiered ? 19 : 20) +
      '</svg>'
    );
  }

  const m = tiered ? METAL[String(stepen) as '1' | '2' | '3'] : tajna ? null : METAL.m;
  const gold = tiered && stepen === 3;
  const silver = tiered && stepen === 2;
  const rainbow =
    `<linearGradient id="${id}m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7ad9"/>` +
    '<stop offset=".25" stop-color="#7ae0ff"/><stop offset=".5" stop-color="#b5ff8a"/>' +
    '<stop offset=".75" stop-color="#ffd36b"/><stop offset="1" stop-color="#c58aff"/>' +
    (pokret ? '<animateTransform attributeName="gradientTransform" type="rotate" from="0 .5 .5" to="360 .5 .5" dur="6s" repeatCount="indefinite"/>' : '') +
    '</linearGradient>';
  const defs = [
    m ? grad(`${id}m`, m.s) : rainbow,
    m ? grad(`${id}r`, [...m.s].reverse()) : grad(`${id}r`, ['#2a1f45', '#6a52a8', '#2a1f45']),
    `<radialGradient id="${id}e" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="${boje[0]}"/><stop offset="1" stop-color="${boje[1]}"/></radialGradient>`,
    `<clipPath id="${id}c">${shape('#000', sc(0.84))}</clipPath>`,
    `<clipPath id="${id}o">${shape('#000')}</clipPath>`,
    `<linearGradient id="${id}g" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`,
    `<radialGradient id="${id}h"><stop offset="0" stop-color="#ffd84a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd84a" stop-opacity="0"/></radialGradient>`,
  ].join('');
  const edge = m ? m.edge : '#1a1230';
  let back = '';
  let front = '';

  if (gold) {
    let rays = '';
    for (let k = 0; k < 16; k++) {
      const a1 = ((k * 22.5 - 3) * Math.PI) / 180;
      const a2 = ((k * 22.5 + 3) * Math.PI) / 180;
      rays += `<path d="M32 34L${f1(32 + 44 * Math.cos(a1))} ${f1(34 + 44 * Math.sin(a1))}L${f1(32 + 44 * Math.cos(a2))} ${f1(34 + 44 * Math.sin(a2))}Z"/>`;
    }
    back +=
      `<circle cx="32" cy="34" r="42" fill="url(#${id}h)"/>` +
      `<g fill="#ffe27a" opacity=".22">${rays}` +
      (pokret ? '<animateTransform attributeName="transform" type="rotate" from="0 32 34" to="360 32 34" dur="30s" repeatCount="indefinite"/>' : '') +
      '</g>' +
      laurel(`url(#${id}m)`, edge);
    front += `<path d="${star(32, 0, 7.5)}" fill="url(#${id}m)" stroke="${edge}" stroke-width=".8"/>`;
  }
  if (silver) back += wings(`url(#${id}m)`, edge);

  // traka sa zvjezdicama: srebro plava, zlato crvena; bronza samo jedna utisnuta zvjezdica
  if (gold || silver) {
    const rib = gold ? ['#d8283a', '#7a0d18'] : ['#2f6fd6', '#16336e'];
    const stars = Array.from({ length: stepen }, (_, k) => `<path d="${star(32 + (k - (stepen - 1) / 2) * 8, 50, 3.2)}"/>`).join('');
    front +=
      `<defs>${grad(`${id}t`, rib, 0, 1)}</defs>` +
      `<path d="M4 45H60L56 50 60 55H4L8 50Z" fill="url(#${id}t)" stroke="url(#${id}m)" stroke-width="1.4"/>` +
      `<g fill="url(#${id}m)">${stars}</g>`;
  } else if (tiered) {
    front += `<path d="${star(32, 48.5, 3.2)}" fill="url(#${id}m)" stroke="${edge}" stroke-width=".4"/>`;
  }
  // podvig i tajna: perlice po rubu (kao kovanica)
  if (!tiered) {
    let beads = '';
    for (let k = 0; k < 28; k++) {
      beads += `<circle cx="${f2(32 + 25.6 * Math.cos((k * Math.PI) / 14))}" cy="${f2(32 + 25.6 * Math.sin((k * Math.PI) / 14))}" r=".9"/>`;
    }
    front += `<g fill="${tajna ? '#d9c8ff' : '#fff3d0'}" opacity=".75">${beads}</g>`;
  }
  // odsjaj preko značke: zlato često, srebro i tajna rijetko, bronza i podvig nikad
  const glint =
    pokret && (gold || silver || tajna)
      ? `<g clip-path="url(#${id}o)"><g><rect x="-30" y="-10" width="16" height="90" fill="url(#${id}g)" transform="skewX(-20)"/>` +
        `<animateTransform attributeName="transform" type="translate" values="0 0;120 0;120 0" keyTimes="0;${gold ? '.4' : '.18'};1" dur="${gold ? '3.2' : '7'}s" begin="${(seq % 5) * 0.4}s" repeatCount="indefinite"/></g></g>`
      : '';
  const sparks = gold && pokret ? sparkle(-4, 10, 0) + sparkle(67, 22, 0.9) + sparkle(60, 60, 1.7) + sparkle(2, 56, 2.2) : '';
  const icoCol = m ? m.ico : '#f0e6ff';

  return (
    `<svg class="znacka" ${VB} aria-hidden="true"><defs>${defs}</defs>${back}` +
    shape('#0007', 'transform="translate(0 3)"') +
    shape(`url(#${id}m)`) +
    shape(`url(#${id}r)`, sc(0.92)) +
    shape(`url(#${id}e)`, sc(0.84)) +
    shape('none', `${sc(0.84)} stroke="#0006" stroke-width="1.6"`) +
    `<ellipse cx="22" cy="14" rx="20" ry="10" fill="#fff" opacity="${stepen === 1 ? 0.08 : 0.2}" clip-path="url(#${id}c)" transform="rotate(-18 22 14)"/>` +
    `<g style="filter:drop-shadow(0 1.2px 0 ${edge})">${icon(ikonica, icoCol, iconY)}</g>` +
    front +
    glint +
    sparks +
    '</svg>'
  );
}
