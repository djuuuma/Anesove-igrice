/**
 * Napredak na nalogu (migracija 0051, docs/plan-salter-nalog.md §3 i §4). `pravNalog` priča s bazom, a `Cuvar` pazi
 * kad se šalje i čita. Šta uraditi s onim što stigne odlučuje `pokretanje.ts`.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { withTimeout } from '../../../lib/async';
import { dodajNeposlano, oznakaUredjaja, procitajVezu, procitajZapis, upisiPoslano } from '../logic/zapis';
import type { Zavedeno } from '../ugovor';

export interface NaNalogu {
  izdanje: number;
  verzija: number;
  /** Ko je zadnji upisao; prazno kad baza odbije upis (tada je sigurno neko drugi). */
  uredjaj: string;
  zapis: unknown;
  kad: number;
}
export type Odgovor = { sacuvano: true; izdanje: number; kad: number } | ({ sacuvano: false } & NaNalogu);

export interface Nalog {
  procitaj(): Promise<NaNalogu | null>;
  posalji(osnova: number, uredjaj: string, zapis: object): Promise<Odgovor>;
}

/** Red iz baze → `NaNalogu`; nepoznat oblik je greška kao i svaka druga. */
function izReda(x: unknown): NaNalogu {
  const r = (x ?? {}) as Record<string, unknown>;
  if (typeof r.izdanje !== 'number') throw new Error('neočekivan odgovor');
  return {
    izdanje: r.izdanje, verzija: Number(r.verzija) || 0, uredjaj: String(r.uredjaj ?? ''), zapis: r.zapis,
    kad: Date.parse(String(r.updated_at)) || Date.now(),
  };
}

export function pravNalog(sb: SupabaseClient, igrac: string): Nalog {
  /** U drugom jezičku se mogao prijaviti neko drugi, a baza upisuje onome ko je sada prijavljen. */
  const istiIgrac = async () => {
    const { data } = await sb.auth.getSession();
    if (data.session?.user.id !== igrac) throw new Error('prijavljen je drugi igrač');
  };
  return {
    async procitaj() {
      await istiIgrac();
      const { data, error } = await sb.from('salter_karijera').select('izdanje, verzija, uredjaj, zapis, updated_at').maybeSingle();
      if (error) throw error;
      return data ? izReda(data) : null;
    },
    async posalji(p_osnova, p_uredjaj, p_zapis) {
      await istiIgrac();
      const { data, error } = await sb.rpc('salter_sacuvaj', { p_osnova, p_uredjaj, p_zapis });
      if (error) throw error;
      const r = izReda(data);
      return data.sacuvano === true ? { sacuvano: true, izdanje: r.izdanje, kad: r.kad } : { sacuvano: false, ...r };
    },
  };
}

const ROK_MS = 8000;
const RAZMAK_MS = 60_000;
const POSLIJE_VAZNOG_MS = 2000;
/** Poslije ovolikog odsustva se nalog opet pita. */
const ODSUTAN_MS = 60_000;

/** Jedan zahtjev u isto vrijeme, i kad se igra ugasi pa odmah opet otvori. */
let red: Promise<unknown> = Promise.resolve();
function uRed(f: () => Promise<void>): Promise<void> {
  const p = red.then(f);
  red = p.catch((e: unknown) => console.warn('Šalter, nalog:', e));
  return p.catch(() => {});
}

export interface UlazCuvara {
  igrac: string | null;
  nalog: Nalog;
  /** Stiglo je stanje s naloga (null = nema ga). `igrano` = kad je na ovom uređaju igrano prije pitanja (ms). */
  primi(n: NaNalogu | null, igrano: number): void;
  /** Red o zavođenju u Albumu se možda promijenio. */
  javi(): void;
}

export class Cuvar {
  /** Ništa se ne šalje: pita se koji spis ostaje, ili se na uređaj ne može upisivati. */
  stoji = false;
  /** Na nalogu je zapis novije igre. */
  zastario = false;
  /** Odgovor je stigao dok je aplikacija bila skrivena, pa se pri povratku pita ponovo. */
  propusteno = false;
  private odSlanja = 0;
  private sat = 0;
  private naRedu = false;
  private neuspjelo = false;
  private skrivenOd = 0;
  private ugasen = false;

