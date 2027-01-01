/**
 * Napredak igrača (plan §8–9): medalje po mapi i težini, pečati za zadatke, otključane mape i
 * tornjevi, najveći talas po mapi. Čista logika; čuvanje na uređaju je u `view/cuvanje.ts`, a na
 * nalogu u `net/nalog.ts` (migracija 0040).
 */
import { zadaciMape } from '../data/zadaci';
import { POPIS } from '../maps/popis';
import { MAX_TALAS } from './bodovi';
import { TEZINE, VRSTE_TORNJEVA, type Tezina, type VrstaTornja } from './types';

/** Tornjevi otključani od početka. */
export const POCETNI_TORNJEVI: readonly VrstaTornja[] = ['cevabdzija', 'nana', 'golubar'];

/**
 * Prva pobjeda na mapi (bilo koja težina) otključava ovaj toranj. Mapa ne mora još postojati: dok je
 * nema u spisku mapa, ne može se pobijediti, pa toranj ostaje zaključan.
 */
export const OTKLJUCAVA: Readonly<Record<string, VrstaTornja>> = { bascarsija: 'sebilj', ferhadija: 'suvenirnica', obala: 'kazandzija', bezistan: 'harmonikas', drvenija: 'sahisti' };

export interface Napredak {
  verzija: 1;
  /** Pobijeđene težine po mapi (svaka je jedna medalja). */
  medalje: Record<string, Tezina[]>;
  /** Najveći preživljeni talas po mapi (bilo koja težina, i Slobodna igra). */
  najvisiTalas: Record<string, number>;
  /** Uspješni zadaci po mapi (id iz `data/zadaci.ts`; svaki je jedan pečat). */
  pecati: Record<string, string[]>;
}

export const noviNapredak = (): Napredak => ({ verzija: 1, medalje: {}, najvisiTalas: {}, pecati: {} });

export const pobijedjena = (n: Napredak, mapa: string) => (n.medalje[mapa]?.length ?? 0) > 0;

/** Mape redom otključavanja; testovi daju i svoj spisak, s više četvrti. */
type Popis = readonly { id: string; cetvrt: string }[];

/** Nova četvrt se otvori kad se u prethodnoj pobijedi na bar ovoliko mapa. */
export const ZA_NOVU_CETVRT = 2;

/** Šta još treba da se mapa otvori: pobjeda na jednoj mapi, ili na nekoliko mapa prethodne četvrti. */
export type Brava = { mapa: string } | { cetvrt: string; ima: number; treba: number };

/**
 * Zašto je mapa zaključana (null = otvorena je). U prvoj četvrti se mape otvaraju jedna po jedna,
 * a svaka sljedeća četvrt odjednom, pa jedna teška mapa ne zaustavi igrača (prošireni plan §2).
 */
export function brava(n: Napredak, mapa: string, popis: Popis = POPIS): Brava | null {
  const i = popis.findIndex((m) => m.id === mapa);
  if (i < 0) throw new Error(`nema mape ${mapa}`);
  const cetvrti = [...new Set(popis.map((m) => m.cetvrt))], c = cetvrti.indexOf(popis[i].cetvrt);
  if (c === 0) return i === 0 || pobijedjena(n, popis[i - 1].id) ? null : { mapa: popis[i - 1].id };
  const ima = popis.filter((m) => m.cetvrt === cetvrti[c - 1] && pobijedjena(n, m.id)).length;
  return ima >= ZA_NOVU_CETVRT ? null : { cetvrt: cetvrti[c - 1], ima, treba: ZA_NOVU_CETVRT };
}

export const mapaOtkljucana = (n: Napredak, mapa: string, popis: Popis = POPIS) => brava(n, mapa, popis) === null;

/** Osvojene i sve medalje jedne četvrti (po jedna za svaku težinu na svakoj mapi). */
export function medaljeCetvrti(n: Napredak, cetvrt: string, popis: Popis = POPIS): { ima: number; ukupno: number } {
  const mape = popis.filter((m) => m.cetvrt === cetvrt);
  return { ima: mape.reduce((s, m) => s + (n.medalje[m.id]?.length ?? 0), 0), ukupno: mape.length * TEZINE.length };
}

/** Osvojeni i svi pečati jedne četvrti. */
export function pecatiCetvrti(n: Napredak, cetvrt: string, popis: Popis = POPIS): { ima: number; ukupno: number } {
  const mape = popis.filter((m) => m.cetvrt === cetvrt);
  return { ima: mape.reduce((s, m) => s + (n.pecati[m.id]?.length ?? 0), 0), ukupno: mape.reduce((s, m) => s + zadaciMape(m.id).length, 0) };
}

