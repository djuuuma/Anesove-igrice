import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../auth/useAuth';
import {
  fetchAdminPlayers,
  fetchIsAdmin,
  filterPlayers,
  setPlayerHidden,
  setPlayerPassword,
  type AdminPlayer,
} from '../lib/admin';

/**
 * Admin ekran u Postavkama (samo za admine, migracija 0043): sakrivanje naloga s rang-lista i
 * nova lozinka za igrača (Edge Function admin-lozinka). Ostalima se ništa ne prikazuje.
 */
export function AdminPanel() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    // Greška (npr. migracija još nije pokrenuta ili nema interneta) = ekran se ne pokaže.
    fetchIsAdmin().then(
      (a) => active && setIsAdmin(a),
      () => active && setIsAdmin(false),
    );
    return () => {
      active = false;
    };
  }, [userId]);

  return isAdmin ? <AdminTools /> : null;
}

type Message = { text: string; error: boolean };

function AdminTools() {
  const [players, setPlayers] = useState<AdminPlayer[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  /** Igrač kojem je otvorena forma za lozinku. */
  const [open, setOpen] = useState<string | null>(null);
  /** Igrač kojem se upravo mijenja „skriven“. */
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<Message | null>(null);

  const load = useCallback(() => {
    let active = true;
    setFailed(false);
    setPlayers(null);
    fetchAdminPlayers().then(
      (p) => active && setPlayers(p),
      () => active && setFailed(true),
    );
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => load(), [load]);

  const toggleHidden = (p: AdminPlayer) => {
    if (busy) return;
    setBusy(p.userId);
    setMessage(null);
    setPlayerHidden(p.userId, !p.hidden)
      .then(
        () => {
          setPlayers((list) => list?.map((x) => (x.userId === p.userId ? { ...x, hidden: !p.hidden } : x)) ?? list);
          setMessage({
            text: p.hidden ? `${p.username} je vraćen na rang-liste ✓` : `${p.username} je sakriven s rang-lista ✓`,
            error: false,
          });
        },
        () => setMessage({ text: 'Nije uspjelo. Provjeri internet i probaj ponovo.', error: true }),
      )
      .finally(() => setBusy(null));
  };

  const shown = players ? filterPlayers(players, query) : [];

  return (
    <section className="panel">
      <h2>Admin</h2>
      <small className="hint">
        Skriven igrač normalno igra, ali ga nema ni na jednoj rang-listi. Novu lozinku javi igraču
        lično.
      </small>

      {failed ? (
        <div className="admin-failed">
          <p className="muted stats-note">Spisak igrača se nije mogao učitati.</p>
          <button type="button" className="btn btn-small" onClick={load}>
            Probaj ponovo
          </button>
        </div>
      ) : players === null ? (
        <p className="muted stats-note">Učitavam…</p>
      ) : (
        <>
          <label className="field">
            <span>Traži igrača</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="ime"
            />
          </label>

          {message && (
            <p className={message.error ? 'error' : 'success'} role={message.error ? 'alert' : 'status'}>
              {message.text}
            </p>
          )}

          {shown.length === 0 ? (
            <p className="muted stats-note">Nema igrača s tim imenom.</p>
          ) : (
            <ul className="admin-list">
              {shown.map((p) => (
                <li key={p.userId} className="admin-item">
                  <div className="admin-row">
                    <span className="admin-name">
                      {p.username}
                      {p.admin && <span className="admin-tag">admin</span>}
                      {p.hidden && <span className="admin-tag admin-tag-hidden">skriven</span>}
                    </span>
                    <button
                      type="button"
                      className="btn btn-small"
                      disabled={busy === p.userId}
                      onClick={() => toggleHidden(p)}
                    >
                      {p.hidden ? 'Vrati' : 'Sakrij'}
                    </button>
                    {!p.admin && (
                      <button
                        type="button"
                        className="btn btn-small"
                        aria-expanded={open === p.userId}
                        onClick={() => {
                          setMessage(null);
                          setOpen(open === p.userId ? null : p.userId);
                        }}
                      >
                        Lozinka
                      </button>
                    )}
                  </div>
                  {open === p.userId && (
                    <PasswordForm
                      player={p}
                      onCancel={() => setOpen(null)}
                      onDone={() => {
                        setOpen(null);
                        setMessage({ text: `Nova lozinka za ${p.username} je postavljena ✓`, error: false });
                      }}
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

function PasswordForm({
  player,
  onCancel,
  onDone,
}: {
  player: AdminPlayer;
  onCancel: () => void;
  onDone: () => void;
}) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const err = await setPlayerPassword(player.userId, password);
    setBusy(false);
    if (err) setError(err);
    else onDone();
  };

  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      <label className="field">
        <span>Nova lozinka za {player.username}</span>
        {/* Vidljiv tekst: admin je diktira igraču, a preglednik je ne nudi da sačuva. */}
        <input
          type="text"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
        />
        <small className="hint">Bar 6 znakova</small>
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel}>
          Odustani
        </button>
        <button type="submit" className="btn btn-accent" disabled={busy}>
          {busy ? 'Samo malo…' : 'Postavi'}
        </button>
      </div>
    </form>
  );
}
