import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { USERNAME_MAX } from '../lib/username';

type Mode = 'prijava' | 'registracija';

export function Login() {
  const { status, signIn, signUp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  const [mode, setMode] = useState<Mode>('prijava');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (status === 'signedIn') return <Navigate to={from} replace />;

  if (status === 'unconfigured') {
    return (
      <main className="auth login">
        <LoginHero />
        <div className="login-sheet">
          <div className="notice">
            <p>
              <strong>Prijava još nije podešena.</strong>
            </p>
            <p>
              Možeš igrati kao gost, ali rezultati se neće čuvati i nema rang-liste. Odrasla osoba
              treba podesiti Supabase (upute su u README datoteci).
            </p>
          </div>
          <Link to="/" className="btn btn-primary">
            Igraj kao gost 🍭
          </Link>
        </div>
      </main>
    );
  }

  const isRegister = mode === 'registracija';

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    if (isRegister && password !== password2) {
      setError('Lozinke se ne poklapaju.');
      return;
    }
    setBusy(true);
    const err = isRegister ? await signUp(username, password) : await signIn(username, password);
    setBusy(false);
    if (err) setError(err);
    else navigate(from, { replace: true });
  }

  function switchMode(m: Mode) {
    setMode(m);
    setError(null);
    setPassword('');
    setPassword2('');
    setShowPassword(false);
  }

  const passwordType = showPassword ? 'text' : 'password';

  return (
    <main className="auth login">
      <LoginHero />

      <div className="login-sheet">
        <div className="tabs" role="tablist" aria-label="Prijava ili registracija">
          <button
            type="button"
            role="tab"
            aria-selected={!isRegister}
            className={!isRegister ? 'tab active' : 'tab'}
            onClick={() => switchMode('prijava')}
          >
            Prijava
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isRegister}
            className={isRegister ? 'tab active' : 'tab'}
            onClick={() => switchMode('registracija')}
          >
            Novi nalog
          </button>
        </div>

        <form className="form" onSubmit={onSubmit} noValidate>
          <label className="field">
            <span>Korisničko ime</span>
            <span className="input-wrap">
              <span className="input-icon" aria-hidden="true">
                👤
              </span>
              <input
                name="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                maxLength={USERNAME_MAX + 5}
                placeholder="npr. anes_07"
                required
              />
            </span>
            {isRegister && <small className="hint">3–20 znakova: slova a–z, brojevi i _</small>}
          </label>

          <label className="field">
            <span>Lozinka</span>
            <span className="input-wrap">
              <span className="input-icon" aria-hidden="true">
                🔒
              </span>
              <input
                name="password"
                type={passwordType}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                required
              />
              <button
                type="button"
                className="input-eye"
                aria-label={showPassword ? 'Sakrij lozinku' : 'Prikaži lozinku'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? '🙈' : '👁️'}
              </button>
            </span>
            {isRegister && <small className="hint">Bar 6 znakova</small>}
          </label>

          {isRegister && (
            <label className="field">
              <span>Ponovi lozinku</span>
              <span className="input-wrap">
                <span className="input-icon" aria-hidden="true">
                  🔒
                </span>
                <input
                  name="password2"
                  type={passwordType}
                  value={password2}
                  onChange={(e) => setPassword2(e.target.value)}
                  autoComplete="new-password"
                  required
                />
              </span>
            </label>
          )}

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Samo malo…' : isRegister ? 'Napravi nalog ✨' : 'Uđi 🎲'}
          </button>
        </form>
      </div>
    </main>
  );
}

/** Tačkice u mreži 3×3: pet na crvenoj kockici, tri na žutoj — kao na ikoni aplikacije. */
const FIVE = [1, 0, 1, 0, 1, 0, 1, 0, 1];
const THREE = [1, 0, 0, 0, 1, 0, 0, 0, 1];

function Die({ pips, className }: { pips: number[]; className: string }) {
  return (
    <span className={`die ${className}`}>
      {pips.map((on, i) => (
        <i key={i} className={on ? 'pip' : undefined} />
      ))}
    </span>
  );
}

const WORDMARK = ['A', 'n', 'e', 's', 'o', 'v', 'e'];

/** Gornji dio ekrana: kockice koje lebde, iskrice i šareni naslov. */
function LoginHero() {
  return (
    <div className="login-hero">
      <span className="spark s1" aria-hidden="true">
        ✨
      </span>
      <span className="spark s2" aria-hidden="true">
        ⭐
      </span>
      <span className="spark s3" aria-hidden="true">
        ✦
      </span>
      <span className="dice" aria-hidden="true">
        <Die pips={FIVE} className="die-red" />
        <Die pips={THREE} className="die-yellow" />
      </span>
      <h1 className="wordmark" aria-label="Anesove igrice">
        {WORDMARK.map((l, i) => (
          <span key={i} className={`wm wm${i}`} aria-hidden="true">
            {l}
          </span>
        ))}{' '}
        <span className="wm-rest" aria-hidden="true">
          igrice
        </span>
      </h1>
    </div>
  );
}
