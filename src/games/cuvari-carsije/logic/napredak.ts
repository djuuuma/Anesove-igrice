/**
 * Napredak igrača (plan §8–9): medalje po mapi i težini, otključane mape i tornjevi, najveći
 * talas po mapi. Čista logika; čuvanje na uređaju je u `view/cuvanje.ts`, a na nalogu u
 * `net/nalog.ts` (migracija 0040).
 */
import { POPIS } from '../maps/popis';
import { MAX_TALAS } from './bodovi';
import { TEZINE, VRSTE_TORNJEVA, type Tezina, type VrstaTornja } from './types';

/** Tornjevi otključani od početka. */
export const POCETNI_TORNJEVI: readonly VrstaTornja[] = ['cevabdzija', 'nana', 'golubar'];

/** Prva pobjeda na mapi (bilo koja težina) otključava ovaj toranj. */
export const OTKLJUCAVA: Readonly<Record<string, VrstaTornja>> = { bascarsija: 'sebilj', ferhadija: 'suvenirnica' };

export interface Napredak {
  verzija: 1;
  /** Pobijeđene težine po mapi (svaka je jedna medalja). */
  medalje: Record<string, Tezina[]>;
  /** Najveći preživljeni talas po mapi (bilo koja težina, i Slobodna igra). */
  najvisiTalas: Record<string, number>;
}

export const noviNapredak = (): Napredak => ({ verzija: 1, medalje: {}, najvisiTalas: {} });

export const pobijedjena = (n: Napredak, mapa: string) => (n.medalje[mapa]?.length ?? 0) > 0;

/** Sljedeća mapa se otvara kad se prethodna pobijedi na bilo kojoj težini. */
export function mapaOtkljucana(n: Napredak, mapa: string): boolean {
  const i = POPIS.findIndex((m) => m.id === mapa);
  return i === 0 || (i > 0 && pobijedjena(n, POPIS[i - 1].id));
}

/** Koju mapu treba pobijediti da se otvori ova (ili null ako je otvorena od početka). */
export function trebaZaMapu(mapa: string): string | null {
  const i = POPIS.findIndex((m) => m.id === mapa);
  return i > 0 ? POPIS[i - 1].id : null;
}

/** Na kojoj se mapi otključava toranj (null ako je otključan od početka). */
export function trebaZaToranj(v: VrstaTornja): string | null {
  return Object.entries(OTKLJUCAVA).find(([, t]) => t === v)?.[0] ?? null;
}

/** Otključani tornjevi, redom kao u traci. */
export function dostupniTornjevi(n: Napredak): VrstaTornja[] {
  return VRSTE_TORNJEVA.filter((v) => { const m = trebaZaToranj(v); return m === null || pobijedjena(n, m); });
}

/** Najmanje tornjeva s kojima igrač prvi put dođe na mapu (pobijedio je samo mape prije nje). */
export function tornjeviPrviPut(mapa: string): VrstaTornja[] {
  const n = noviNapredak();
  for (const m of POPIS) { if (m.id === mapa) break; n.medalje[m.id] = ['lako']; }
  return dostupniTornjevi(n);
}

export interface Novo {
  /** Prva medalja za ovu težinu na ovoj mapi. */
  medalja: boolean;
  /** Mape i tornjevi koji su se upravo otvorili. */
  mape: string[];
  tornjevi: VrstaTornja[];
}

/** Upiši pobjedu; vraća novi napredak i šta se upravo otključalo. Ne mijenja ulaz. */
export function upisiPobjedu(n: Napredak, mapa: string, tezina: Tezina): { napredak: Napredak; novo: Novo } {
  const imala = n.medalje[mapa] ?? [];
  const medalja = !imala.includes(tezina);
  const napredak: Napredak = {
    ...n,
    medalje: { ...n.medalje, [mapa]: medalja ? TEZINE.filter((t) => t === tezina || imala.includes(t)) : imala },
  };
  const mape = POPIS.filter((m) => !mapaOtkljucana(n, m.id) && mapaOtkljucana(napredak, m.id)).map((m) => m.id);
  const prije = dostupniTornjevi(n);
  const tornjevi = dostupniTornjevi(napredak).filter((v) => !prije.includes(v));
  return { napredak, novo: { medalja, mape, tornjevi } };
}

/** Upiši preživljen talas (pamti se najveći). Ne mijenja ulaz. */
export function upisiTalas(n: Napredak, mapa: string, talas: number): Napredak {
  if (talas <= (n.najvisiTalas[mapa] ?? 0)) return n;
  return { ...n, najvisiTalas: { ...n.najvisiTalas, [mapa]: talas } };
}

export const brojMedalja = (n: Napredak) => Object.values(n.medalje).reduce((s, t) => s + t.length, 0);

/** Najveći preživljen talas na bilo kojoj mapi. */
export const najvisiTalas = (n: Napredak) => Math.min(MAX_TALAS, Math.max(0, ...Object.values(n.najvisiTalas)));

/** Bodovi za rang-listu i lični rekord (plan §9): medalje × 1000 + najveći talas na bilo kojoj mapi. */
export const bodovi = (n: Napredak) => brojMedalja(n) * 1000 + najvisiTalas(n);

/** Spoji dva napretka (npr. s uređaja i s naloga): sve medalje iz oba, veći talas. Ne mijenja ulaze. */
export function spojiNapredak(a: Napredak, b: Napredak): Napredak {
  const n = noviNapredak();
  for (const m of POPIS) {
    const t = TEZINE.filter((z) => a.medalje[m.id]?.includes(z) || b.medalje[m.id]?.includes(z));
    if (t.length) n.medalje[m.id] = t;
    const w = Math.max(a.najvisiTalas[m.id] ?? 0, b.najvisiTalas[m.id] ?? 0);
    if (w > 0) n.najvisiTalas[m.id] = w;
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
}

/** Napredak kao redovi za bazu, samo mape na kojima nešto ima. */
export function uRedove(n: Napredak): RedNapretka[] {
  return POPIS.flatMap((m) => {
    const t = n.medalje[m.id] ?? [], talas = Math.min(MAX_TALAS, n.najvisiTalas[m.id] ?? 0);
    if (!t.length && !talas) return [];
    return [{ map_id: m.id, lako: t.includes('lako'), srednje: t.includes('srednje'), tesko: t.includes('tesko'), talas }];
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
  }
  return n;
}