  constructor(private u: UlazCuvara) {
    window.addEventListener('online', this.online);
  }

  private get miruje(): boolean {
    return this.stoji || this.zastario;
  }

  /** Zove se uz čuvanje na uređaju, svakih 10 s igre. */
  otkucaj(ms: number, promijenjeno: boolean): void {
    if (promijenjeno) dodajNeposlano(this.u.igrac, ms);
    this.odSlanja += ms;
    if (this.odSlanja < RAZMAK_MS) return;
    this.odSlanja = 0;
    this.ponovi();
  }

  /** Pečat za uspjeh, štela, premještaj, saglasnost, novi mandat, penzija. */
  vazno(): void {
    dodajNeposlano(this.u.igrac, 0, 1);
    this.sat ||= window.setTimeout(() => this.posalji(), POSLIJE_VAZNOG_MS);
  }

  skriven(): void {
    this.skrivenOd = Date.now();
    this.posalji();
  }

  /** Prije nego što igra obračuna odsutnost, da se zna kad je stvarno zadnji put igrano. */
  vidljiv(): void {
    if (this.propusteno || Date.now() - this.skrivenOd > ODSUTAN_MS) void this.pitaj();
    this.propusteno = false;
  }

  /** Zadnje slanje se dovrši i poslije gašenja; ono što stigne više ne dira igru. */
  ugasi(): void {
    this.posalji();
    this.ugasen = true;
    window.clearTimeout(this.sat);
    window.removeEventListener('online', this.online);
  }

  zavedeno(): Zavedeno {
    if (this.zastario) return 'osvjezi';
    const v = procitajVezu(this.u.igrac);
    if (this.neuspjelo && (!v?.kad || v.neposlanoMs || v.vazno)) return 'ceka';
    return v?.kad || null;
  }

  private online = () => {
    if (this.neuspjelo && document.visibilityState !== 'hidden') void this.pitaj();
  };

  /** Poslije neuspjeha se prvo pita šta je na nalogu, pa odluka pošalje ono što fali. */
  private ponovi(): void {
    if (this.neuspjelo) void this.pitaj();
    else this.posalji();
  }

  /** Riješi se i kad nalog ne odgovori. */
  pitaj(): Promise<void> {
    const igrano = Number(procitajZapis(this.u.igrac)?.vrijeme) || Date.now();
    return uRed(async () => {
      if (this.ugasen || this.miruje) return;
      const n = await this.zahtjev(() => this.u.nalog.procitaj());
      if (this.ugasen) return;
      if (n !== undefined) this.u.primi(n, igrano);
      this.u.javi();
    });
  }

  posalji(): void {
    window.clearTimeout(this.sat);
    this.sat = 0;
    if (this.naRedu || this.miruje) return;
    this.naRedu = true;
    this.odSlanja = 0;
    const { igrac, nalog } = this.u;
    void uRed(async () => {
      this.naRedu = false;
      const v = procitajVezu(igrac);
      const zapis = procitajZapis(igrac);
      if (this.miruje || !v || zapis?.pocela !== true || (v.osnova && !v.neposlanoMs && !v.vazno)) return;
      const o = await this.zahtjev(() => nalog.posalji(v.osnova, oznakaUredjaja(), zapis));
      if (o?.sacuvano) upisiPoslano(igrac, v, o.izdanje, o.kad);
      if (this.ugasen) return;
      if (o?.sacuvano === false) this.u.primi(o, Number(zapis.vrijeme) || Date.now());
      this.u.javi();
    });
  }

  private async zahtjev<T>(f: () => Promise<T>): Promise<T | undefined> {
    try {
      if (!navigator.onLine) throw new Error('nema interneta');
      const x = await withTimeout(f(), ROK_MS);
      this.neuspjelo = false;
      return x;
    } catch (e) {
      console.warn('Šalter, nalog:', e);
      this.neuspjelo = true;
      return undefined;
    }
  }
}
