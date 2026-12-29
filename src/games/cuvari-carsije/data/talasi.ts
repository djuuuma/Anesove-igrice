import { DODACI, type Dodatak, type Dodaci, type Grupa, type Talas, type VrstaProtivnika } from '../logic/types';
import type { Cetvrt } from '../maps/cetvrti';
import { PROTIVNICI } from './protivnici';

/**
 * Talasi: svaka četvrt ima svoj spisak od 50 (prošireni plan §6), isti na svim težinama; težina
 * mijenja samo broj talasa, živote i cijene (plan §8). Provjereno botom (`logic/balans.test.ts`).
 */
/** Poslije ovog talasa se u Slobodnoj igri ponavlja zadnjih 10, sve jačih. */
export const ZADNJI_TALAS = 50;

const g = (vrsta: VrstaProtivnika, broj: number, razmak: number, od = 0, oprema = false): Grupa =>
  (oprema ? { vrsta, broj, razmak, od, oprema } : { vrsta, broj, razmak, od });

// ---------------- Čaršija ----------------
// Prvih 10 je napisano rukom kao uvod, ostali se slažu po pravilima ispod.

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

/** Talasi s bossom: Komandir s megafonom i Ministrova kolona (kraj Lako 30, Srednje 40, Teško 50). */
const BOSS_TALASI: Record<number, Grupa> = {
  20: g('komandir', 1, 1, 12),
  30: g('komandir', 1, 1, 12, true),
  40: g('kolona', 1, 1, 15),
  45: g('komandir', 2, 10, 12, true),
  50: g('kolona', 1, 1, 15, true),
};

function carsija(n: number): Grupa[] {
  if (n <= UVOD.length) return UVOD[n - 1];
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

// ---------------- svi spiskovi ----------------

/** Grupe talasa n (1–50) za svaku četvrt. Stari grad do svog spiska ima talase Čaršije. */
const SPISKOVI: Record<Cetvrt, (n: number) => Grupa[]> = { carsija, 'stari-grad': carsija };

function napravi(c: Cetvrt, n: number): Talas {
  if (n <= ZADNJI_TALAS) return { grupe: SPISKOVI[c](n), hpMnozilac: 1 };
  return { grupe: SPISKOVI[c](ZADNJI_TALAS - 9 + ((n - ZADNJI_TALAS - 1) % 10)), hpMnozilac: 1 + 0.12 * (n - ZADNJI_TALAS) };
}

const gotovi = new Map<string, Talas>();
/** Talas broj n (od 1) u četvrti. Poslije 50. se ponavljaju talasi 41–50, sve jači (Slobodna igra). Ne mijenjati vraćeni objekat. */
export function talas(c: Cetvrt, n: number): Talas {
  if (!Number.isInteger(n) || n < 1) throw new Error(`nema talasa ${n}`);
  const k = `${c}:${n}`;
  let t = gotovi.get(k);
  if (!t) { t = napravi(c, n); gotovi.set(k, t); }
  return t;
}

/** Ima li u talasu boss. */
export const talasSBossom = (t: Talas) => t.grupe.some((x) => PROTIVNICI[x.vrsta].boss);

const prvi = new Map<Cetvrt, Partial<Record<VrstaProtivnika, number>>>();
/** Prvi talas u kojem se protivnik pojavi u ovoj četvrti, i oni koje drugi izbace; čega nema, tu se ne pojavljuje. */
export function prviTalasi(c: Cetvrt): Partial<Record<VrstaProtivnika, number>> {
  let p = prvi.get(c);
  if (!p) {
    const nadjeni: Partial<Record<VrstaProtivnika, number>> = {};
    const dodaj = (v: VrstaProtivnika, n: number): void => {
      if (nadjeni[v]) return;
      nadjeni[v] = n;
      const { izbacuje, naPadu } = PROTIVNICI[v];
      if (izbacuje) dodaj(izbacuje.vrsta, n);
      naPadu?.forEach((x) => dodaj(x.vrsta, n));
    };
    for (let n = 1; n <= ZADNJI_TALAS; n++) talas(c, n).grupe.forEach((x) => dodaj(x.vrsta, n));
    p = nadjeni;
    prvi.set(c, p);
  }
  return p;
}

const prviD = new Map<Cetvrt, Partial<Record<Dodatak, number>>>();
/** Prvi talas u kojem u ovoj četvrti neko nosi dodatak (za objašnjenje kad se pojavi). */
export function prviDodaci(c: Cetvrt): Partial<Record<Dodatak, number>> {
  let p = prviD.get(c);
  if (!p) {
    p = {};
    for (let n = 1; n <= ZADNJI_TALAS; n++) for (const x of talas(c, n).grupe) for (const d of DODACI) if (x[d]) p[d] ??= n;
    prviD.set(c, p);
  }
  return p;
}

export interface DioTalasa extends Dodaci { vrsta: VrstaProtivnika; broj: number; oprema: boolean; boss: boolean; novo: boolean }

/** Ko dolazi u talasu n, za najavu: bossovi, pa novi protivnici, pa od najjačeg ka najslabijem. */
export function sastavTalasa(c: Cetvrt, n: number): DioTalasa[] {
  const dijelovi = new Map<string, DioTalasa>();
  for (const { vrsta, broj, oprema = false, civil, termosica } of talas(c, n).grupe) {
    const k = [vrsta, oprema, !!civil, !!termosica].join(), d = dijelovi.get(k);
    if (d) d.broj += broj;
    else dijelovi.set(k, { vrsta, broj, oprema, ...(civil && { civil }), ...(termosica && { termosica }), boss: !!PROTIVNICI[vrsta].boss, novo: prviTalasi(c)[vrsta] === n });
  }
  const snaga = (d: DioTalasa) => PROTIVNICI[d.vrsta].hp * (d.oprema ? 2 : 1);
  return [...dijelovi.values()].sort((a, b) => Number(b.boss) - Number(a.boss) || Number(b.novo) - Number(a.novo) || snaga(b) - snaga(a));
}

/** Kad iz talasa izađe i posljednji protivnik (s), bez onih koje drugi izbace. */
export function trajanjeIzlaska(t: Talas): number {
  return Math.max(...t.grupe.map((x) => x.od + (x.broj - 1) * x.razmak));
}
