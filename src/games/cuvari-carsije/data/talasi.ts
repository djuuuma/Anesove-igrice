import type { Grupa, Talas, VrstaProtivnika } from '../logic/types';

/**
 * Talasi (isti na svim težinama; težina mijenja samo broj talasa, živote i cijene, plan §8).
 * Prvih 10 je napisano rukom kao uvod, ostali se slažu po pravilima ispod. Provjereno botom za
 * balans (`logic/balans.test.ts`).
 */
const g = (vrsta: VrstaProtivnika, broj: number, razmak: number, od = 0, oprema = false): Grupa =>
  (oprema ? { vrsta, broj, razmak, od, oprema } : { vrsta, broj, razmak, od });

const UVOD: Grupa[][] = [
  [g('parking', 20, 1.0)],
  [g('parking', 30, 0.8)],
  [g('parking', 20, 0.8), g('patrola', 5, 1.5, 12)],
  [g('parking', 25, 0.6), g('patrola', 10, 1.2, 5)],
  [g('patrola', 15, 1.0), g('parking', 15, 0.5, 10)],
  [g('parking', 30, 0.5), g('saobracajac', 6, 2, 8)],
  [g('patrola', 20, 0.8), g('saobracajac', 8, 1.5, 6)],
  [g('parking', 30, 0.5), g('dron', 6, 0.25, 4), g('dron', 6, 0.25, 14)],
  [g('saobracajac', 15, 0.9), g('patrola', 15, 0.9, 4)],
  [g('patrola', 25, 0.6), g('parking', 40, 0.3, 5), g('dezurni', 3, 2, 12)],
];

/** Prvi talas u kojem se protivnik pojavljuje. */
export const PRVI_TALAS: Record<VrstaProtivnika, number> = {
  parking: 1, patrola: 3, saobracajac: 6, dron: 8, dezurni: 10, sipa: 14, pauk: 15, specijalci: 18,
  komandir: 20, sef: 21, marica: 23, helikopter: 27, kolona: 40, dzip: 40,
};

/** Talasi s bossom: Komandir s megafonom i Ministrova kolona (kraj Lako 30, Srednje 40, Teško 50). */
export const BOSS_TALASI: Record<number, Grupa> = {
  20: g('komandir', 1, 1, 12),
  30: g('komandir', 1, 1, 12, true),
  40: g('kolona', 1, 1, 15),
  45: g('komandir', 2, 10, 12, true),
  50: g('kolona', 1, 1, 15, true),
};

function slozi(n: number): Grupa[] {
  const opr = n >= 33;
  const gr: Grupa[] = [
    g('parking', 20 + n, Math.max(0.15, 0.55 - n * 0.008)),
    g('patrola', 8 + Math.floor(n * 0.8), Math.max(0.3, 0.9 - n * 0.012), 3, n >= 38),
    g('saobracajac', 4 + Math.floor(n / 2), 0.8, 6),
    g('dezurni', 2 + Math.floor((n - 10) / 3), 1.4, 9),
  ];
  if (n % 2 === 0) for (let k = 0; k < 1 + Math.floor(n / 15); k++) gr.push(g('dron', 6, 0.25, 5 + k * 7));
  if (n >= 14) gr.push(g('sipa', 3 + Math.floor((n - 14) / 2), 1.1, 12));
  if (n >= 15) gr.push(g('pauk', 1 + Math.floor((n - 15) / 5), 4, 15, opr));
  if (n >= 18) gr.push(g('specijalci', 3 + Math.floor((n - 18) / 3), 1.2, 18, n >= 36));
  if (n >= 21) gr.push(g('sef', 1 + Math.floor((n - 21) / 6), 5, 20));
  if (n >= 23) gr.push(g('marica', 1 + Math.floor((n - 23) / 6), 6, 24));
  if (n >= 27) gr.push(g('helikopter', 1 + Math.floor((n - 27) / 7), 6, 28));
  const boss = BOSS_TALASI[n];
  // u talasu s bossom pratnja je manja
  return boss ? [...gr.map((x) => ({ ...x, broj: Math.max(1, Math.round(x.broj * 0.6)) })), boss] : gr;
}

function napravi(n: number): Talas {
  if (n <= UVOD.length) return { grupe: UVOD[n - 1], hpMnozilac: 1 };
  if (n <= 50) return { grupe: slozi(n), hpMnozilac: 1 };
  return { grupe: slozi(41 + ((n - 51) % 10)), hpMnozilac: 1 + 0.12 * (n - 50) };
}

const gotovi = new Map<number, Talas>();
/** Talas broj n (od 1). Poslije 50. se ponavljaju talasi 41–50, sve jači (Slobodna igra). Ne mijenjati vraćeni objekat. */
export function talas(n: number): Talas {
  if (!Number.isInteger(n) || n < 1) throw new Error(`nema talasa ${n}`);
  let t = gotovi.get(n);
  if (!t) { t = napravi(n); gotovi.set(n, t); }
  return t;
}

/** Kad iz talasa izađe i posljednji protivnik (s), bez onih koje drugi izbace. */
export function trajanjeIzlaska(t: Talas): number {
  return Math.max(...t.grupe.map((x) => x.od + (x.broj - 1) * x.razmak));
}
