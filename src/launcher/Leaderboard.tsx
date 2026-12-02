import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { findGame } from '../games/registry';
import { useAuth } from '../auth/useAuth';
import { fetchLeaderboard, fetchWinsLeaderboard, type LeaderboardRow } from '../lib/scores';
import { Icon } from './Icon';

export function Leaderboard() {
  const { slug = '' } = useParams();
  const game = findGame(slug);
  const byWins = game?.leaderboard === 'wins';
  const { user, status } = useAuth();
  const [rows, setRows] = useState<LeaderboardRow[] | null>(null);
  const [error, setError] = useState(false);

  const load = useCallback(() => {
    if (!game || status !== 'signedIn') return () => {};
    let active = true;
    setError(false);
    setRows(null);
    const request = byWins ? fetchWinsLeaderboard(50) : fetchLeaderboard(game.slug, 50);
    request.then(
      (r) => active && setRows(r),
      () => {
        if (!active) return;
        setError(true);
        setRows([]);
      },
    );
    return () => {
      active = false;
    };
  }, [game, byWins, status]);

  useEffect(() => load(), [load]);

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
    <main className="home board">
      <header className="board-bar">
        <Link to="/" className="icon-btn" aria-label="Nazad">
          ←
        </Link>
        <h1>
          <Icon name="trofej" /> {game.name}
        </h1>
      </header>
      {byWins && <p className="muted center board-note">Broj pobjeda</p>}

      {status === 'unconfigured' ? (
        <div className="notice">Rang-lista radi tek kad se podesi prijava (Supabase).</div>
      ) : rows === null ? (
        <p className="muted center">Učitavam…</p>
      ) : error ? (
        <div className="notice">
          <p>Rang-lista se nije mogla učitati.</p>
          <button type="button" className="btn btn-small" onClick={load}>
            Probaj ponovo
          </button>
        </div>
      ) : rows.length === 0 ? (
        <div className="notice">
          {byWins ? 'Još niko nije pobijedio. Budi prvi!' : 'Još niko nije igrao. Budi prvi!'}
        </div>
      ) : (
        <ol className="board-list">
          {rows.map((r) => (
            <li key={r.userId} className={r.userId === user?.id ? 'board-row me' : 'board-row'}>
              <span className={r.rank <= 3 ? `board-rank board-medal board-medal-${r.rank}` : 'board-rank'}>{r.rank}</span>
              <span className="board-name">{r.username}</span>
              <span className="board-score">{r.value.toLocaleString('bs-BA')}</span>
            </li>
          ))}
        </ol>
      )}

      <Link to={`/${game.slug}`} className="btn btn-primary board-play">
        Igraj
      </Link>
    </main>
  );
}
