import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getSoundOn, setSoundOn } from '../lib/sound';
import { getTheme, setTheme, type Theme } from '../lib/theme';

const THEMES: { value: Theme; label: string }[] = [
  { value: 'dark', label: '🌙 Tamna' },
  { value: 'light', label: '☀️ Svijetla' },
];

export function Settings() {
  const [theme, setThemeState] = useState<Theme>(getTheme);
  const [soundOn, setSoundState] = useState(getSoundOn);

  const choose = (t: Theme) => {
    setTheme(t);
    setThemeState(t);
  };

  const chooseSound = (on: boolean) => {
    setSoundOn(on);
    setSoundState(on);
  };

  return (
    <main className="home settings">
      <div className="board-bar">
        <Link to="/" className="icon-btn" aria-label="Nazad">
          ←
        </Link>
        <h1>Postavke</h1>
      </div>

      <section className="panel">
        <h2>Izgled</h2>
        <div className="tabs" role="radiogroup" aria-label="Tema">
          {THEMES.map((t) => (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={theme === t.value}
              className={`tab${theme === t.value ? ' active' : ''}`}
              onClick={() => choose(t.value)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>Zvuk</h2>
        <div className="tabs" role="radiogroup" aria-label="Zvuk">
          {[
            { on: true, label: '🔊 Uključen' },
            { on: false, label: '🔇 Isključen' },
          ].map((o) => (
            <button
              key={o.label}
              type="button"
              role="radio"
              aria-checked={soundOn === o.on}
              className={`tab${soundOn === o.on ? ' active' : ''}`}
              onClick={() => chooseSound(o.on)}
            >
              {o.label}
            </button>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>O aplikaciji</h2>
        <div className="panel-row">
          <span>Verzija</span>
          <span className="panel-value">{__APP_VERSION__}</span>
        </div>
      </section>
    </main>
  );
}
