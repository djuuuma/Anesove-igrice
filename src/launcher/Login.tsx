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
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (status === 'signedIn') return <Navigate to={from} replace />;

  if (status === 'unconfigured') {
    return (
      <main className="home auth">
        <img src="/apple-touch-icon.png" alt="" className="auth-logo" width={88} height={88} />
        <h1>Anesove igrice</h1>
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
  }

  return (
    <main className="home auth">
      <img src="/apple-touch-icon.png" alt="" className="auth-logo" width={88} height={88} />
      <h1>Anesove igrice</h1>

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
          <input
            name="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={USERNAME_MAX + 5}
            required
          />
          {isRegister && <small className="hint">3–20 znakova: slova a–z, brojevi i _</small>}
        </label>

        <label className="field">
          <span>Lozinka</span>
          <input
            name="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            required
          />
          {isRegister && <small className="hint">Bar 6 znakova</small>}
        </label>

        {isRegister && (
          <label className="field">
            <span>Ponovi lozinku</span>
            <input
              name="password2"
              type="password"
              value={password2}
              onChange={(e) => setPassword2(e.target.value)}
              autoComplete="new-password"
              required
            />
          </label>
        )}

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Samo malo…' : isRegister ? 'Napravi nalog' : 'Uđi'}
        </button>
      </form>
    </main>
  );
}
