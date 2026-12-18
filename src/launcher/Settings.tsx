import { Fragment, useEffect, useState, useSyncExternalStore, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { games } from '../games/registry';
import {
  canPromptInstall,
  checkForUpdate,
  isInstalled,
  isIos,
  promptInstall,
  subscribeInstall,
  type UpdateCheck,
} from '../lib/pwa';
import {
  fetchMyDuelRecord,
  fetchMyScoreCount,
  fetchMyStats,
  type DuelRecord,
  type GameStats,
} from '../lib/scores';
import { getSoundOn, setSoundOn } from '../lib/sound';
import { getThemePref, setThemePref, type ThemePref } from '../lib/theme';
import { canVibrate, getVibrationOn, setVibrationOn } from '../lib/vibration';
import { AdminPanel } from './AdminPanel';
import { Icon } from './Icon';
import { NOVOSTI } from './novosti';
import {
  countWord,
  gameOfScore,
  orderStats,
  recordLabel,
  statsName,
  statsUnit,
  totalGames,
  winPercent,
  winScoreFor,
} from './stats';

const THEMES: { value: ThemePref; label: string }[] = [
  { value: 'dark', label: 'Tamna' },
  { value: 'light', label: 'Svijetla' },
  { value: 'auto', label: 'Auto' },
];

const AUTHOR_URL = 'https://anesdjumisic.online';

export function Settings() {
  const { status } = useAuth();
  const [theme, setThemeState] = useState<ThemePref>(getThemePref);
  const [soundOn, setSoundState] = useState(getSoundOn);
  const [vibrationOn, setVibrationState] = useState(getVibrationOn);

  const choose = (t: ThemePref) => {
    setThemePref(t);
    setThemeState(t);
  };

  const chooseSound = (on: boolean) => {
    setSoundOn(on);
    setSoundState(on);
  };

  const chooseVibration = (on: boolean) => {
    setVibrationOn(on);
    setVibrationState(on);
    if (on) {
      try {
        navigator.vibrate?.(30); // kratka proba
      } catch {
        /* nije podržano */
      }
    }
  };

  return (
    <main className="home settings">
      <div className="board-bar">
        <Link to="/" className="icon-btn" aria-label="Nazad">
          ←
        </Link>
        <h1>Postavke</h1>
      </div>

      {status === 'signedIn' && <AccountPanel />}

      <section className="panel">
        <h2>Izgled</h2>
        <Choice
          label="Tema"
          options={THEMES}
          value={theme}
          onChange={choose}
        />
        {theme === 'auto' && <small className="hint">Prati tamnu ili svijetlu temu telefona.</small>}
      </section>

      <section className="panel">
        <h2>Zvuk i vibracija</h2>
        <Choice
          label="Zvuk"
          showLabel
          options={[
            { value: true, label: 'Uključen' },
            { value: false, label: 'Isključen' },
          ]}
          value={soundOn}
          onChange={chooseSound}
        />
        <Choice
          label="Vibracija"
          showLabel
          options={[
            { value: true, label: 'Uključena' },
            { value: false, label: 'Isključena' },
          ]}
          value={vibrationOn}
          onChange={chooseVibration}
        />
        {!canVibrate() && <small className="hint">Ovaj uređaj ne podržava vibraciju.</small>}
      </section>

      {status === 'signedIn' && <StatsPanel />}

      {/* Samo za admine (provjera u bazi); ostalima se ništa ne prikazuje. */}
      {status === 'signedIn' && <AdminPanel />}

      <AppPanel />

      <p className="credits">
        Napravio{' '}
        <a href={AUTHOR_URL} target="_blank" rel="noopener noreferrer">
          Anes Djumisic
        </a>
      </p>
    </main>
  );
}

function Choice<T extends string | boolean>({
  label,
  showLabel = false,
  options,
  value,
  onChange,
}: {
  label: string;
  /** Vidljiv natpis iznad izbora (čitač ekrana ga već ima kroz aria-label). */
  showLabel?: boolean;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const tabs = (
    <div
      className="tabs"
      style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}
      role="radiogroup"
      aria-label={label}
    >
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          className={`tab${value === o.value ? ' active' : ''}`}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
  if (!showLabel) return tabs;
  return (
    <div className="choice">
      <span className="choice-label" aria-hidden="true">
        {label}
      </span>
      {tabs}
    </div>
  );
}

/* --- Nalog -------------------------------------------------------------- */

function AccountPanel() {
  const { profile, changePassword } = useAuth();
  const [open, setOpen] = useState(false);
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [newPw2, setNewPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const reset = () => {
    setOldPw('');
    setNewPw('');
    setNewPw2('');
    setError(null);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (newPw !== newPw2) {
      setError('Nove lozinke se ne poklapaju.');
      return;
    }
    setBusy(true);
    setError(null);
    const err = await changePassword(oldPw, newPw);
    setBusy(false);
    if (err) {
      setError(err);
      return;
    }
    reset();
    setOpen(false);
    setDone(true);
  };

  return (
    <section className="panel">
      <h2>Nalog</h2>
      <div className="panel-row">
        <span>Korisničko ime</span>
        <span className="panel-value">{profile?.username ?? '…'}</span>
      </div>

      {done && !open && (
        <p className="success" role="status">
          Lozinka je promijenjena ✓
        </p>
      )}

      {!open ? (
        <button
          type="button"
          className="btn"
          onClick={() => {
            setDone(false);
            setOpen(true);
          }}
        >
          Promijeni lozinku
        </button>
      ) : (
        <form className="form" onSubmit={onSubmit} noValidate>
          <label className="field">
            <span>Trenutna lozinka</span>
            <input
              type="password"
              value={oldPw}
              onChange={(e) => setOldPw(e.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          <label className="field">
            <span>Nova lozinka</span>
            <input
              type="password"
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              autoComplete="new-password"
              required
            />
            <small className="hint">Bar 6 znakova</small>
          </label>
          <label className="field">
            <span>Ponovi novu lozinku</span>
            <input
              type="password"
              value={newPw2}
              onChange={(e) => setNewPw2(e.target.value)}
              autoComplete="new-password"
              required
            />
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="form-actions">
            <button
              type="button"
              className="btn"
              onClick={() => {
                reset();
                setOpen(false);
              }}
            >
              Odustani
            </button>
            <button type="submit" className="btn btn-accent" disabled={busy}>
              {busy ? 'Samo malo…' : 'Sačuvaj'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

/* --- Statistika --------------------------------------------------------- */

function StatsPanel() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [stats, setStats] = useState<GameStats[] | null>(null);
  const [failed, setFailed] = useState(false);
  // Dodatno, ako se uspije učitati: broj pobjeda po ID-u rezultata (igre sa `statsWinScore`) i
  // pobjede/porazi/neriješeno po igri (rang-lista po pobjedama, migracija 0042).
  const [wins, setWins] = useState<Record<string, number>>({});
  const [records, setRecords] = useState<Record<string, DuelRecord>>({});

  useEffect(() => {
    if (!userId) return;
    let active = true;
    fetchMyStats(userId).then(
      (s) => {
        if (!active) return;
        setStats(s);
        for (const row of s) {
          const min = winScoreFor(games, row.gameId);
          if (min === undefined) continue;
          fetchMyScoreCount(userId, row.gameId, min).then(
            (n) => active && setWins((w) => ({ ...w, [row.gameId]: n })),
            () => {},
          );
        }
        const played = new Set(s.map((row) => gameOfScore(games, row.gameId)?.slug));
        for (const game of games) {
          if (game.leaderboard !== 'wins' || !played.has(game.slug)) continue;
          fetchMyDuelRecord().then(
            (r) => active && r && setRecords((rec) => ({ ...rec, [game.slug]: r })),
            () => {},
          );
        }
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [userId]);

  const total = stats ? totalGames(stats, games) : 0;

  return (
    <section className="panel">
      <h2>Moja statistika</h2>
      {failed ? (
        <p className="muted stats-note">Statistika se sad ne može učitati. Provjeri internet.</p>
      ) : stats === null ? (
        <p className="muted stats-note">Učitavam…</p>
      ) : stats.length === 0 ? (
        <p className="muted stats-note">Još nisi odigrao nijednu partiju.</p>
      ) : (
        <>
          <div className="panel-row">
            <span>Ukupno partija</span>
            <span className="panel-value">{total}</span>
          </div>
          <ul className="stats-list">
            {orderStats(stats, games).map((s, i, all) => {
              const game = gameOfScore(games, s.gameId);
              // Pobjede/porazi/neriješeno jednom po igri: u njenom redu, a kad igra ima modove,
              // u posebnom redu ispred prvog moda.
              const firstOfGame = !!game && gameOfScore(games, all[i - 1]?.gameId ?? '') !== game;
              const record = firstOfGame && game ? records[game.slug] : undefined;
              const ownRow = !!record && !!game?.modes?.length;
              const pct = s.gameId in wins ? winPercent(wins[s.gameId], s.gamesPlayed) : null;
              return (
                <Fragment key={s.gameId}>
                  {ownRow && game && record && (
                    <li className="stats-item">
                      <span className="stats-name">{game.name}</span>
                      <span className="stats-detail">{recordLabel(record)}</span>
                    </li>
                  )}
                  <li className="stats-item">
                    <span className="stats-name">{statsName(games, s.gameId)}</span>
                    <span className="stats-detail">
                      <Icon name="trofej" /> {s.bestScore.toLocaleString('bs')} · {s.gamesPlayed}{' '}
                      {countWord(s.gamesPlayed, statsUnit(game))}
                      {pct !== null && ` · ${pct} % pobjeda`} · {formatDate(s.lastPlayedAt)}
                    </span>
                    {record && !ownRow && <span className="stats-detail">{recordLabel(record)}</span>}
                  </li>
                </Fragment>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}.`;
}

/* --- Aplikacija --------------------------------------------------------- */

const UPDATE_TEXT: Record<UpdateCheck, string> = {
  updating: 'Ima nova verzija — preuzimam, aplikacija će se sama osvježiti…',
  latest: 'Imaš najnoviju verziju ✓',
  unsupported: 'Provjera ažuriranja ovdje nije dostupna.',
  offline: 'Nema veze sa serverom. Provjeri internet.',
};

/** Koliko se verzija vidi prije „Prikaži starije“. */
const NEWS_SHOWN = 5;

function WhatsNew() {
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const shown = all ? NOVOSTI : NOVOSTI.slice(0, NEWS_SHOWN);

  return (
    <>
      <button
        type="button"
        className="btn"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
          setAll(false);
        }}
      >
        {open ? 'Sakrij novosti' : 'Šta je novo'}
      </button>
      {open && (
        <>
          <ul className="stats-list">
            {shown.map((n) => (
              <li key={n.version} className="stats-item">
                <div className="news-head">
                  <span className="stats-name">{n.version}</span>
                  <span className="stats-detail">{formatDate(n.date)}</span>
                </div>
                <ul className="news-items">
                  {n.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          {!all && NOVOSTI.length > NEWS_SHOWN && (
            <button type="button" className="btn btn-small" onClick={() => setAll(true)}>
              Prikaži starije
            </button>
          )}
        </>
      )}
    </>
  );
}

function AppPanel() {
  const canInstall = useSyncExternalStore(subscribeInstall, canPromptInstall);
  const installed = isInstalled();
  const [checking, setChecking] = useState(false);
  const [update, setUpdate] = useState<UpdateCheck | null>(null);

  const onCheck = async () => {
    setChecking(true);
    setUpdate(null);
    const r = await checkForUpdate().catch((): UpdateCheck => 'offline');
    setChecking(false);
    setUpdate(r);
  };

  return (
    <section className="panel">
      <h2>Aplikacija</h2>
      <div className="panel-row">
        <span>Verzija</span>
        <span className="panel-value">{__APP_VERSION__}</span>
      </div>

      <WhatsNew />

      <button type="button" className="btn" onClick={() => void onCheck()} disabled={checking}>
        {checking ? 'Provjeravam…' : 'Provjeri ažuriranje'}
      </button>
      {update && (
        <small className="hint" role="status">
          {UPDATE_TEXT[update]}
        </small>
      )}

      {installed ? (
        <small className="hint">Aplikacija je instalirana na ovom uređaju ✓</small>
      ) : canInstall ? (
        <button type="button" className="btn" onClick={() => void promptInstall()}>
          Instaliraj na početni ekran
        </button>
      ) : isIos() ? (
        <small className="hint">
          Za instalaciju: u Safariju dodirni „Podijeli“ pa „Dodaj na početni ekran“.
        </small>
      ) : (
        <small className="hint">
          Za instalaciju otvori meni preglednika (⋮) i izaberi „Instaliraj aplikaciju“.
        </small>
      )}
    </section>
  );
}
