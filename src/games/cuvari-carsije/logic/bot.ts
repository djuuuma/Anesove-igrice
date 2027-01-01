/**
 * Bot za balans (plan §12): igra cijelu partiju po jednostavnoj strategiji, kao igrač koji
 * slijedi redoslijed gradnje. Koristi ga `balans.test.ts` (Lako mora biti pobjedivo, Teško ne
 * smije biti prelako). Sve ide kroz iste komande kao igrač, pa je rezultat stvarna partija.
 */
import { SPOSOBNOSTI } from '../data/nadogradnje';
import { PROTIVNICI } from '../data/protivnici';
import { TORNJEVI } from '../data/tornjevi';
import { mozeToranj, naEkranu } from '../maps/tlo';
import type { Mapa } from '../maps/types';
import {
  DT, cijenaNadogradnje, cijenaTornja, isprazniSveKase, kase, korak, nadogradi, novaIgra, postaviToranj,
  pustiTalas, slobodnoMjesto, sposobnosti, upotrijebi,
} from './igra';
import { polozaj, stazeMape } from './put';
import { statTornja, statistika } from './statistika';
import type { Zadatak } from './zadaci';
import type { Protivnik, Stanje, Tezina, Toranj, VrstaProtivnika, VrstaTornja } from './types';

/**
 * Potez iz redoslijeda gradnje: novi toranj, ili nadogradnja i-tog postavljenog tornja (redom
 * postavljanja, od 0) do nivoa [a, b]. Grana A se kupuje prva, pa B.
 */
export type Potez = { t: VrstaTornja } | { n: number; a: number; b: number };

export interface Strategija {
  naziv: string;
  /** Redoslijed gradnje. */
  red: Potez[];
  /** Kad se red potroši: ovo se ponavlja (i-ti iz `ponavljaj` se odnosi na novi toranj). */
  ponavljaj?: { t: VrstaTornja; a: number; b: number }[];
  /** Koristi dugmad sposobnosti. */
  sposobnosti?: boolean;
}

export interface RezultatBota {
  pobjeda: boolean;
  /** Posljednji odigrani talas. */
  talas: number;
  zivoti: number;
  /** Životi koje je odnio svaki protivnik. */
  gubici: Partial<Record<VrstaProtivnika, number>>;
  tornjeva: number;
  ulozeno: number;
  /** Bossovi koji su prošli: talas i koliko im je zdravlja ostalo (0–1). */
  bossovi: { vrsta: VrstaProtivnika; talas: number; ostalo: number }[];
}

// ---------------- mjesta za tornjeve ----------------

interface Mjesta { x: Float64Array; z: Float64Array; tacke: [number, number][] }
const MJESTA = new WeakMap<Mapa, Mjesta>();
const POKRIVENOST = new WeakMap<Mapa, Map<number, Float64Array>>();

function mjesta(m: Mapa): Mjesta {
  let r = MJESTA.get(m);
  if (r) return r;
  const s = m.slobodno, xs: number[] = [], zs: number[] = [];
  for (let j = 0; j < s.visina; j++) for (let i = 0; i < s.sirina; i++) {
    const x = s.x0 + (i + 0.5) * s.korak, z = s.z0 + (j + 0.5) * s.korak;
    if (mozeToranj(m, x, z)) { xs.push(x); zs.push(z); }
  }
  // tačke vidljivog puta, svaka 2 m
  const tacke: [number, number][] = [];
  for (const st of stazeMape(m)) {
    for (let d = st.pocetak; d <= st.kraj; d += 2) {
      const q = polozaj(st, d);
      if (naEkranu(m, q.x, q.z)) tacke.push([q.x, q.z]);
    }
  }
  r = { x: Float64Array.from(xs), z: Float64Array.from(zs), tacke };
  MJESTA.set(m, r);
  return r;
}