/** Na kojoj se mapi otključava toranj (null ako je otključan od početka). */
export function trebaZaToranj(v: VrstaTornja): string | null {
  return Object.entries(OTKLJUCAVA).find(([, t]) => t === v)?.[0] ?? null;
}

/** Otključani tornjevi, redom kao u traci. */
export function dostupniTornjevi(n: Napredak): VrstaTornja[] {
  return VRSTE_TORNJEVA.filter((v) => { const m = trebaZaToranj(v); return m === null || pobijedjena(n, m); });
}

/**
 * Najmanje tornjeva s kojima igrač prvi put dođe na mapu: u prvoj četvrti je pobijedio sve mape prije
 * nje, a u kasnijim po dvije iz svake prethodne, i to one koje ne otključavaju toranj ako takvih ima.
 */
export function tornjeviPrviPut(mapa: string, popis: Popis = POPIS): VrstaTornja[] {
  const n = noviNapredak(), prva = popis[0].cetvrt, cilj = popis.find((m) => m.id === mapa)!.cetvrt;
  for (const c of new Set(popis.map((m) => m.cetvrt))) {
    const mape = popis.filter((m) => m.cetvrt === c).map((m) => m.id);
    const pobijedjene = c === cilj ? (c === prva ? mape.slice(0, mape.indexOf(mapa)) : [])
      : (c === prva ? mape : [...mape].sort((a, b) => Number(a in OTKLJUCAVA) - Number(b in OTKLJUCAVA))).slice(0, ZA_NOVU_CETVRT);
    for (const id of pobijedjene) n.medalje[id] = ['lako'];
    if (c === cilj) break;
  }
  return dostupniTornjevi(n);
}

export interface Novo {
  /** Prva medalja za ovu težinu na ovoj mapi. */
  medalja: boolean;
  /** Mape i tornjevi koji su se upravo otvorili. */
  mape: string[];
  tornjevi: VrstaTornja[];
  /** Otvorili su se zadaci ove mape (prva pobjeda na njoj). */
  zadaci: boolean;
}

/** Upiši pobjedu; vraća novi napredak i šta se upravo otključalo. Ne mijenja ulaz. */
export function upisiPobjedu(n: Napredak, mapa: string, tezina: Tezina, popis: Popis = POPIS): { napredak: Napredak; novo: Novo } {
  const imala = n.medalje[mapa] ?? [];
  const medalja = !imala.includes(tezina);
  const napredak: Napredak = {
    ...n,
    medalje: { ...n.medalje, [mapa]: medalja ? TEZINE.filter((t) => t === tezina || imala.includes(t)) : imala },
  };
  const mape = popis.filter((m) => !mapaOtkljucana(n, m.id, popis) && mapaOtkljucana(napredak, m.id, popis)).map((m) => m.id);
  const prije = dostupniTornjevi(n);
  const tornjevi = dostupniTornjevi(napredak).filter((v) => !prije.includes(v));
  return { napredak, novo: { medalja, mape, tornjevi, zadaci: !imala.length && zadaciMape(mapa).length > 0 } };
}

/** Zadaci mape se otvore poslije prve pobjede na njoj (bilo koja težina). */
export const zadaciOtkljucani = pobijedjena;

export const imaPecat = (n: Napredak, mapa: string, zadatak: string) => !!n.pecati[mapa]?.includes(zadatak);

/** Spisak pečata mape redom zadataka, bez ponavljanja i bez nepoznatih. */
const srediPecate = (mapa: string, ...imaju: (readonly string[] | undefined)[]) => zadaciMape(mapa).map((z) => z.id).filter((id) => imaju.some((x) => x?.includes(id)));

/** Upiši pečat za uspješan zadatak; `nov` = prvi put. Ne mijenja ulaz. */
export function upisiPecat(n: Napredak, mapa: string, zadatak: string): { napredak: Napredak; nov: boolean } {
  if (imaPecat(n, mapa, zadatak)) return { napredak: n, nov: false };
  return { napredak: { ...n, pecati: { ...n.pecati, [mapa]: srediPecate(mapa, n.pecati[mapa], [zadatak]) } }, nov: true };
}

