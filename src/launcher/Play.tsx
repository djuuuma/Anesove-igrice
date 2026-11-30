import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { findGame } from '../games/registry';
import type { GameContext, GameResult } from '../games/types';
import { useAuth } from '../auth/useAuth';
import { fetchPersonalBest, saveScore } from '../lib/scores';
import { getSoundOn } from '../lib/sound';
import { getVibrationOn } from '../lib/vibration';
import { isNewRecord, scoreSaveErrorMessage } from '../lib/scoreUtils';
import { Icon } from './Icon';
import { Toast, type ToastMessage } from './Toast';

const TOAST_MS = 2600;

/** Ključ po slug-u: prelazak na drugu igru = potpuno novo stanje. */
export function Play() {
  const { slug = '' } = useParams();
  return <PlayGame key={slug} slug={slug} />;
}

function PlayGame({ slug }: { slug: string }) {
  const game = findGame(slug);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { status, user } = useAuth();
  const userId = user?.id ?? null;

  // Najsvježije vrijednosti čitamo kroz refove da ne bismo remountali igru.
  const bestRef = useRef<number | null>(null);
  const userIdRef = useRef<string | null>(userId);
  userIdRef.current = userId;

  const [bestLoaded, setBestLoaded] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const showToast = useCallback((text: string, kind: ToastMessage['kind']) => {
    clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), text, kind });
    toastTimer.current = setTimeout(() => setToast(null), TOAST_MS);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  // 1) Učitaj lični rekord prije pokretanja igre (gost / greška → null).
  useEffect(() => {
    if (!game || status === 'loading') return;
    if (!userId) {
      bestRef.current = null;
      setBestLoaded(true);
      return;
    }
    let active = true;
    fetchPersonalBest(userId, game.slug)
      .then(
        (b) => {
          if (active) bestRef.current = b;
        },
        () => {},
      )
      .finally(() => {
        if (active) setBestLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [game, status, userId]);

  // 2) Završena partija → sačuvaj u pozadini, ne blokiraj igru.
  const handleGameOver = useCallback(
    (result: GameResult) => {
      if (!game) return;
      const uid = userIdRef.current;
      if (!uid) return; // gost: ništa se ne čuva
      const previous = bestRef.current;
      const record = isNewRecord(result.score, previous);
      if (record) bestRef.current = Math.round(result.score);
      saveScore(game.slug, result).then(
        () => {
          // Uspješno čuvanje je tiho — igra sama prikazuje rezultat i rekord.
          fetchPersonalBest(uid, game.slug).then(
            (b) => {
              if (b !== null && userIdRef.current === uid) {
                bestRef.current = Math.max(b, bestRef.current ?? 0);
              }
            },
            () => {},
          );
        },
        (err: { message?: string }) => {
          if (record) bestRef.current = previous;
          console.warn('Čuvanje rezultata nije uspjelo:', err);
          showToast(scoreSaveErrorMessage(err), 'error');
        },
      );
    },
    [game, showToast],
  );
  const gameOverRef = useRef(handleGameOver);
  gameOverRef.current = handleGameOver;

  // 3) Pokreni igru jednom po igri (bestScore je snimak u trenutku pokretanja).
  useEffect(() => {
    if (!game || !bestLoaded || !ref.current) return;
    const ctx: GameContext = {
      bestScore: bestRef.current,
      playerId: userIdRef.current,
      soundOn: getSoundOn(),
      vibrationOn: getVibrationOn(),
      onGameOver: (r) => gameOverRef.current(r),
      onExit: () => navigate('/'),
    };
    return game.mount(ref.current, ctx);
  }, [game, bestLoaded, navigate]);

  if (!game) {
    return (
      <main className="home">
        <p>Ta igra ne postoji.</p>
        <Link to="/" className="btn">
          Nazad
        </Link>
      </main>
    );
  }

  return (
    <div className="play">
      <header className="play-bar">
        <Link to="/" className="icon-btn" aria-label="Nazad">
          ←
        </Link>
        <span className="play-title">{game.name}</span>
        {status === 'signedIn' && (
          <Link to={`/${game.slug}/rang-lista`} className="icon-btn" aria-label="Rang-lista">
            <Icon name="trofej" />
          </Link>
        )}
      </header>
      {/* Natpis samo ako učitavanje rekorda potraje — inače odmah kreće uvod igre. */}
      {!bestLoaded && <p className="muted center play-loading">Učitavam…</p>}
      {/* Ovaj element pripada igri — React u njega ništa ne renderuje. */}
      <div ref={ref} className="play-area" />
      <Toast toast={toast} />
    </div>
  );
}