/** Koliko metara puta pokriva toranj dometa d sa svakog mjesta. */
function pokrivenost(m: Mapa, d: number): Float64Array {
  let po = POKRIVENOST.get(m);
  if (!po) { po = new Map(); POKRIVENOST.set(m, po); }
  let r = po.get(d);
  if (r) return r;
  const mj = mjesta(m), d2 = d * d;
  r = new Float64Array(mj.x.length);
  for (let i = 0; i < r.length; i++) {
    let n = 0;
    for (const [x, z] of mj.tacke) { const dx = x - mj.x[i], dz = z - mj.z[i]; if (dx * dx + dz * dz <= d2) n++; }
    r[i] = n * 2;
  }
  po.set(d, r);
  return r;
}

/** Koliko daleko od Suvenirnice stiže Turistička tura. */
const TURA_R = statistika('suvenirnica', [3, 0]).domet;

/** Najbolje slobodno mjesto za toranj. Suvenirnica ide među majstore, zbog ture, ali na najlošije takvo mjesto uz put. */
function mjestoZa(st: Stanje, vrsta: VrstaTornja): [number, number] | null {
  const mj = mjesta(st.mapa), radnja = vrsta === 'suvenirnica';
  const pk = pokrivenost(st.mapa, radnja ? 27 : TORNJEVI[vrsta].domet);
  const ocjena = (i: number) => {
    if (!radnja) return pk[i];
    const majstori = new Set(st.tornjevi.filter((t) => t.vrsta !== vrsta && Math.hypot(t.x - mj.x[i], t.z - mj.z[i]) <= TURA_R).map((t) => t.vrsta));
    return majstori.size * 1e6 - pk[i];
  };
  let best = -1, bv = -Infinity;
  for (let i = 0; i < pk.length; i++) {
    const v = ocjena(i);
    if (v > bv && slobodnoMjesto(st, mj.x[i], mj.z[i])) { bv = v; best = i; }
  }
  return best < 0 ? null : [mj.x[best], mj.z[best]];
}

// ---------------- igra ----------------

/** Jedna partija bota; petlju oko njega ima `odigraj`, a mjerenje gužve (`scripts/cuvari-carsije/guzva.cjs`) svoju. */
export class Bot {
  /** Tornjevi redom postavljanja (indeks iz `Potez.n`); null za zaključan toranj iz reda. */
  private moji: (Toranj | null)[] = [];
  private red: Potez[];
  private i = 0;
  private ponovljeno = 0;
  private gotovo = false;

  private ponavljaj: NonNullable<Strategija['ponavljaj']>;

  constructor(private st: Stanje, private s: Strategija) {
    this.red = [...s.red];
    this.ponavljaj = (s.ponavljaj ?? []).filter((k) => st.dostupni.includes(k.t));
  }

  private sljedeci(): Potez | null {
    const p = this.ponavljaj;
    if (this.i >= this.red.length && p.length) {
      // novi toranj, pa njegove nadogradnje (indeks je broj već postavljenih)
      const k = p[this.ponovljeno++ % p.length];
      this.red.push({ t: k.t }, { n: this.moji.length, a: k.a, b: k.b });
    }
    return this.red[this.i] ?? null;
  }

  /** Cijena sljedećeg koraka poteza ili null ako je potez gotov / nemoguć. */
  private cijena(p: Potez): number | null {
    if ('t' in p) return cijenaTornja(this.st, p.t);
    const t = this.moji[p.n];
    if (!t) return null;
    const grana = t.grane[0] < p.a ? 0 : t.grane[1] < p.b ? 1 : null;
    return grana === null ? null : cijenaNadogradnje(this.st, t, grana);
  }

