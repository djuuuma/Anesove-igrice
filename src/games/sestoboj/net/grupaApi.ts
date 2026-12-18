/**
 * Veza s bazom za grupnu igru (2–6 igrača): RPC pozivi (sve izmjene) + Realtime (izmjene uživo
 * i prisustvo). Isti obrazac kao DuelApi; RPC-ovi su u 0029_sestoboj_grupe.sql
 * (kviz: 0030_sestoboj_grupa_kviz.sql, Skocko i grupa_moje: 0032_sestoboj_grupa_skocko.sql,
 * Parovi: 0034_sestoboj_grupa_parovi.sql, Asocijacije: 0036_sestoboj_grupa_asocijacije.sql,
 * revanš: 0044_sestoboj_revans.sql).
 */
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { withTimeout } from '../../../lib/async';
import type { RpnItem } from '../logic/broj';
import { parseGrupa, type Grupa } from '../logic/grupa';

const TIMEOUT_MS = 8000;

export interface GrupaSnapshot {
  grupa: Grupa;
  /** Razlika sat servera − lokalni sat (ms). */
  clockOffset: number;
  /**
   * Moj odgovor u trenutnoj rundi (sirovo iz baze), samo iz grupa_skocko_guess /
   * grupa_parovi_pick / grupa_moje: Skocko {guesses}, Parovi {picks}. Undefined = RPC ga ne
   * vraća; null = još nemam odgovor.
   */
  moje?: unknown;
}

/** Ono što ekran grupne igre koristi (pravi server ili razvojni simulator). */
export interface GrupaBackend {
  myActive(): Promise<GrupaSnapshot | null>;
  create(): Promise<GrupaSnapshot>;
  join(code: string): Promise<GrupaSnapshot>;
  ready(id: string, ready: boolean): Promise<GrupaSnapshot>;
  start(id: string): Promise<GrupaSnapshot>;
  sync(id: string): Promise<GrupaSnapshot>;
  leave(id: string): Promise<GrupaSnapshot>;
  submitRijec(id: string, stage: number, idx: number[] | null): Promise<GrupaSnapshot>;
  submitBroj(id: string, stage: number, rpn: RpnItem[] | null): Promise<GrupaSnapshot>;
  /** Kviz: odgovor na pitanje q (0..3 ili −1 = „Ne znam“). */
  kvizAnswer(id: string, stage: number, q: number, choice: number): Promise<GrupaSnapshot>;
  /** Skocko: pokušaj na mojoj tabli (4 znaka 0..5); vraća i `moje`. */
  skockoGuess(id: string, stage: number, combo: number[]): Promise<GrupaSnapshot>;
  /** Parovi: za lijevi pojam `l` (moj sljedeći) biram desni `r`; vraća i `moje`. */
  paroviPick(id: string, stage: number, l: number, r: number): Promise<GrupaSnapshot>;
  /** Asocijacije: otvori polje 0..15. `move` = stage_data.move koji sam vidio (zastario potez se ignoriše). */
  asocOpen(id: string, stage: number, move: number, field: number): Promise<GrupaSnapshot>;
  /** Asocijacije: pogađaj kolonu 0..3 ili konačno (4). */
  asocGuess(id: string, stage: number, move: number, target: number, text: string): Promise<GrupaSnapshot>;
  /** Asocijacije: „Dalje“ (kraj poteza). */
  asocPass(id: string, stage: number, move: number): Promise<GrupaSnapshot>;
  /** Stanje + moj odgovor u trenutnoj rundi (`moje`), npr. tabla Skocka/Parova poslije ponovnog ulaska. */
  moje(id: string): Promise<GrupaSnapshot>;
  /** Revanš završene partije `id`: uđi u sobu za revanš (spreman) ili napravi novu (0044). */
  revans(id: string): Promise<GrupaSnapshot>;
  checkWord(word: string): Promise<boolean>;
  watch(
    id: string,
    userId: string,
    handlers: { onGrupa(g: Grupa): void; onPresence(ids: Set<string>): void; onStatus(ok: boolean): void },
  ): () => void;
}

export class GrupaApi implements GrupaBackend {
  constructor(private readonly sb: SupabaseClient) {}

