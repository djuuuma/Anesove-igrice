import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { findGame, games } from '../games/registry';
import type { GameContext, GameResult } from '../games/types';
import { useAuth } from '../auth/useAuth';
import { dostignucaUkljucena, grupeZnacki } from '../lib/dostignuca';
import { posaljiMjere, provjeriZnacke, zapamtiMjeru, type Provjera } from '../lib/dostignucaApi';
import { leaderboardPath, resolveScoreId, scoreIds } from '../lib/gameModes';
import { isRateLimited, isRetryable, mightBeSaved, queueScore } from '../lib/pendingScores';
import { sendPending, sendPendingLater } from '../lib/pendingSync';
import { zapamtiPocetnu } from '../lib/pocetna';
import { fetchPersonalBest, saveScore } from '../lib/scores';
import { getSoundOn } from '../lib/sound';
import { getVibrationOn } from '../lib/vibration';
import { isNewRecord, scoreQueuedMessage, scoreSaveErrorMessage } from '../lib/scoreUtils';
import { trzaj, zvonce } from '../lib/zvonce';
import { Icon } from './Icon';
import { mirno } from './pokret';
import { porukeZaZnacke, type NovaPoruka } from './porukeZnacki';
import { rekordiZaIgru } from './rekordi';
import { Toast, type ToastMessage } from './Toast';
import { kadSeUcita, krajUlaza, skloniUlaz, ukloniUlaz } from './ulaz';

const TOAST_MS = 2600;
/** Poruka o znački stoji duže (plan §5). */
const ZNACKA_MS = 3000;
/** Vrijednosti iz igre se skupe pa šalju zajedno (npr. kombo pa čista tabla u istom potezu). */
const JAVI_MS = 1200;
let toastSeq = 0;

/** Ključ po slug-u: druga igra = potpuno novo stanje. */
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
  // Red poruka: prikazuje se prva. Obična poruka zamijeni prethodnu običnu (kao prije), a
  // poruke o značkama čekaju svoj red.
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toast = toasts[0] ?? null;

  const pushToasts = useCallback((msgs: NovaPoruka[], replace: boolean) => {
    if (msgs.length === 0) return;
    setToasts((q) => {
      const add = msgs.map((m) => ({ ...m, id: ++toastSeq }));
      if (replace && q[0] && q[0].kind !== 'znacka') return [...add, ...q.slice(1)];
      return [...q, ...add];
    });
  }, []);
  const showToast = useCallback(
    (text: string, kind: ToastMessage['kind']) => pushToasts([{ text, kind }], true),
    [pushToasts],
  );
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToasts((q) => q.slice(1)), toast.kind === 'znacka' ? ZNACKA_MS : TOAST_MS);
    return () => clearTimeout(t);
  }, [toast]);

  // Otvoreno s kartice dnevnog izazova: podsjeti na cilj (igra se obična partija).
  const cilj = (useLocation().state as { izazov?: string } | null)?.izazov;
  useEffect(() => {
    if (!cilj || !bestLoaded) return;
    let active = true;
    void krajUlaza().then(() => active && showToast(cilj, 'info')); // uvod igre je iznad poruka
    return () => {
      active = false;
    };
  }, [cilj, bestLoaded, showToast]);

  // --- Značke (plan §5, §8): provjera poslije partije i vrijednosti koje javlja igra ---------
  const timers = useRef<{ provjeri?: ReturnType<typeof setTimeout>; javi?: ReturnType<typeof setTimeout> }>({});
  useEffect(() => {
    const t = timers.current;
    return () => {
      clearTimeout(t.provjeri);
      clearTimeout(t.javi);
    };
  }, []);

  const obavijesti = useCallback(
    (r: Provjera | null) => {
      if (!r) return;
      const { poruke, jako } = porukeZaZnacke(r, grupeZnacki(games), !mirno());
      if (poruke.length === 0) return;
      pushToasts(poruke, false);
      if (getSoundOn()) zvonce(jako);
      if (getVibrationOn()) trzaj(jako);
    },
    [pushToasts],
  );

  /** Provjeri značke malo kasnije (više poziva zaredom → jedna provjera). */
  const provjeriKasnije = useCallback(() => {
    if (!dostignucaUkljucena() || !userIdRef.current) return;
    clearTimeout(timers.current.provjeri);
    timers.current.provjeri = setTimeout(() => {
      provjeriZnacke().then(obavijesti, (err: unknown) => console.warn('Provjera znački nije uspjela:', err));
    }, 800);
  }, [obavijesti]);

  const handleAchievement = useCallback(
    (id: string, value?: number) => {
      const uid = userIdRef.current;
      if (!uid || !dostignucaUkljucena()) return;
      if (!zapamtiMjeru(uid, id, value ?? 1)) return;
      clearTimeout(timers.current.javi);
      timers.current.javi = setTimeout(() => {
        void posaljiMjere(uid).then(obavijesti);
      }, JAVI_MS);
    },
    [obavijesti],
  );
  const achievementRef = useRef(handleAchievement);
  achievementRef.current = handleAchievement;
  const provjeriRef = useRef(provjeriKasnije);
  provjeriRef.current = provjeriKasnije;

  // 1) Učitaj lične rekorde prije pokretanja igre (gost / greška → null).
  useEffect(() => {
    if (!game || status === 'loading') return;
    if (!userId) {
      bestsRef.current = {};
      setBestLoaded(true);
      return;
    }
    let active = true;
    rekordiZaIgru(userId)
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
          // Nove značke i dnevni izazov iz ove partije (ili iz poslanih sa čekanja).
          provjeriKasnije();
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
    [game, showToast, provjeriKasnije],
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
      onModeChange: (m) => {
        const id = m === null ? null : resolveScoreId(game, m);
        setMode(id);
        // Pločica na početnom ekranu pokazuje rekord zadnjeg igranog moda.
        if (id && userIdRef.current) zapamtiPocetnu(userIdRef.current, { modovi: { [game.slug]: id } });
      },
      onGameOver: (r) => gameOverRef.current(r),
      onExit: () => navigate('/'),
      onAchievement: (id, value) => achievementRef.current(id, value),
      onProgressSaved: () => provjeriRef.current(),
    };
    let ugasi: () => void;
    try {
      ugasi = game.mount(ref.current, ctx);
    } catch (err) {
      ukloniUlaz(); // da slika ne ostane preko greške
      throw err;
    }
    // Slika ulaza stoji iznad igre dok igra ne bude spremna.
    const prestani = kadSeUcita(ref.current, skloniUlaz);
    return () => {
      prestani();
      ugasi();
    };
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
        {status === 'signedIn' && game.leaderboard !== 'nema' && (
          <Link
            to={leaderboardPath(game, mode)}
            className="icon-btn"
            aria-label="Rang-lista"
          >
            <Icon name="trofej" />
          </Link>
        )}
      </header>
      {/* Natpis samo ako učitavanje rekorda potraje — inače je iznad igre uvod. */}
      {!bestLoaded && <p className="muted center play-loading">Učitavam…</p>}
      {/* Ovaj element pripada igri — React u njega ništa ne renderuje. */}
      <div ref={ref} className="play-area" />
      <Toast toast={toast} />
    </div>
  );
}
