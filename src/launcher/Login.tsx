import { useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { USERNAME_MAX } from '../lib/username';
import { Icon } from './Icon';
import { safeReturnPath } from './returnPath';

type Mode = 'prijava' | 'registracija';

export function Login() {
  const { status, signIn, signUp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Adresa s koje je igrač poslan na prijavu, s upitom (npr. /sestoboj?kod=ABCD).
  const from = safeReturnPath(location.state);

  const [mode, setMode] = useState<Mode>('prijava');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** Broji prelaske Prijava ↔ Novi nalog; svaki prelazak „baci“ kockice i animira formu. */
  const [switches, setSwitches] = useState(0);
  /** true dok traje animacija ulaska nakon uspješne prijave */
  const [entering, setEntering] = useState(false);
  /** Ova forma je poslala prijavu — tada ne preusmjeravamo odmah, nego poslije animacije. */
  const submittedRef = useRef(false);

  // Već prijavljen (npr. otvorio /prijava ručno) → odmah dalje, bez animacije.
  if (status === 'signedIn' && !submittedRef.current) return <Navigate to={from} replace />;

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
            Igraj kao gost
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
    submittedRef.current = true;
    const err = isRegister ? await signUp(username, password) : await signIn(username, password);
    if (err) {
      submittedRef.current = false;
      setBusy(false);
      setError(err);
      return;
    }
    // Animacija ulaska: ladica klizne dole, kockice se zavrte i uvećaju, pa početni ekran.
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setEntering(true);
    window.setTimeout(
      () => navigate(from, { replace: true, state: { entered: true } }),
      reduced ? 0 : 750,
    );
  }

  function switchMode(m: Mode) {
    if (m === mode) return;
    setSwitches((n) => n + 1);
    setMode(m);
    setError(null);
    setPassword('');
    setPassword2('');
    setShowPassword(false);
  }

  const passwordType = showPassword ? 'text' : 'password';

  return (
    <main className={entering ? 'auth login entering' : 'auth login'}>
      <LoginHero roll={switches} />

      <div className="login-sheet">
        <div
          className={isRegister ? 'tabs tabs-slide right' : 'tabs tabs-slide'}
          role="tablist"
          aria-label="Prijava ili registracija"
        >
          {/* Žuta „pilula“ koja klizi ispod aktivnog taba */}
          <span className="tab-pill" aria-hidden="true" />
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

        {/* key: forma se ponovo „pojavi“ (animacija) pri svakom prelasku; polja čuvaju vrijednosti. */}
        <form
          key={switches}
          className={
            switches === 0 ? 'form' : `form form-anim ${isRegister ? 'from-right' : 'from-left'}`
          }
          onSubmit={onSubmit}
          noValidate
        >
          <label className="field">
            <span>Korisničko ime</span>
            <span className="input-wrap">
              <span className="input-icon" aria-hidden="true">
                <Icon name="korisnik" />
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
                <Icon name="lozinka" />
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
                <Icon name={showPassword ? 'sakrij' : 'prikazi'} />
              </button>
            </span>
            {isRegister && <small className="hint">Bar 6 znakova</small>}
          </label>

          {isRegister && (
            <label className="field">
              <span>Ponovi lozinku</span>
              <span className="input-wrap">
                <span className="input-icon" aria-hidden="true">
                  <Icon name="lozinka" />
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
            {busy ? 'Samo malo…' : isRegister ? 'Napravi nalog' : 'Uđi'}
          </button>

          {!isRegister && <p className="hint login-help">Zaboravio si lozinku? Javi se Anesu.</p>}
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

/** Gornji dio ekrana: kockice koje lebde i šareni naslov. */
function LoginHero({ roll = 0 }: { roll?: number }) {
  return (
    <div className="login-hero">
      <span className="dice" aria-hidden="true">
        {/* key: svaka promjena broja ponovo pokrene animaciju bacanja */}
        <span key={roll} className={roll > 0 ? 'dice-roll rolling' : 'dice-roll'}>
          <Die pips={FIVE} className="die-red" />
          <Die pips={THREE} className="die-yellow" />
        </span>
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
