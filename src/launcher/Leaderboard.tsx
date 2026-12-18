import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { findGame } from '../games/registry';
import { useAuth } from '../auth/useAuth';
import { leaderboardModes, resolveScoreId } from '../lib/gameModes';
import { fetchLeaderboard, fetchWinsLeaderboard, type LeaderboardRow } from '../lib/scores';
import { Icon } from './Icon';

export function Leaderboard() {
  const { slug = '' } = useParams();
  const game = findGame(slug);
  const byWins = game?.leaderboard === 'wins';
  const custom = typeof game?.leaderboard === 'object' ? game.leaderboard : null;
  const [params, setParams] = useSearchParams();
  // Nepoznat ili izostavljen mod otvara prvi.
  const scoreId = game ? (resolveScoreId(game, params.get('mod')) ?? game.slug) : null;
  const { user, status } = useAuth();
  const [rows, setRows] = useState<LeaderboardRow[] | null>(null);
  const [error, setError] = useState(false);

  const load = useCallback(() => {
    if (!scoreId || status !== 'signedIn') return () => {};
    let active = true;
    setError(false);
    setRows(null);
    const request = custom ? custom.load(50) : byWins ? fetchWinsLeaderboard(50) : fetchLeaderboard(scoreId, 50);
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
  }, [scoreId, byWins, custom, status]);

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
      {custom && <p className="muted center board-note">{custom.note}</p>}

      {/* Lista po pobjedama ili vlastita lista igre ne zavisi od moda: tada nema tabova moda. */}
      {leaderboardModes(game).length > 0 && (
        <nav className="tabs board-tabs" aria-label="Mod igre">
          {leaderboardModes(game).map((m) => (
            <button
              key={m.id}
              type="button"
              className={m.id === scoreId ? 'tab active' : 'tab'}
              aria-current={m.id === scoreId ? 'page' : undefined}
              onClick={() => setParams(m.id === game.slug ? {} : { mod: m.id }, { replace: true })}
            >
              {m.name}
            </button>
          ))}
        </nav>
      )}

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
              <span className="board-score">{custom ? custom.format(r.value) : r.value.toLocaleString('bs-BA')}</span>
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