  /** Kupuje po redu dok ima novca. */
  kupuj(): void {
    for (let n = 0; n < 200 && !this.gotovo; n++) {
      const p = this.sljedeci();
      if (!p) { this.gotovo = true; return; }
      const c = this.cijena(p);
      if (c === null) { this.i++; continue; }
      if (this.st.novac < c) {
        // kasa Suvenirnice se prazni tek kad zatreba
        if (this.st.novac + kase(this.st).ukupno < c) return;
        isprazniSveKase(this.st);
      }
      if ('t' in p && !this.st.dostupni.includes(p.t)) { this.moji.push(null); this.i++; continue; }
      if ('t' in p) {
        const m = mjestoZa(this.st, p.t);
        if (!m) { if (this.i >= this.s.red.length) this.gotovo = true; this.i++; continue; }
        const r = postaviToranj(this.st, p.t, m[0], m[1]);
        if (!r.ok && (r.razlog === 'previse' || r.razlog === 'jedan')) { this.gotovo = this.i >= this.s.red.length; this.moji.push(null); this.i++; continue; }
        if (!r.ok) return;
        this.moji.push(r.toranj);
        this.i++;
      } else {
        const t = this.moji[p.n]!;
        const r = nadogradi(this.st, t.id, t.grane[0] < p.a ? 0 : 1);
        if (!r.ok) { this.i++; continue; }
      }
    }
  }

  /**
   * Dugmad: Pazarni dan odmah. Kiša, Nana i Sofra rade oko tornja, pa tek kad je tu boss ili
   * gužva; ostale (cijela mapa) kad ima bossa, gužve ili neko odmakne.
   */
  dugmad(): void {
    const spremne = sposobnosti(this.st).filter((x) => x.spremno > 0);
    if (!spremne.length) return;
    const st = this.st, staze = stazeMape(st.mapa);
    const boss = (p: Protivnik) => !!PROTIVNICI[p.vrsta].boss;
    const odmakao = (p: Protivnik) => { const s = staze[p.put]; return (p.s - s.pocetak) / (s.kraj - s.pocetak) > 0.6; };
    const opasno = st.protivnici.some((p) => boss(p) || odmakao(p)) || st.protivnici.length >= 25;
    for (const x of spremne) {
      if (x.kod === 'pazar') { upotrijebi(st, x.kod); continue; }
      const tw = st.tornjevi.find((t) => !t.odnesen && statTornja(t).sposobnost?.kod === x.kod && t.sposobnost <= 0);
      if (!tw) continue;
      const r = x.kod === 'kisa-cevapa' ? statTornja(tw).domet : x.kod === 'nana-ljuta' ? SPOSOBNOSTI['nana-ljuta'].r : x.kod === 'sofra' ? 40 : x.kod === 'koncert' ? SPOSOBNOSTI.koncert.r : 0;
      if (r > 0) {
        const blizu = st.protivnici.filter((p) => Math.hypot(p.x - tw.x, p.z - tw.z) <= r);
        if (blizu.some(boss) || blizu.length >= 8) upotrijebi(st, x.kod);
      } else if (opasno) upotrijebi(st, x.kod);
    }
  }
}

const uTalasu = (st: Stanje) => st.faza === 'talas';

/** Odigraj partiju do pobjede, poraza ili talasa `doTalasa`. */
export function odigraj(mapa: Mapa, tezina: Tezina, s: Strategija, o: { seed?: number; doTalasa?: number; dostupni?: VrstaTornja[]; zadatak?: Zadatak; trag?: (st: Stanje) => void } = {}): RezultatBota {
  const st = novaIgra(mapa, tezina, { seed: o.seed ?? 1, dostupni: o.dostupni, zadatak: o.zadatak });
  const bot = new Bot(st, s);
  const vrsta = new Map<number, VrstaProtivnika>();
  const gubici: Partial<Record<VrstaProtivnika, number>> = {};
  const bossovi: RezultatBota['bossovi'] = [];
  const zdravlje = new Map<number, number>();
  const kraj = o.doTalasa ?? st.brojTalasa;
  while (st.faza === 'priprema' && st.talas < kraj) {
    bot.kupuj();
    pustiTalas(st);
    for (let tik = 0; uTalasu(st) && tik < 900 / DT; tik++) {
      for (const e of korak(st)) {
        if (e.t === 'pojavio') { const p = st.protivnici.find((q) => q.id === e.id); if (p) vrsta.set(e.id, p.vrsta); }
        else if (e.t === 'prosao') {
          const v = vrsta.get(e.id);
          if (v) gubici[v] = (gubici[v] ?? 0) + e.zivoti;
          if (v && zdravlje.has(e.id)) bossovi.push({ vrsta: v, talas: st.talas, ostalo: zdravlje.get(e.id)! });
        }
      }
      if (tik % 15 === 0 && s.sposobnosti) bot.dugmad();
      if (tik % 15 === 0) for (const p of st.protivnici) if (p.maxHp >= 100) zdravlje.set(p.id, Math.round((p.hp / p.maxHp) * 100) / 100);
      if (tik % 180 === 0) bot.kupuj();
    }
    o.trag?.(st);
  }
  return {
    pobjeda: st.faza === 'pobjeda', talas: st.talas, zivoti: st.zivoti, gubici, bossovi,
    tornjeva: st.tornjevi.length, ulozeno: st.tornjevi.reduce((x, t) => x + t.ulozeno, 0),
  };
}

