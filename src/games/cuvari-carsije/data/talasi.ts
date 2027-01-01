import { DODACI, type Dodatak, type Dodaci, type Grupa, type Talas, type VrstaProtivnika } from '../logic/types';
import type { Cetvrt } from '../maps/cetvrti';
import { PROTIVNICI, ukupno } from './protivnici';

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

// ---------------- Stari grad ----------------
// Za razliku od Čaršije, gdje od svega dođe pomalo, ovdje se smjenjuju pješaci, kola i zrak, a svaki peti
// talas je poseban: tema ili boss. Nijedan talas nema više zdravlja od Čaršijinog (`talasi.stari-grad.test.ts`).

/** Isto što i `g`, s dodacima. */
const d = (vrsta: VrstaProtivnika, broj: number, razmak: number, od: number, dodaci: Dodaci): Grupa => ({ vrsta, broj, razmak, od, ...dodaci });
const CIVIL: Dodaci = { civil: true }, TERMOS: Dodaci = { termosica: true }, OPREMA: Dodaci = { oprema: true };

/** Rojevi dronova: `rojeva` puta po `broj`, na svakih `razmak` s. */
const roj = (rojeva: number, broj: number, razmak: number, od = 0): Grupa[] => Array.from({ length: rojeva }, (_, k) => g('dron', broj, 0.22, od + k * razmak));
/** Parada: redom po jedan od svake vrste, pa ispočetka, `krugova` puta. */
const parada = (vrste: readonly VrstaProtivnika[], krugova: number, razmak: number, dodaci: Dodaci = {}): Grupa[] =>
  vrste.map((v, i) => d(v, krugova, vrste.length * razmak, i * razmak, dodaci));

const STARI_UVOD: Grupa[][] = [
  [g('parking', 14, 1.1), g('patrola', 2, 3, 8)],
  [g('parking', 27, 0.7), g('patrola', 1, 2, 8)],
  [g('parking', 25, 0.7), g('saobracajac', 2, 4, 8)],
  [g('patrola', 9, 1.2), g('parking', 22, 0.6, 5), g('dron', 6, 0.25, 12)],
  [],
  [g('saobracajac', 5, 1.8), g('parking', 28, 0.5, 4), g('dron', 5, 0.25, 12)],
  [g('patrola', 15, 0.9), g('dezurni', 1, 3, 8), g('saobracajac', 6, 1.4, 10), g('parking', 10, 0.4, 14)],
  [g('parking', 24, 0.5), g('patrola', 6, 1.5, 4)],
  [g('saobracajac', 12, 0.9), g('patrola', 12, 0.9, 5), g('parking', 18, 0.4, 10)],
  [],
];

/** Tematski talasi; ime se vidi u najavi. */
const TEME: Record<number, { naziv: string; grupe: Grupa[] }> = {
  5: { naziv: 'Smjena', grupe: [g('patrola', 20, 0.8)] },
  10: { naziv: 'Roj', grupe: roj(7, 18, 4.5) },
  15: { naziv: 'Parada', grupe: [...parada(['parking', 'patrola', 'saobracajac', 'dron', 'dezurni', 'sipa'], 5, 0.7), g('parking', 40, 0.5, 6), g('pauk', 1, 4, 26)] },
  25: { naziv: 'Tajna služba', grupe: [d('patrola', 24, 0.7, 0, CIVIL), g('sipa', 14, 1, 3), d('dezurni', 4, 2.4, 6, CIVIL), d('parking', 80, 0.22, 8, CIVIL), d('specijalci', 2, 4, 14, CIVIL)] },
  33: { naziv: 'Smjena', grupe: [g('patrola', 50, 0.6), d('patrola', 65, 0.45, 4, OPREMA), d('patrola', 15, 1.2, 12, TERMOS)] },
  35: { naziv: 'Roj', grupe: [...roj(10, 15, 3), g('helikopter', 2, 10, 10)] },
  43: { naziv: 'Parada', grupe: parada(['parking', 'patrola', 'saobracajac', 'dron', 'dezurni', 'sipa', 'specijalci', 'sef', 'pauk', 'marica', 'helikopter'], 6, 0.55) },
  45: { naziv: 'Tajna služba', grupe: [d('patrola', 45, 0.55, 0, { civil: true, oprema: true }), g('sipa', 40, 0.75, 4), d('parking', 50, 0.4, 8, CIVIL), d('specijalci', 14, 1.4, 12, { civil: true, oprema: true }), d('marica', 5, 5, 16, CIVIL), d('pauk', 6, 4, 18, CIVIL)] },
};

/** Komandir na sredini, a zadnji talas svake težine (Lako 30, Srednje 40, Teško 50) je Veliki pauk. */
const STARI_BOSS: Record<number, Grupa> = {
  20: g('komandir', 1, 1, 14),
  30: g('veliki-pauk', 1, 1, 8),
  40: g('veliki-pauk', 1, 1, 8, true),
  50: d('veliki-pauk', 2, 16, 8, { oprema: true }),
};

