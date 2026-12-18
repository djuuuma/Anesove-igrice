/**
 * Veza s bazom za dvoboj: RPC pozivi (sve izmjene) + Realtime (izmjene uživo i prisustvo).
 */
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { withTimeout } from '../../../lib/async';
import type { RpnItem } from '../logic/broj';
import { parseDuel, type Duel } from '../logic/duel';

const TIMEOUT_MS = 8000;

export interface DuelSnapshot {
  duel: Duel;
  /** Razlika sat servera − lokalni sat (ms). */
  clockOffset: number;
}

export class DuelApi {
  constructor(private readonly sb: SupabaseClient) {}

  private async call(fn: string, args?: Record<string, unknown>): Promise<DuelSnapshot | null> {
    const t0 = Date.now();
    const { data, error } = await withTimeout(this.sb.rpc(fn, args), TIMEOUT_MS);
    const t1 = Date.now();
    if (error) throw error;
    if (data === null || data === undefined) return null;
    const raw = data as { duel?: unknown; now?: unknown };
    const duel = parseDuel(raw.duel);
    if (!duel) throw new Error('bad_response');
    const serverNow = typeof raw.now === 'string' ? Date.parse(raw.now) : NaN;
    const clockOffset = Number.isFinite(serverNow) ? serverNow - (t0 + t1) / 2 : 0;
    return { duel, clockOffset };
  }

  private async must(fn: string, args?: Record<string, unknown>): Promise<DuelSnapshot> {
    const s = await this.call(fn, args);
    if (!s) throw new Error('bad_response');
    return s;
  }

  myActive() {
    return this.call('duel_my_active');
  }
  create() {
    return this.must('duel_create');
  }
  join(code: string) {
    return this.must('duel_join', { p_code: code });
  }
  sync(id: string) {
    return this.must('duel_sync', { p_id: id });
  }
  generate(id: string) {
    return this.must('duel_generate', { p_id: id });
  }
  ready(id: string) {
    return this.must('duel_ready', { p_id: id });
  }
  submitBroj(id: string, stage: number, rpn: RpnItem[] | null) {
    return this.must('duel_submit', { p_id: id, p_stage: stage, p_answer: { rpn } });
  }
  /** Slagalica: indeksi izabranih pločica (null = ništa / neispravno). */
  submitRijec(id: string, stage: number, idx: number[] | null) {
    return this.must('duel_submit', { p_id: id, p_stage: stage, p_answer: { idx } });
  }
  /**
   * Parovi: potez igrača na redu — desni pojam `right` za tekući lijevi pojam.
   * `move` = stage_data.move koji je klijent vidio (server odbaci zastario potez).
   */
  pickPair(id: string, stage: number, move: number, right: number) {
    return this.must('duel_parovi_pick', { p_id: id, p_stage: stage, p_move: move, p_right: right });
  }
  /** Asocijacije: otvori polje 0..15 (`move` = stage_data.move koji je klijent vidio). */
  asocOpen(id: string, stage: number, move: number, field: number) {
    return this.must('duel_asoc_open', { p_id: id, p_stage: stage, p_move: move, p_field: field });
  }
  /** Asocijacije: pogađaj kolonu 0..3 ili konačno rješenje (4). */
  asocGuess(id: string, stage: number, move: number, target: number, text: string) {
    return this.must('duel_asoc_guess', { p_id: id, p_stage: stage, p_move: move, p_target: target, p_text: text });
  }
  /** Asocijacije: „Dalje“ — kraj poteza. */
  asocPass(id: string, stage: number, move: number) {
    return this.must('duel_asoc_pass', { p_id: id, p_stage: stage, p_move: move });
  }
  /**
   * Ko ne zna, ne zna: odgovor na pitanje `q` (stage_data.q koji je klijent vidio);
   * `choice` 0..3 ili −1 („Ne znam“). Zastario / dupli odgovor server samo ignoriše.
   */
  kvizAnswer(id: string, stage: number, q: number, choice: number) {
    return this.must('duel_kviz_answer', { p_id: id, p_stage: stage, p_q: q, p_choice: choice });
  }
  /** Skocko: jedan pokušaj (4 znaka 0..5). */
  skockoGuess(id: string, stage: number, combo: number[]) {
    return this.must('duel_skocko_guess', { p_id: id, p_stage: stage, p_combo: combo });
  }
  /** Slagalica: da li riječ postoji u rječniku (za oznaku dok igrač slaže). */
  async checkWord(word: string): Promise<boolean> {
    const { data, error } = await withTimeout(this.sb.rpc('slagalica_check', { p_word: word }), TIMEOUT_MS);
    if (error) throw error;
    return data === true;
  }
  leave(id: string) {
    return this.must('duel_leave', { p_id: id });
  }
  /** Revanš završene partije: uđi u protivnikovu sobu za revanš ili napravi svoju (0044). */
  revans(id: string) {
    return this.must('duel_revans', { p_id: id });
  }

