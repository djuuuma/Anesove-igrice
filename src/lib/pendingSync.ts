import { sendPendingScores, type SendReport } from './pendingScores';
import { saveScore, scoreAlreadySaved } from './scores';
import { supabase } from './supabase';

/** Poslije ograničenja baze (10 rezultata u minuti) ili punog kruga: sljedeći pokušaj za ovoliko. */
const RETRY_MS = 65_000;

const running = new Map<string, Promise<SendReport | null>>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();

/**
 * Isti red ne šalju dvije kartice preglednika u isto vrijeme (Web Locks, gdje postoje).
 * Ako red već šalje druga kartica, ova preskače (null).
 */
function withLock(name: string, fn: () => Promise<SendReport>): Promise<SendReport | null> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
  if (!locks?.request) return fn();
  return locks.request(name, { ifAvailable: true }, (lock) => (lock ? fn() : null));
}

/**
 * Pošalji rezultate koji čekaju na telefonu (pri pokretanju, na `online`, kad se aplikacija
 * vrati u prvi plan i poslije uspješnog čuvanja). Nikad ne baca grešku.
 */
export function sendPending(userId: string): Promise<SendReport | null> {
  const current = running.get(userId);
  if (current) return current;
  clearTimeout(timers.get(userId));
  timers.delete(userId);
  const job = withLock(`igrice.neposlano.${userId}`, async () => {
    // Red šalje samo njegov igrač (npr. ne poslije odjave): baza upisuje rezultat prijavljenom.
    const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
    if (data.session?.user.id !== userId) return { sent: 0, dropped: 0, left: 0, stoppedBy: null };
    return sendPendingScores(userId, {
      send: (item) => saveScore(item.gameId, { score: item.score, durationMs: item.durationMs }),
      alreadySaved: scoreAlreadySaved,
    });
  })
    .then(
      (report) => {
        if (report && report.left > 0 && (report.stoppedBy === 'rate_limited' || report.stoppedBy === 'batch')) {
          sendPendingLater(userId);
        }
        return report;
      },
      (err: unknown) => {
        console.warn('Slanje rezultata na čekanju nije uspjelo:', err);
        return null;
      },
    )
    .finally(() => running.delete(userId));
  running.set(userId, job);
  return job;
}

/** Pokušaj ponovo za nešto više od minute (npr. poslije `rate_limited`). */
export function sendPendingLater(userId: string): void {
  clearTimeout(timers.get(userId));
  timers.set(userId, setTimeout(() => void sendPending(userId), RETRY_MS));
}