function stariGrad(n: number): Grupa[] {
  if (TEME[n]) return TEME[n].grupe;
  if (n <= STARI_UVOD.length) return STARI_UVOD[n - 1];
  const od = (prvi: number, svakih: number, broj = 1) => (n < prvi ? 0 : broj + Math.floor((n - prvi) / svakih));
  const gusto = Math.max(0.16, 0.5 - n * 0.007), opr = n >= 34;
  // Parking kontrolori su ovdje zarada: jedan sloj, a isto KM po sloju kao i ostali
  const parking = (n % 3 ? 50 + Math.floor(n * 2) : 29 + n) + Math.min(36, Math.max(0, 4 * (n - 12)));
  const gr: Grupa[] = [g('parking', parking, gusto), g('patrola', 5 + Math.floor(n * 0.7), Math.max(0.3, 0.9 - n * 0.012), 3, n >= 38)];
  if (n % 3 === 0) {
    // pješaci
    gr.push(
      g('saobracajac', Math.floor(n * 0.85), 0.6, 6), g('dezurni', od(11, 4, 2), 1.1, 9), g('specijalci', od(18, 3, 2), 1.2, 14, opr),
      g('sef', od(21, 5), 4, 18), d('patrola', od(11, 3, 3), 0.8, 12, TERMOS),
    );
  } else if (n % 3 === 1) {
    // kola
    gr.push(g('pauk', od(16, 5), 3, 8, opr), d('marica', od(24, 5), 5, 14, n >= 31 ? TERMOS : {}), g('dezurni', od(11, 4, 2), 1.3, 10), g('sef', od(19, 7), 5, 20));
  } else {
    // zrak i civili
    gr.push(...roj(2 + Math.floor(n / 12), 7, 5, 5), g('sipa', od(14, 4, 2), 1, 8), g('helikopter', od(29, 6), 6, 16), d('saobracajac', od(22, 2, 6), 0.9, 12, CIVIL), g('specijalci', od(17, 5, 2), 1.4, 18, opr));
  }
  const boss = STARI_BOSS[n], ima = gr.filter((x) => x.broj > 0);
  // u talasu s bossom pratnja je manja
  return boss ? [...ima.map((x) => ({ ...x, broj: Math.max(1, Math.round(x.broj * 0.5)) })), boss] : ima;
}

// ---------------- svi spiskovi ----------------

/** Grupe talasa n (1–50) za svaku četvrt i ime tematskog talasa. */
const SPISKOVI: Record<Cetvrt, { grupe(n: number): Grupa[]; naziv?(n: number): string | undefined }> = {
  carsija: { grupe: carsija },
  'stari-grad': { grupe: stariGrad, naziv: (n) => TEME[n]?.naziv },
};

function napravi(c: Cetvrt, n: number): Talas {
  const s = SPISKOVI[c], k = n <= ZADNJI_TALAS ? n : ZADNJI_TALAS - 9 + ((n - ZADNJI_TALAS - 1) % 10), naziv = s.naziv?.(k);
  return { grupe: s.grupe(k), hpMnozilac: n <= ZADNJI_TALAS ? 1 : 1 + 0.12 * (n - ZADNJI_TALAS), ...(naziv && { naziv }) };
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

/** Ko dolazi u talasu n četvrti, za najavu. */
export const sastavTalasa = (c: Cetvrt, n: number): DioTalasa[] => sastav(talas(c, n), (v) => prviTalasi(c)[v] === n);

/** Ko je u talasu: bossovi, pa novi protivnici, pa od najjačeg ka najslabijem. */
export function sastav(t: Talas, novo: (v: VrstaProtivnika) => boolean = () => false): DioTalasa[] {
  const dijelovi = new Map<string, DioTalasa>();
  for (const { vrsta, broj, oprema = false, civil, termosica } of t.grupe) {
    const k = [vrsta, oprema, !!civil, !!termosica].join(), d = dijelovi.get(k);
    if (d) d.broj += broj;
    else dijelovi.set(k, { vrsta, broj, oprema, ...(civil && { civil }), ...(termosica && { termosica }), boss: !!PROTIVNICI[vrsta].boss, novo: novo(vrsta) });
  }
  const snaga = (d: DioTalasa) => ukupno(d.vrsta, d).hp;
  return [...dijelovi.values()].sort((a, b) => Number(b.boss) - Number(a.boss) || Number(b.novo) - Number(a.novo) || snaga(b) - snaga(a));
}

/** Kad iz talasa izađe i posljednji protivnik (s), bez onih koje drugi izbace. */
export function trajanjeIzlaska(t: Talas): number {
  return Math.max(...t.grupe.map((x) => x.od + (x.broj - 1) * x.razmak));
}
