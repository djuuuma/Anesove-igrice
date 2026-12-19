import { useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import {
  canPromptInstall,
  checkForUpdate,
  isInstalled,
  isIos,
  promptInstall,
  subscribeInstall,
  type UpdateCheck,
} from '../lib/pwa';
import { getSoundOn, setSoundOn } from '../lib/sound';
import { getThemePref, setThemePref, type ThemePref } from '../lib/theme';
import { canVibrate, getVibrationOn, setVibrationOn } from '../lib/vibration';
import { dostignucaUkljucena } from '../lib/dostignuca';
import { AccountPanel } from './AccountPanel';
import { AdminPanel } from './AdminPanel';
import { NOVOSTI } from './novosti';
import { formatDate } from './stats';
import { StatsPanel } from './StatsPanel';

const THEMES: { value: ThemePref; label: string }[] = [
  { value: 'dark', label: 'Tamna' },
  { value: 'light', label: 'Svijetla' },
  { value: 'auto', label: 'Auto' },
];

const AUTHOR_URL = 'https://anesdjumisic.online';

export function Settings() {
  const { status } = useAuth();
  // Kad su značke uključene, nalog i statistika su na profilu (plan §3).
  const profil = dostignucaUkljucena();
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

      {status === 'signedIn' && !profil && <AccountPanel />}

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

      {status === 'signedIn' && !profil && <StatsPanel />}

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
