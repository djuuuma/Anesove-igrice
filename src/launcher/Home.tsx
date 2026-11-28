import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { games } from '../games/registry';
import { useAuth } from '../auth/useAuth';
import { fetchPersonalBests } from '../lib/scores';
import { UserBar } from './UserBar';

export function Home() {
  const { user, status } = useAuth();
  const userId = user?.id ?? null;
  const [bests, setBests] = useState<Record<string, number> | null>(null);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    fetchPersonalBests(userId).then(
      (b) => active && setBests(b),
      () => active && setBests({}),
    );
    return () => {
      active = false;
    };
  }, [userId]);

  const signedIn = status === 'signedIn';

  return (
    <main className="home">
      <UserBar />
      <h1>Anesove igrice</h1>
      <ul className="cards">
        {games.map((g) => {
          const best = bests?.[g.slug];
          return (
            <li key={g.slug} className="card" style={{ background: g.accent }}>
              <Link to={`/${g.slug}`} className="card-main">
                <img src={g.logo} alt="" className="card-logo" width={72} height={72} />
                <span className="card-text">
                  <span className="card-name">{g.name}</span>
                  <span className="card-desc">{g.description}</span>
                </span>
              </Link>
              {signedIn && (
                <div className="card-foot">
                  <span className="card-best">
                    🏅 Rekord: {bests === null ? '…' : best !== undefined ? best : '—'}
                  </span>
                  <Link to={`/${g.slug}/rang-lista`} className="pill">
                    🏆 Rang-lista
                  </Link>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
