import { useEffect } from 'react';
import { useAuth } from '../auth/useAuth';
import { sendPending } from '../lib/pendingSync';

/**
 * Šalje rezultate koji čekaju na telefonu: kad se igrač prijavi (i pri pokretanju), kad se
 * vrati internet i kad se aplikacija vrati u prvi plan. Ništa ne prikazuje.
 */
export function PendingScores() {
  const { status, user } = useAuth();
  const userId = status === 'signedIn' ? (user?.id ?? null) : null;

  useEffect(() => {
    if (!userId) return;
    const send = () => void sendPending(userId);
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
