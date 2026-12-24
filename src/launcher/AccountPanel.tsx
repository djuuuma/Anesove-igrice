import { useState, type FormEvent } from 'react';
import { useAuth } from '../auth/useAuth';

/** Nalog: korisničko ime, promjena lozinke i odjava (Postavke, a sa značkama profil). */
export function AccountPanel({ showName = true }: { showName?: boolean }) {
  const { profile, changePassword, signOut } = useAuth();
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
      {showName && (
        <div className="panel-row">
          <span>Korisničko ime</span>
          <span className="panel-value">{profile?.username ?? '…'}</span>
        </div>
      )}

      {done && !open && (
        <p className="success" role="status">
          Lozinka je promijenjena ✓
        </p>
      )}

      {!open ? (
        <div className="nalog-dugmad">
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
          <button type="button" className="btn" onClick={() => void signOut()}>
            Odjava
          </button>
        </div>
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
