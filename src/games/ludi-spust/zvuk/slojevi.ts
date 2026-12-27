import { clamp } from '../logic/math';
import type { RidePhase } from '../logic/ride';
import type { SledId } from '../logic/sleds';
import { uJacinu, type Sloj } from './mjesalica';
import type { Petlja } from './petlje';

/** Šta se u ovom trenutku vožnje čuje; sve iz stanja vožnje, bez pamćenja. */
export interface Trenutak {
  faza: RidePhase;
  /** Brzina (m/s). */
  v: number;
  /** Koliko je led strm: 0 obična staza, 1 najveća strmina. */
  strmina: number;
  /** U skoku, na rampi ili na ćilimu: sanke ne dodiruju led. */
  zrak: boolean;
  /** Koliko jako sanke režu led u skretanju, −1.3 … 1.3 (znak = strana mlaza). */
  rez: number;
  /** Nasip korita: −1 lijevi, 1 desni, 0 nijedan. */
  nasip: number;
  ubrzanje: boolean;
  raketa: boolean;
  magnet: boolean;
  cilim: boolean;
  /** Snaga zatezanja praćke 0–1. */
  pracka: number;
}

/** Najveća jačina svake petlje (dB prema zajedničkoj glasnoći uzoraka). */
const NAJ = {
  'led-sporo': -7, 'led-brzo': -5, tutanj: -4, rez: -3, nasip: -3, vjetar: -5, zvizduk: -7, turbo: -8, raketa: -2,
  magnet: -14, cilim: -7, zategnuto: -8, sanke: -9,
} as const;
const J = Object.fromEntries(Object.entries(NAJ).map(([k, db]) => [k, uJacinu(db)])) as Record<keyof typeof NAJ, number>;

export type SlojeviVoznje = Partial<Record<Petlja, Sloj>>;

/**
 * Miješanje vožnje. Sporo klizanje krcka, brzo šišti i pjeva; u zraku led na tren sasvim nestane i
 * ostane samo vjetar, pa se doskok osjeti. Visina petlji raste s brzinom.
 */
export function slojevi(o: Trenutak, sanke: SledId): SlojeviVoznje {
  const kreceSe = o.faza === 'voznja' || o.faza === 'cilj';
  const v = kreceSe ? Math.max(0, o.v) : 0;
  const u = clamp(v / 38, 0, 1.15);
  const led = kreceSe && !o.zrak ? 1 : 0;
  // na cilju sanke koče bočno
  const rez = o.faza === 'cilj' ? clamp(v / 24, 0, 1) : clamp(Math.abs(o.rez), 0, 1.2);
  const strana = o.faza === 'cilj' ? 0 : -Math.sign(o.rez) * Math.min(1, Math.abs(o.rez)) * 0.4;
  const vozi = o.faza === 'voznja';
  const dah = clamp((o.pracka - 0.5) / 0.4, 0, 1);
  return {
    'led-sporo': { a: J['led-sporo'] * led * clamp(v / 7, 0, 1) * clamp(1.15 - u, 0.12, 1), v: 0.8 + 0.6 * u },
    'led-brzo': { a: J['led-brzo'] * led * u ** 1.5, v: 0.72 + 0.5 * u, s: -strana * 0.3 },
    tutanj: { a: J.tutanj * led * Math.min(1, u) ** 1.2, v: 0.75 + 0.45 * u },
    rez: { a: J.rez * led * rez ** 1.4 * clamp(v / 18, 0, 1), v: 0.82 + 0.36 * u, s: strana },
    nasip: { a: J.nasip * led * Math.abs(o.nasip) * clamp(v / 16, 0, 1), v: 0.75 + 0.45 * u, s: o.nasip * 0.55 },
    vjetar: { a: J.vjetar * (u ** 2 * (o.zrak ? 1.35 : 0.85) + 0.35 * o.strmina * u), v: 0.7 + 0.55 * u + 0.12 * o.strmina },
    zvizduk: { a: J.zvizduk * (clamp((v - 27) / 14, 0, 1) ** 1.3 * 0.8 + (kreceSe ? 0.4 * o.strmina * u + (o.zrak ? 0.12 * u : 0) : 0)), v: 0.75 + 0.4 * u + 0.1 * o.strmina },
    turbo: { a: vozi && o.ubrzanje ? J.turbo : 0, v: 0.7 + 0.45 * u },
    raketa: { a: vozi && o.raketa ? J.raketa : 0, v: 0.8 + 0.3 * u },
    magnet: { a: vozi && o.magnet ? J.magnet : 0 },
    cilim: { a: vozi && o.cilim ? J.cilim : 0 },
    zategnuto: { a: o.faza === 'start' ? J.zategnuto * dah ** 1.5 : 0, v: 0.7 + 0.5 * o.pracka },
    [`sanke-${sanke}`]: { a: J.sanke * led * clamp(0.25 + 0.85 * u, 0, 1.1) * clamp(v / 6, 0, 1), v: 0.72 + 0.6 * u },
  };
}