/** Upiši preživljen talas (pamti se najveći). Ne mijenja ulaz. */
export function upisiTalas(n: Napredak, mapa: string, talas: number): Napredak {
  if (talas <= (n.najvisiTalas[mapa] ?? 0)) return n;
  return { ...n, najvisiTalas: { ...n.najvisiTalas, [mapa]: talas } };
}

export const brojMedalja = (n: Napredak) => Object.values(n.medalje).reduce((s, t) => s + t.length, 0);
export const brojPecata = (n: Napredak) => Object.values(n.pecati).reduce((s, t) => s + t.length, 0);

/** Najveći preživljen talas na bilo kojoj mapi. */
export const najvisiTalas = (n: Napredak) => Math.min(MAX_TALAS, Math.max(0, ...Object.values(n.najvisiTalas)));

/** Bodovi za rang-listu i lični rekord (plan §9): trofeji (medalje i pečati) × 1000 + najveći talas na bilo kojoj mapi. */
export const bodovi = (n: Napredak) => (brojMedalja(n) + brojPecata(n)) * 1000 + najvisiTalas(n);

/** Spoji dva napretka (npr. s uređaja i s naloga): sve medalje i pečati iz oba, veći talas. Ne mijenja ulaze. */
export function spojiNapredak(a: Napredak, b: Napredak): Napredak {
  const n = noviNapredak();
  for (const m of POPIS) {
    const t = TEZINE.filter((z) => a.medalje[m.id]?.includes(z) || b.medalje[m.id]?.includes(z));
    if (t.length) n.medalje[m.id] = t;
    const w = Math.max(a.najvisiTalas[m.id] ?? 0, b.najvisiTalas[m.id] ?? 0);
    if (w > 0) n.najvisiTalas[m.id] = w;
    const p = srediPecate(m.id, a.pecati[m.id], b.pecati[m.id]);
    if (p.length) n.pecati[m.id] = p;
  }
  return n;
}

/** Red za bazu (`cuvari_carsije_sync`). */
export interface RedNapretka {
  map_id: string;
  lako: boolean;
  srednje: boolean;
  tesko: boolean;
  talas: number;
  /** Pečati; baza bez kolone `zadaci` ovo polje preskoči i ne vrati, pa pečati ostanu na uređaju. */
  zadaci?: string[];
}

/** Napredak kao redovi za bazu, samo mape na kojima nešto ima. */
export function uRedove(n: Napredak): RedNapretka[] {
  return POPIS.flatMap((m) => {
    const t = n.medalje[m.id] ?? [], talas = Math.min(MAX_TALAS, n.najvisiTalas[m.id] ?? 0), zadaci = n.pecati[m.id] ?? [];
    if (!t.length && !talas && !zadaci.length) return [];
    return [{ map_id: m.id, lako: t.includes('lako'), srednje: t.includes('srednje'), tesko: t.includes('tesko'), talas, zadaci }];
  });
}

/** Napredak iz redova baze; nepoznate mape (iz novije verzije) i neispravni redovi se preskoče. */
export function izRedova(redovi: unknown): Napredak {
  const x = noviNapredak();
  if (!Array.isArray(redovi)) return x;
  for (const r of redovi as Partial<RedNapretka>[]) {
    if (!r || typeof r.map_id !== 'string') continue;
    x.medalje[r.map_id] = TEZINE.filter((t) => r[t] === true);
    if (typeof r.talas === 'number') x.najvisiTalas[r.map_id] = r.talas;
    if (Array.isArray(r.zadaci)) x.pecati[r.map_id] = r.zadaci;
  }
  return procitajNapredak(x);
}

/** Napredak iz sačuvanog JSON-a; sve što ne valja se odbaci. */
export function procitajNapredak(x: unknown): Napredak {
  const n = noviNapredak();
  if (!x || typeof x !== 'object') return n;
  const o = x as Partial<Napredak>;
  for (const m of POPIS) {
    const t = o.medalje?.[m.id];
    if (Array.isArray(t)) { const ok = TEZINE.filter((z) => t.includes(z)); if (ok.length) n.medalje[m.id] = ok; }
    const w = o.najvisiTalas?.[m.id];
    if (typeof w === 'number' && Number.isInteger(w) && w > 0) n.najvisiTalas[m.id] = w;
    const p = o.pecati?.[m.id];
    if (Array.isArray(p)) { const ok = srediPecate(m.id, p); if (ok.length) n.pecati[m.id] = ok; }
  }
  return n;
}
