import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { findGame } from '../games/registry';
import { useAuth } from '../auth/useAuth';
import { dostignucaUkljucena } from '../lib/dostignuca';
import { fetchAvatari, type AvatarPodaci } from '../lib/dostignucaApi';
import { leaderboardModes, resolveScoreId } from '../lib/gameModes';
import { fetchLeaderboard, fetchWinsLeaderboard, type LeaderboardRow } from '../lib/scores';
import { Avatar } from './Avatar';
import { boardParams, hasPeriodTabs, PERIODS, readPeriod } from './boardPeriod';
import { Icon } from './Icon';

/** Igra bez rang-liste (`leaderboard: 'nema'`) ovu adresu vraća na igru. */
export function Leaderboard() {
  const { slug = '' } = useParams();
  if (findGame(slug)?.leaderboard === 'nema') return <Navigate to={`/${slug}`} replace />;
  return <Lista />;
}

function Lista() {
  const { slug = '' } = useParams();
  const game = findGame(slug);
  const byWins = game?.leaderboard === 'wins';
  const custom = typeof game?.leaderboard === 'object' ? game.leaderboard : null;
  const [params, setParams] = useSearchParams();
  // Nepoznat ili izostavljen mod otvara prvi.
  const scoreId = game ? (resolveScoreId(game, params.get('mod')) ?? game.slug) : null;
  // „Ova sedmica“ / „Sve vrijeme“ (vlastita rang-lista igre je samo sve vrijeme).
  const periodTabs = game ? hasPeriodTabs(game) : false;
  const period = periodTabs ? readPeriod(params) : 'sve';
  const weekly = period === 'sedmica';
  const { user, status } = useAuth();
  const [rows, setRows] = useState<LeaderboardRow[] | null>(null);
  const [error, setError] = useState(false);
  // Sa značkama: avatar u redu i dodir na red otvara profil igrača (plan §3).
  const profil = status === 'signedIn' && dostignucaUkljucena();
  const [avatari, setAvatari] = useState<Record<string, AvatarPodaci>>({});

  const load = useCallback(() => {
    if (!scoreId || status !== 'signedIn') return () => {};
    let active = true;
    setError(false);
    setRows(null);
    const request = custom
      ? custom.load(50)
      : byWins
        ? fetchWinsLeaderboard(50, period)
        : fetchLeaderboard(scoreId, 50, period);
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
  }, [scoreId, byWins, custom, status, period]);

  useEffect(() => load(), [load]);

  useEffect(() => {
    if (!profil || !rows?.length) return;
    let active = true;
    fetchAvatari(rows.map((r) => r.userId)).then(
      (a) => active && setAvatari((prev) => ({ ...prev, ...a })),
      () => {},
    );
    return () => {
      active = false;
    };
  }, [profil, rows]);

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
              onClick={() => setParams(boardParams(game.slug, m.id, period), { replace: true })}
            >
              {m.name}
            </button>
          ))}
        </nav>
      )}

      {periodTabs && scoreId && (
        <nav className="tabs board-tabs board-period" aria-label="Vrijeme">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={p.id === period ? 'tab active' : 'tab'}
              aria-current={p.id === period ? 'page' : undefined}
              onClick={() => setParams(boardParams(game.slug, scoreId, p.id), { replace: true })}
            >
              {p.name}
            </button>
          ))}
        </nav>
      )}
      {weekly && <p className="muted center board-note">Nova sedmica počinje u ponedjeljak.</p>}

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
          {weekly ? 'Ove sedmice još' : 'Još'} niko nije {byWins ? 'pobijedio' : 'igrao'}. Budi prvi!
        </div>
      ) : (
        <ol className="board-list">
          {rows.map((r) => {
            const cls = r.userId === user?.id ? 'board-row me' : 'board-row';
            const cells = (
              <>
                <span className={r.rank <= 3 ? `board-rank board-medal board-medal-${r.rank}` : 'board-rank'}>{r.rank}</span>
                {profil && (
                  <Avatar
                    userId={r.userId}
                    ime={r.username}
                    avatar={avatari[r.userId]?.avatar}
                    boja={avatari[r.userId]?.boja}
                    okvir={avatari[r.userId]?.okvir ?? 0}
                    size={36}
                  />
                )}
                <span className="board-name">{r.username}</span>
                <span className="board-score">{custom ? custom.format(r.value) : r.value.toLocaleString('bs-BA')}</span>
              </>
            );
            return (
              <li key={r.userId} className={profil ? 'board-li' : cls}>
                {profil ? (
                  <Link to={`/profil/${encodeURIComponent(r.username)}`} className={`${cls} board-row-ava`}>
                    {cells}
                  </Link>
                ) : (
                  cells
                )}
              </li>
            );
          })}
        </ol>
      )}

      <Link to={`/${game.slug}`} className="btn btn-primary board-play">
        Igraj
      </Link>
    </main>
  );
}
