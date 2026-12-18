import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { findGame } from '../games/registry';
import type { GameContext, GameResult } from '../games/types';
import { useAuth } from '../auth/useAuth';
import { leaderboardPath, resolveScoreId, scoreIds } from '../lib/gameModes';
import { isRateLimited, isRetryable, mightBeSaved, queueScore } from '../lib/pendingScores';
import { sendPending, sendPendingLater } from '../lib/pendingSync';
import { fetchPersonalBest, fetchPersonalBests, saveScore } from '../lib/scores';
import { getSoundOn } from '../lib/sound';
import { getVibrationOn } from '../lib/vibration';
import { isNewRecord, scoreQueuedMessage, scoreSaveErrorMessage } from '../lib/scoreUtils';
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
  // Rekordi su po ID-u rezultata (slug ili mod).
  const bestsRef = useRef<Record<string, number>>({});
  const userIdRef = useRef<string | null>(userId);
  userIdRef.current = userId;

  const [bestLoaded, setBestLoaded] = useState(false);
  const [mode, setMode] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const showToast = useCallback((text: string, kind: ToastMessage['kind']) => {
    clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), text, kind });
    toastTimer.current = setTimeout(() => setToast(null), TOAST_MS);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  // 1) Učitaj lične rekorde prije pokretanja igre (gost / greška → null).
  useEffect(() => {
    if (!game || status === 'loading') return;
    if (!userId) {
      bestsRef.current = {};
      setBestLoaded(true);
      return;
    }
    let active = true;
    fetchPersonalBests(userId)
      .then(
        (all) => {
          if (!active) return;
          bestsRef.current = Object.fromEntries(
            scoreIds(game).flatMap((id) => (all[id] === undefined ? [] : [[id, all[id]]])),
          );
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
      const id = resolveScoreId(game, result.mode);
      if (id === null) {
        // Nikad ne upisuj u pogrešnu rang-listu.
        console.error('Nepoznat mod igre:', result.mode);
        showToast(scoreSaveErrorMessage(null), 'error');
        return;
      }
      const previous = bestsRef.current[id] ?? null;
      const score = Math.round(result.score);
      const record = isNewRecord(result.score, previous);
      if (record) bestsRef.current[id] = score;
      saveScore(id, result).then(
        () => {
          // Uspješno čuvanje je tiho — igra sama prikazuje rezultat i rekord.
          // Veza radi, pa pošalji i rezultate koji su čekali na telefonu.
          void sendPending(uid);
          fetchPersonalBest(uid, id).then(
            (b) => {
              if (b !== null && userIdRef.current === uid) {
                bestsRef.current[id] = Math.max(b, bestsRef.current[id] ?? 0);
              }
            },
            () => {},
          );
        },
        (err: { message?: string; status?: number }) => {
          // Nema interneta, isteklo vrijeme ili previše partija u minuti: rezultat čeka na
          // telefonu i šalje se kasnije (rekord ostaje).
          if (isRetryable(err) && queueScore(uid, id, result, mightBeSaved(err))) {
            console.warn('Rezultat čeka slanje:', err);
            if (isRateLimited(err)) sendPendingLater(uid);
            showToast(scoreQueuedMessage(err), 'info');
            return;
          }
          // Kasna greška ne smije poništiti noviji, bolji rezultat.
          if (record && bestsRef.current[id] === score) {
            if (previous === null) delete bestsRef.current[id];
            else bestsRef.current[id] = previous;
          }
          console.warn('Čuvanje rezultata nije uspjelo:', err);
          showToast(scoreSaveErrorMessage(err), 'error');
        },
      );
    },
    [game, showToast],
  );
  const gameOverRef = useRef(handleGameOver);
  gameOverRef.current = handleGameOver;

  // 3) Pokreni igru jednom po igri (bestScore i bestScores su snimak pri pokretanju).
  useEffect(() => {
    if (!game || !bestLoaded || !ref.current) return;
    const ctx: GameContext = {
      bestScore: bestsRef.current[game.slug] ?? null,
      bestScores: { ...bestsRef.current },
      playerId: userIdRef.current,
      soundOn: getSoundOn(),
      vibrationOn: getVibrationOn(),
      onModeChange: (m) => setMode(m === null ? null : resolveScoreId(game, m)),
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
          <Link to={leaderboardPath(game, mode)} className="icon-btn" aria-label="Rang-lista">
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
