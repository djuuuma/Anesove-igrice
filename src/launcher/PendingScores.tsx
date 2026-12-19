import { useEffect } from 'react';
import { useAuth } from '../auth/useAuth';
import { posaljiNeposlaneDnevne } from '../lib/dnevniSync';
import { dostignucaUkljucena } from '../lib/dostignuca';
import { posaljiMjere, provjeriZnacke } from '../lib/dostignucaApi';
import { sendPending } from '../lib/pendingSync';

/**
 * Šalje rezultate koji čekaju na telefonu: kad se igrač prijavi (i pri pokretanju), kad se
 * vrati internet i kad se aplikacija vrati u prvi plan. Ništa ne prikazuje.
 * Sa značkama šalje i vrijednosti iz igara koje čekaju, a poslije poslanih rezultata provjeri
 * značke (nove se vide na profilu i tačkicom u zaglavlju). Šalje i rezultate dnevnog izazova
 * koji čekaju (poseban red, `dnevniSync.ts`).
 */
export function PendingScores() {
  const { status, user } = useAuth();
  const userId = status === 'signedIn' ? (user?.id ?? null) : null;

  useEffect(() => {
    if (!userId) return;
    const send = () => {
      void sendPending(userId).then((report) => {
        if (dostignucaUkljucena() && report && report.sent > 0) {
          provjeriZnacke().catch(() => {});
        }
      });
      if (dostignucaUkljucena()) void posaljiMjere(userId);
      void posaljiNeposlaneDnevne(userId);
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') send();
    };
    send();
    window.addEventListener('online', send);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('online', send);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [userId]);

  return null;
}
