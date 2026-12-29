/**
 * Igra u krug: dva igrača, 14 klikera, prvi do sedam. Pravila bez ekrana i mreže; stanje se mijenja na mjestu, a
 * `uZapis` / `izZapisa` ga čuvaju između poteza.
 */
import { brzina, type Udarac } from './udarac';
import type { Teren, Tijelo } from './fizika';

/** Teren: širina kao telefon, visina koja stane i na 360 × 640. */
export const SIRINA = 390;
export const VISINA = 552;
export const KRUG = { x: 195, y: 162, r: 152 } as const;
/** Crta s koje se gađa. */
export const CRTA_Y = 474;
export const CRTA_OD = 62;
export const CRTA_DO = 328;
export const CILJ = 7;
export const R_CILJA = 16;
export const R_IGRACA = 18.5;

export type Strana = 0 | 1;

export interface Kliker extends Tijelo {
  /** Koja je vrsta (view/vrste.ts), samo za izgled. */
  vrsta: number;
  /** Ko ga je izbio. */
  ko: Strana | null;
}

export interface Partija {
  klikeri: Kliker[];
  /** Klikeri kojima se gađa. Na terenu je samo onaj koji je na redu. */
  igraci: [Kliker, Kliker];
  naRedu: Strana;
  rezultat: [number, number];
  /** Izbijeni u trenutnom nizu istog igrača, i najduži niz svakog. */
  niz: number;
  najduzi: [number, number];
  udaraca: number;
  pobjednik: Strana | null;
}

export const TEREN: Teren = {};

export const kliker = (x: number, y: number, r: number, vrsta: number): Kliker => ({ x, y, vx: 0, vy: 0, r, van: false, vrsta, ko: null });

/** 1 u sredini, 5 oko njega, 8 na vanjskom prstenu. Brojevi su zapisani, da ih ne računa svaki telefon za sebe. */
const RASPORED: readonly (readonly [number, number])[] = [
  [0, 0],
  [0, -38], [36, -12], [22, 31], [-22, 31], [-36, -12],
  [29, -71], [71, -29], [71, 29], [29, 71], [-29, 71], [-71, 29], [-71, -29], [-29, -71],
];

/** `vrste` su izgledi 14 klikera u krugu, `moj` i `njegov` izgledi igračevih. */
export function novaPartija(vrste: readonly number[], moj: number, njegov: number, prvi: Strana = 0): Partija {
  const p: Partija = {
    klikeri: RASPORED.map(([x, y], i) => kliker(KRUG.x + x, KRUG.y + y, R_CILJA, vrste[i % vrste.length] ?? 0)),
    igraci: [kliker(KRUG.x, CRTA_Y, R_IGRACA, moj), kliker(KRUG.x, CRTA_Y, R_IGRACA, njegov)],
    naRedu: prvi,
    rezultat: [0, 0],
    niz: 0,
    najduzi: [0, 0],
    udaraca: 0,
    pobjednik: null,
  };
  p.igraci[prvi === 0 ? 1 : 0].van = true;
  return p;
}

const uKrugu = (m: Tijelo) => {
  const dx = m.x - KRUG.x, dy = m.y - KRUG.y;
  return dx * dx + dy * dy < KRUG.r * KRUG.r;
};

export const tijela = (p: Partija): Kliker[] => [...p.klikeri, ...p.igraci];

/** Mjesto na crti s kojeg se gađa. */
export const naCrti = (x: number) => Math.min(CRTA_DO, Math.max(CRTA_OD, x));

/** `x` je mjesto na crti (bez njega: tamo gdje kliker već stoji). */
export function udari(p: Partija, u: Udarac, x?: number): void {
  const m = p.igraci[p.naRedu], v = brzina(u.jacina);
  if (x !== undefined) m.x = naCrti(x);
  m.vx = u.dx * v;
  m.vy = u.dy * v;
}

export interface Ishod {
  /** Klikeri izbijeni ovim udarcem. */
  izbijeni: Kliker[];
  /** Isti igrač gađa ponovo. */
  ponovo: boolean;
}

