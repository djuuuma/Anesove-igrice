/** Pozivi bazi za igru uživo (migracija 0057) i javljanje izmjena. Svaki poziv vrati sobu i nove upise. */
import type { SupabaseClient } from '@supabase/supabase-js';
import { withTimeout } from '../../../lib/async';
import { KUTIJE } from '../logic/stanje';
import { tablaPo, type Strana } from '../logic/table';
import { jeIgrac, VERZIJA_PRAVILA, type Mjesto, type Odgovoreno, type Sazetak, type Soba, type Upis } from '../logic/uzivo';

const CEKAJ_MS = 8000;

export interface SobaUzivo extends Soba {
  id: string;
  kod: string;
  status: 'ceka' | 'igra' | 'gotova' | 'prekinuta';
  vlasnik: string;
}
export interface Paket { soba: SobaUzivo; upisi: Upis[] }

type Red = Record<string, unknown>;
const red = (x: unknown): Red => (x && typeof x === 'object' ? (x as Red) : {});

function mjesto(x: unknown): Mjesto {
  const m = red(x);
  if (m.racunar === true) return { racunar: true };
  // ime se ispisuje u HTML
  return typeof m.id === 'string' ? { id: m.id, ime: String(m.ime).replace(/\W/g, '') || 'igrač' } : null;
}
/** Soba iz odgovora ili iz javljene izmjene; greška ako je pravila ovog telefona ne mogu odigrati. */
export function procitajSobu(x: unknown): SobaUzivo {
  const s = red(x), status = (['ceka', 'igra', 'gotova', 'prekinuta'] as const).find((v) => v === s.status), mjesta = Array.isArray(s.mjesta) ? s.mjesta.map(mjesto) : [];
  const kutija = KUTIJE.find((k) => k === s.kutija), tabla = String(s.tabla);
  if (s.verzija !== VERZIJA_PRAVILA) throw new Error('nlj_verzija');
  if (!status || kutija === undefined || !tablaPo(tabla) || mjesta.length !== 4 || !jeIgrac(mjesta[3]) || (s.cilj !== 2 && s.cilj !== 4)) throw new Error('los_odgovor');
  return { id: String(s.id), kod: String(s.kod), status, vlasnik: String(s.vlasnik), tabla, cilj: s.cilj, kutija, seed: Number(s.seed), mjesta };
}
export function procitajUpis(x: unknown): Upis {
  const u = red(x);
  return { n: Number(u.n), strana: typeof u.strana === 'number' ? (u.strana as Strana) : null, sta: (u.sta ?? null) as Upis['sta'], rng: Number(u.rng) };
}

export class Api {
  constructor(private readonly sb: SupabaseClient) {}

  private async zovi(fn: string, args?: Red): Promise<unknown> {
    const { data, error } = await withTimeout(this.sb.rpc(fn, args), CEKAJ_MS);
    if (error) throw error;
    return data;
  }
  private async paket(fn: string, args: Red): Promise<Paket> {
    const o = red(await this.zovi(fn, args));
    return { soba: procitajSobu(o.soba), upisi: (Array.isArray(o.upisi) ? o.upisi : []).map(procitajUpis) };
  }

  napravi(p: Pick<Soba, 'tabla' | 'cilj' | 'kutija'>) { return this.paket('nlj_napravi', { p_verzija: VERZIJA_PRAVILA, p_tabla: p.tabla, p_cilj: p.cilj, p_kutija: p.kutija }); }
  udji(kod: string) { return this.paket('nlj_udji', { p_kod: kod, p_verzija: VERZIJA_PRAVILA }); }
  racunar(id: string, strana: Strana, ima: boolean) { return this.paket('nlj_racunar', { p_id: id, p_strana: strana, p_ima: ima }); }
  pocni(id: string) { return this.paket('nlj_pocni', { p_id: id }); }
  opet(id: string) { return this.paket('nlj_opet', { p_id: id }); }
  stanje(id: string, od: number) { return this.paket('nlj_stanje', { p_id: id, p_od: od }); }
  potez(id: string, n: number, sta: Odgovoreno) { return this.paket('nlj_potez', { p_id: id, p_n: n, p_sta: sta }); }
  istek(id: string, n: number) { return this.paket('nlj_istek', { p_id: id, p_n: n }); }
  vrati(id: string, od: number) { return this.paket('nlj_vrati', { p_id: id, p_od: od }); }
  async izadji(id: string) { await this.zovi('nlj_izadji', { p_id: id }); }
  async kraj(id: string, s: Sazetak) { await this.zovi('nlj_kraj', { p_id: id, p_sazetak: s }); }
  /** Zadnja soba ili partija koja još traje. */
  async moja(): Promise<Paket | null> {
    const o = await this.zovi('nlj_moja');
    return o ? { soba: procitajSobu(red(o).soba), upisi: (red(o).upisi as unknown[]).map(procitajUpis) } : null;
  }

  /** Javljanje izmjena; `veza(true)` svaki put kad se (ponovo) uspostavi. Vraća odjavu. */
  slusaj(id: string, na: { soba: (x: unknown) => void; upis: (x: unknown) => void; veza: (ima: boolean) => void }): () => void {
    const kanal = this.sb.channel(`nlj:${id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'nlj_potezi', filter: `partija=eq.${id}` }, (p) => na.upis(p.new))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'nlj_partije', filter: `id=eq.${id}` }, (p) => na.soba(p.new))
      .subscribe((s) => na.veza(s === 'SUBSCRIBED'));
    return () => void this.sb.removeChannel(kanal);
  }
}

const PORUKE: readonly (readonly [string, string])[] = [
  ['nlj_nema_sobe', 'Nema sobe s tim kodom ili je partija već počela.'],
  ['nlj_puna', 'Soba je puna.'],
  ['nlj_verzija', 'Nemate svi istu verziju igre. Zatvorite aplikaciju i otvorite je ponovo.'],
  ['nlj_malo_igraca', 'Treba bar još neko.'],
  ['not_signed_in', 'Za igru uživo treba prijava.'],
  ['timeout', 'Nema veze sa serverom. Provjeri internet.'],
  ['Failed to fetch', 'Nema veze sa serverom. Provjeri internet.'],
  ['NetworkError', 'Nema veze sa serverom. Provjeri internet.'],
  ['Load failed', 'Nema veze sa serverom. Provjeri internet.'],
];
export const tekstGreske = (e: unknown) => String((e as { message?: string } | null)?.message ?? e);
export function poruka(e: unknown): string {
  const t = tekstGreske(e), p = PORUKE.find(([k]) => t.includes(k));
  if (p) return p[1];
  console.warn('Ne ljuti se, uživo:', e);
  return 'Nešto nije u redu. Probaj ponovo.';
}