  private async call(fn: string, args?: Record<string, unknown>): Promise<GrupaSnapshot | null> {
    const t0 = Date.now();
    const { data, error } = await withTimeout(this.sb.rpc(fn, args), TIMEOUT_MS);
    const t1 = Date.now();
    if (error) throw error;
    if (data === null || data === undefined) return null;
    const raw = data as { grupa?: unknown; now?: unknown; moje?: unknown };
    const grupa = parseGrupa(raw.grupa);
    if (!grupa) throw new Error('bad_response');
    const serverNow = typeof raw.now === 'string' ? Date.parse(raw.now) : NaN;
    const clockOffset = Number.isFinite(serverNow) ? serverNow - (t0 + t1) / 2 : 0;
    return 'moje' in raw ? { grupa, clockOffset, moje: raw.moje } : { grupa, clockOffset };
  }

  private async must(fn: string, args?: Record<string, unknown>): Promise<GrupaSnapshot> {
    const s = await this.call(fn, args);
    if (!s) throw new Error('bad_response');
    return s;
  }

  myActive() {
    return this.call('grupa_my_active');
  }
  create() {
    return this.must('grupa_create');
  }
  join(code: string) {
    return this.must('grupa_join', { p_code: code });
  }
  ready(id: string, ready: boolean) {
    return this.must('grupa_ready', { p_id: id, p_ready: ready });
  }
  start(id: string) {
    return this.must('grupa_start', { p_id: id });
  }
  sync(id: string) {
    return this.must('grupa_sync', { p_id: id });
  }
  leave(id: string) {
    return this.must('grupa_leave', { p_id: id });
  }
  submitRijec(id: string, stage: number, idx: number[] | null) {
    return this.must('grupa_submit', { p_id: id, p_stage: stage, p_answer: { idx } });
  }
  submitBroj(id: string, stage: number, rpn: RpnItem[] | null) {
    return this.must('grupa_submit', { p_id: id, p_stage: stage, p_answer: { rpn } });
  }
  kvizAnswer(id: string, stage: number, q: number, choice: number) {
    return this.must('grupa_kviz_answer', { p_id: id, p_stage: stage, p_q: q, p_choice: choice });
  }
  skockoGuess(id: string, stage: number, combo: number[]) {
    return this.must('grupa_skocko_guess', { p_id: id, p_stage: stage, p_combo: combo });
  }
  paroviPick(id: string, stage: number, l: number, r: number) {
    return this.must('grupa_parovi_pick', { p_id: id, p_stage: stage, p_l: l, p_right: r });
  }
  asocOpen(id: string, stage: number, move: number, field: number) {
    return this.must('grupa_asoc_open', { p_id: id, p_stage: stage, p_move: move, p_field: field });
  }
  asocGuess(id: string, stage: number, move: number, target: number, text: string) {
    return this.must('grupa_asoc_guess', { p_id: id, p_stage: stage, p_move: move, p_target: target, p_text: text });
  }
  asocPass(id: string, stage: number, move: number) {
    return this.must('grupa_asoc_pass', { p_id: id, p_stage: stage, p_move: move });
  }
  moje(id: string) {
    return this.must('grupa_moje', { p_id: id });
  }
  revans(id: string) {
    return this.must('grupa_revans', { p_id: id });
  }
  async checkWord(word: string): Promise<boolean> {
    const { data, error } = await withTimeout(this.sb.rpc('slagalica_check', { p_word: word }), TIMEOUT_MS);
    if (error) throw error;
    return data === true;
  }

  watch(
    id: string,
    userId: string,
    handlers: { onGrupa(g: Grupa): void; onPresence(ids: Set<string>): void; onStatus(ok: boolean): void },
  ): () => void {
    const channel: RealtimeChannel = this.sb.channel(`grupa:${id}`, { config: { presence: { key: userId } } });
    channel
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'grupe', filter: `id=eq.${id}` }, (payload) => {
        const g = parseGrupa(payload.new);
        if (g) handlers.onGrupa(g);
      })
      .on('presence', { event: 'sync' }, () => handlers.onPresence(new Set(Object.keys(channel.presenceState()))))
      .subscribe((status) => {
        const ok = status === 'SUBSCRIBED';
        handlers.onStatus(ok);
        if (ok) void channel.track({ at: Date.now() });
      });
    return () => {
      void this.sb.removeChannel(channel);
    };
  }
}
