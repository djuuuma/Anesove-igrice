import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { returnPath } from './returnPath';

/** Neprijavljene šalje na /prijava. Ako Supabase nije podešen, pušta gosta. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <main className="home center">
        <p className="muted">Učitavam…</p>
      </main>
    );
  }
  if (status === 'signedOut') {
    // Pamti i upit (npr. ?kod=ABCD), da se poslije prijave otvori ista adresa.
    return <Navigate to="/prijava" replace state={{ from: returnPath(location) }} />;
  }
  return <>{children}</>;
}