// ---------------- strategije ----------------


export const T = (t: VrstaTornja): Potez => ({ t });
export const N = (n: number, a: number, b = 0): Potez => ({ n, a, b });

/** Strategije za balans. Indeksi u `N` su redom postavljanja tornjeva. */
export const STRATEGIJE = {
  /** Početnik: samo osnovni Ćevabdžije, bez nadogradnji. */
  pocetnik: { naziv: 'Početnik', red: [], ponavljaj: [{ t: 'cevabdzija', a: 0, b: 0 }] },
  /** Igrač koji miješa tornjeve i nadograđuje, kao što priručnik savjetuje. */
  mjesavina: {
    naziv: 'Mješavina',
    sposobnosti: true,
    red: [
      T('cevabdzija'), T('cevabdzija'), N(0, 1), N(1, 1), T('golubar'), N(0, 2), N(1, 2), T('nana'),
      T('cevabdzija'), N(4, 2), T('sebilj'), N(5, 0, 1), N(2, 2), T('suvenirnica'), N(3, 1), T('nana'),
      N(7, 0, 2), N(6, 1), T('cevabdzija'), N(8, 0, 3), N(5, 0, 2), N(0, 3), T('sebilj'), N(9, 2),
      N(3, 3), N(2, 3), N(1, 3), N(6, 2), N(4, 3), N(0, 4), N(7, 0, 3), N(5, 0, 3), N(3, 4),
    ],
    ponavljaj: [{ t: 'cevabdzija', a: 3, b: 0 }, { t: 'sebilj', a: 0, b: 3 }, { t: 'nana', a: 0, b: 3 }],
  },
  /** Jak igrač: rana zarada (Suvenirnica), pa jaki tornjevi i dugmad za bossove. */
  jaka: {
    naziv: 'Jaka',
    sposobnosti: true,
    red: [
      T('cevabdzija'), T('cevabdzija'), N(0, 1), N(1, 1), T('golubar'), N(0, 2), N(1, 2), T('suvenirnica'),
      N(3, 1), T('nana'), N(2, 2), N(3, 2), T('sebilj'), N(5, 0, 1), N(4, 1), T('cevabdzija'), N(6, 2),
      N(2, 3), T('nana'), N(7, 0, 2), N(5, 0, 2), T('sebilj'), N(8, 0, 1), N(0, 3), N(1, 3), N(4, 3),
      T('suvenirnica'), N(9, 2), N(5, 0, 3), N(7, 0, 3), N(0, 4), N(4, 4), N(3, 3), N(6, 3), N(8, 2, 1),
      N(2, 4), N(5, 2, 4), N(7, 2, 4), N(1, 4),
    ],
    ponavljaj: [{ t: 'cevabdzija', a: 3, b: 0 }, { t: 'sebilj', a: 0, b: 3 }, { t: 'nana', a: 0, b: 3 }],
  },
  /**
   * Mješavina u kojoj su Kazandžije umjesto trećeg i petog Ćevabdžije i druge Nane: isti red i isti trenutak, pa razlika u
   * rezultatu kaže koliko novi toranj vrijedi.
   */
  kazandzija: {
    naziv: 'S Kazandžijom',
    sposobnosti: true,
    red: [
      T('cevabdzija'), T('cevabdzija'), N(0, 1), N(1, 1), T('golubar'), N(0, 2), N(1, 2), T('nana'),
      T('kazandzija'), N(4, 0, 2), T('sebilj'), N(5, 0, 1), N(2, 2), T('suvenirnica'), N(3, 1), T('kazandzija'),
      N(7, 2), N(6, 1), T('cevabdzija'), N(8, 0, 3), N(5, 0, 2), N(0, 3), T('sebilj'), N(9, 2),
      N(3, 3), N(2, 3), N(1, 3), N(6, 2), N(4, 0, 3), N(0, 4), N(7, 3), N(5, 0, 3), N(4, 2, 4),
    ],
    ponavljaj: [{ t: 'kazandzija', a: 3, b: 0 }, { t: 'sebilj', a: 0, b: 3 }, { t: 'kazandzija', a: 0, b: 3 }],
  },
  /** Mješavina u kojoj je Harmonikaš umjesto drugog Sebilja, a od rezerve ih dođe još s „Koncertom“. */
  harmonikas: {
    naziv: 'S Harmonikašem',
    sposobnosti: true,
    red: [
      T('cevabdzija'), T('cevabdzija'), N(0, 1), N(1, 1), T('golubar'), N(0, 2), N(1, 2), T('nana'),
      T('cevabdzija'), N(4, 2), T('sebilj'), N(5, 0, 1), N(2, 2), T('suvenirnica'), N(3, 1), T('nana'),
      N(7, 0, 2), N(6, 1), T('harmonikas'), N(8, 0, 2), N(5, 0, 2), N(0, 3), T('cevabdzija'), N(9, 0, 3),
      N(3, 3), N(2, 3), N(1, 3), N(6, 2), N(4, 3), N(0, 4), N(7, 0, 3), N(8, 0, 3), N(5, 0, 3), N(3, 4),
    ],
    ponavljaj: [{ t: 'cevabdzija', a: 3, b: 0 }, { t: 'sebilj', a: 0, b: 3 }, { t: 'harmonikas', a: 0, b: 4 }],
  },
  /** Mješavina u kojoj su Šahisti umjesto obje Nane i petog Ćevabdžije: figure za zemlju, a ostali drže zrak. */
  sahisti: {
    naziv: 'Sa Šahistima',
    sposobnosti: true,
    red: [
      T('cevabdzija'), T('cevabdzija'), N(0, 1), N(1, 1), T('golubar'), N(0, 2), N(1, 2), T('sahisti'),
      T('cevabdzija'), N(4, 2), T('sebilj'), N(5, 0, 1), N(2, 2), T('suvenirnica'), N(3, 1), T('sahisti'),
      N(7, 0, 2), N(6, 1), T('cevabdzija'), N(8, 0, 3), N(5, 0, 2), N(0, 3), T('sebilj'), N(9, 2),
      N(3, 3), N(2, 3), N(1, 3), N(6, 2), N(4, 3), N(0, 4), N(7, 0, 3), N(5, 0, 3), N(3, 4),
    ],
    ponavljaj: [{ t: 'cevabdzija', a: 3, b: 0 }, { t: 'sebilj', a: 0, b: 3 }, { t: 'sahisti', a: 0, b: 4 }],
  },
  /**
   * Igrač koji zna igru sa slojevima: rano jedan jak Ćevabdžija, Kazandžije za oklope i štitove, drugi Golubar s „Jatom“, a
   * kasnije novi tornjevi do 4. koraka umjesto mnogo osnovnih. Dobije Srednje na svim mapama i Teško u Čaršiji.
   */
  iskusna: {
    naziv: 'Iskusna',
    sposobnosti: true,
    red: [
      T('cevabdzija'), T('cevabdzija'), N(0, 1), N(1, 3, 2), T('golubar'), N(0, 2), T('nana'), T('kazandzija'),
      N(4, 0, 2), T('sebilj'), N(5, 0, 1), N(2, 2), T('suvenirnica'), N(3, 1), T('kazandzija'), N(7, 2),
      N(6, 1), T('cevabdzija'), N(8, 0, 3), N(5, 0, 2), N(0, 2, 4), T('sebilj'), N(9, 2), N(3, 3),
      T('golubar'), N(10, 0, 4), N(2, 3, 2), N(6, 2), N(4, 0, 3), N(7, 3), N(5, 0, 3), N(4, 2, 4),
    ],
    ponavljaj: [{ t: 'kazandzija', a: 2, b: 4 }, { t: 'cevabdzija', a: 4, b: 2 }, { t: 'sebilj', a: 0, b: 3 }],
  },
} satisfies Record<string, Strategija>;