  /**
   * Slušaj izmjene partije i prisustvo protivnika.
   * Vraća funkciju za odjavu.
   */
  watch(
    duelId: string,
    userId: string,
    handlers: {
      onDuel(d: Duel): void;
      onPresence(onlineUserIds: Set<string>): void;
      onStatus(ok: boolean): void;
    },
  ): () => void {
    const channel: RealtimeChannel = this.sb.channel(`duel:${duelId}`, {
      config: { presence: { key: userId } },
    });
    channel
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'duels', filter: `id=eq.${duelId}` },
        (payload) => {
          const d = parseDuel(payload.new);
          if (d) handlers.onDuel(d);
        },
      )
      .on('presence', { event: 'sync' }, () => {
        handlers.onPresence(new Set(Object.keys(channel.presenceState())));
      })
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

/** Greška u postavci baze (seed, migracija): igraču kratko, detalji u konzoli. */
function unavailable(err: unknown): string {
  console.error('Dvoboj nije dostupan (provjeri migracije i seed podatke):', err);
  return 'Igra trenutno nije dostupna. Pokušaj kasnije.';
}

/** Greške iz baze → poruke na bosanskom. */
export function duelErrorMessage(err: unknown): string {
  const msg = (err as { message?: string } | null)?.message ?? String(err);
  if (msg.includes('duel_not_found') || msg.includes('grupa_not_found')) return 'Nema sobe s tim kodom (ili je već počela).';
  if (msg.includes('grupa_full')) return 'Soba je puna (najviše 6 igrača).';
  if (msg.includes('not_owner')) return 'Partiju pokreće onaj ko je napravio sobu.';
  if (msg.includes('not_enough_players')) return 'Treba bar 2 igrača.';
  if (msg.includes('not_all_ready')) return 'Čeka se da svi budu spremni.';
  if (msg.includes('own_duel')) return 'To je tvoja soba — kod pošalji protivniku.';
  if (msg.includes('revans_closed')) return 'Revanš više nije moguć.';
  if (msg.includes('round_closed')) return 'Runda je već završila.';
  if (msg.includes('not_host')) return 'Čeka se domaćin runde.';
  if (msg.includes('not_your_turn')) return 'Sad nije tvoj red.';
  if (msg.includes('too_early')) return 'Sačekaj, runda još nije počela.';
  if (msg.includes('invalid_answer')) return 'Taj potez nije dozvoljen.';
  if (msg.includes('must_open')) return 'Prvo otvori jedno polje.';
  if (msg.includes('no_sets')) return unavailable(err);
  if (msg.includes('no_pairs')) return unavailable(err);
  if (msg.includes('not_signed_in')) return 'Za dvoboj moraš biti prijavljen.';
  if (msg.includes('timeout') || msg.includes('Failed to fetch') || msg.includes('NetworkError')) {
    return 'Nema veze sa serverom. Provjeri internet.';
  }
  if (msg.includes('Could not find the function') || msg.includes('PGRST202')) {
    return unavailable(err);
  }
  return 'Nešto nije u redu. Pokušaj ponovo.';
}