/** Pozvati kad se sve smiri: ko je šta izbio i ko je na redu. Gađa se uvijek s crte. */
export function zavrsiUdarac(p: Partija): Ishod {
  const ko = p.naRedu, drugi: Strana = ko === 0 ? 1 : 0, izbijeni = p.klikeri.filter((m) => !m.van && !uKrugu(m));
  for (const m of izbijeni) { m.van = true; m.ko = ko; }
  p.rezultat[ko] += izbijeni.length;
  p.niz += izbijeni.length;
  if (p.niz > p.najduzi[ko]) p.najduzi[ko] = p.niz;
  p.udaraca++;
  const m = p.igraci[ko];
  m.x = KRUG.x; m.y = CRTA_Y; m.vx = 0; m.vy = 0;
  if (p.rezultat[ko] >= CILJ) {
    p.pobjednik = ko;
    return { izbijeni, ponovo: false };
  }
  const ponovo = izbijeni.length > 0;
  if (!ponovo) {
    p.niz = 0;
    p.naRedu = drugi;
    m.van = true;
    p.igraci[drugi].van = false;
  }
  return { izbijeni, ponovo };
}

// ---------- zapis između poteza ----------
const VERZIJA = 1;
type ZapisKlikera = [x: number, y: number, vrsta: number, van: 0 | 1, ko: Strana | null];
export interface ZapisPartije {
  v: number;
  k: ZapisKlikera[];
  i: [ZapisKlikera, ZapisKlikera];
  red: Strana;
  rez: [number, number];
  niz: number;
  naj: [number, number];
  ud: number;
}

const uz = (m: Kliker): ZapisKlikera => [m.x, m.y, m.vrsta, m.van ? 1 : 0, m.ko];

export const uZapis = (p: Partija): ZapisPartije => ({
  v: VERZIJA, k: p.klikeri.map(uz), i: [uz(p.igraci[0]), uz(p.igraci[1])], red: p.naRedu, rez: [...p.rezultat], niz: p.niz, naj: [...p.najduzi], ud: p.udaraca,
});

const cijeli = (n: unknown, od: number, doo: number): n is number => Number.isInteger(n) && (n as number) >= od && (n as number) <= doo;

function iz(z: unknown, r: number): Kliker | null {
  if (!Array.isArray(z)) return null;
  const [x, y, vrsta, van, ko] = z as unknown[];
  if (!Number.isFinite(x) || !Number.isFinite(y) || !cijeli(vrsta, 0, 99) || !cijeli(van, 0, 1) || !(ko === null || ko === 0 || ko === 1)) return null;
  return { x: x as number, y: y as number, vx: 0, vy: 0, r, van: van === 1, vrsta, ko };
}

/** Pokvaren zapis = null (partija se ne nastavlja). */
export function izZapisa(z: unknown): Partija | null {
  const o = z as Partial<ZapisPartije> | null;
  if (!o || typeof o !== 'object' || o.v !== VERZIJA || !Array.isArray(o.k) || o.k.length !== RASPORED.length || !Array.isArray(o.i)) return null;
  const klikeri = o.k.map((m) => iz(m, R_CILJA)), a = iz(o.i[0], R_IGRACA), b = iz(o.i[1], R_IGRACA);
  if (klikeri.some((m) => !m) || !a || !b || (o.red !== 0 && o.red !== 1)) return null;
  const k = klikeri as Kliker[];
  // rezultat se računa iz klikera, pa se ne može razići s onim što je na terenu
  const rez: [number, number] = [k.filter((m) => m.van && m.ko === 0).length, k.filter((m) => m.van && m.ko === 1).length];
  if (rez[0] >= CILJ || rez[1] >= CILJ || k.some((m) => m.van !== (m.ko !== null) || (!m.van && !uKrugu(m)))) return null;
  if ((o.red === 0 ? a : b).van) return null;
  const niz = cijeli(o.niz, 0, CILJ) ? o.niz : 0, naj = Array.isArray(o.naj) ? o.naj : [];
  return {
    klikeri: k, igraci: [a, b], naRedu: o.red, rezultat: rez, niz,
    najduzi: [cijeli(naj[0], 0, 14) ? naj[0] : 0, cijeli(naj[1], 0, 14) ? naj[1] : 0],
    udaraca: cijeli(o.ud, 0, 100000) ? o.ud : 1, pobjednik: null,
  };
}