/**
 * Po jedan redoslijed gradnje koji dobije Teško na svakoj mapi (`balans.tesko.test.ts`): dokaz da se svaka medalja može
 * osvojiti. Čaršiju dobije „Iskusna“, a mape Starog grada imaju svoje. Kad promjena brojki neki pokvari, nađi nov.
 */
export const RJESENJA_TESKO: Record<string, Strategija> = {
  bascarsija: STRATEGIJE.iskusna,
  ferhadija: STRATEGIJE.iskusna,
  obala: STRATEGIJE.iskusna,
  bezistan: {
    naziv: 'Teško: Bezistan',
    sposobnosti: true,
    red: [
      T('cevabdzija'), T('cevabdzija'), N(0, 1), N(1, 3, 2), T('golubar'), N(0, 2), T('nana'), T('kazandzija'),
      N(4, 0, 2), T('sebilj'), N(5, 0, 1), N(2, 2), T('golubar'), N(3, 1), T('nana'), N(7, 2),
      N(6, 1), N(5, 2, 3), T('cevabdzija'), N(8, 0, 3), N(0, 3), T('sebilj'), N(9, 2), T('golubar'),
      N(10, 0, 4), N(3, 3), N(2, 2, 2), N(6, 2), N(4, 0, 3), N(0, 4), N(7, 3), N(4, 2, 4),
    ],
    ponavljaj: STRATEGIJE.kazandzija.ponavljaj,
  },
  vijecnica: {
    naziv: 'Teško: Vijećnica',
    sposobnosti: true,
    red: [
      T('cevabdzija'), N(0, 1, 4), T('golubar'), T('cevabdzija'), N(0, 2, 4), T('nana'), T('kazandzija'), N(4, 0, 2),
      T('sebilj'), N(5, 0, 1), N(1, 2), T('suvenirnica'), N(3, 1), T('kazandzija'), T('suvenirnica'), N(7, 2),
      N(6, 1), T('cevabdzija'), N(9, 0, 3), N(5, 0, 2), N(2, 3), T('sebilj'), N(10, 2), N(3, 3),
      N(1, 3), N(6, 2), N(4, 0, 3), N(2, 4), N(7, 3), N(5, 0, 3), N(4, 2, 4),
    ],
    ponavljaj: STRATEGIJE.kazandzija.ponavljaj,
  },
  drvenija: {
    naziv: 'Teško: Drvenija',
    sposobnosti: true,
    red: [
      T('cevabdzija'), T('cevabdzija'), N(0, 1), N(1, 1, 3), T('golubar'), N(0, 2), N(1, 2, 3), T('nana'),
      T('cevabdzija'), N(4, 2), T('sebilj'), N(5, 0, 1), N(2, 2), T('suvenirnica'), N(3, 1), T('nana'),
      N(7, 0, 2), N(6, 1), T('sebilj'), N(8, 1, 2), T('cevabdzija'), N(9, 0, 3), N(5, 0, 2), N(0, 3),
      T('sebilj'), N(10, 2), N(3, 3), N(2, 3), N(6, 2), N(4, 3), N(0, 4), N(7, 0, 3), N(5, 0, 3), N(3, 4),
    ],
    ponavljaj: STRATEGIJE.iskusna.ponavljaj,
  },
};

/** Kolika je zarada svih Suvenirnica po talasu (za izvještaj). */
export const zaradaPoTalasu = (st: Stanje) => st.tornjevi.reduce((s, t) => s + statTornja(t).zarada, 0);
