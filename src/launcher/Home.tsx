import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { games } from '../games/registry';
import { useAuth } from '../auth/useAuth';
import { fetchPersonalBests } from '../lib/scores';
import { rankValueLoader, showsModeBests } from './cardValue';
import { Icon } from './Icon';
import { UserBar } from './UserBar';

export function Home() {
  const { user, status, profile } = useAuth();
  // Upravo se prijavio → pozdrav i kartice „ulete“ jedno za drugim.
  const entered = (useLocation().state as { entered?: boolean } | null)?.entered === true;
  const userId = user?.id ?? null;
  const [bests, setBests] = useState<Record<string, number> | null>(null);
  // Igre čija rang-lista ne broji najbolji rezultat: { slug: tekst za karticu ili null }.
  const [ranked, setRanked] = useState<Record<string, string | null>>({});

  useEffect(() => {
    if (!userId) return;
    let active = true;
    fetchPersonalBests(userId).then(
      (b) => active && setBests(b),
      () => active && setBests({}),
    );
    for (const g of games) {
      const load = rankValueLoader(g);
      if (!load) continue;
      const show = (v: string | null) => active && setRanked((r) => ({ ...r, [g.slug]: v }));
      load().then(show, () => show(null));
    }
    return () => {
      active = false;
    };
  }, [userId]);

  const signedIn = status === 'signedIn';
  const name = signedIn ? profile?.username : null;

  return (
    <main className={entered ? 'home home-enter' : 'home'}>
      {/* Bombone koje plutaju u pozadini (samo ukras) */}
      <div className="bubbles" aria-hidden="true">
        <span className="b1" />
        <span className="b2" />
        <span className="b3" />
        <span className="b4" />
      </div>

      <UserBar />
      <h1 className="hello">
        Zdravo{name ? (
          <>
            , <b>{name}</b>!
          </>
        ) : (
          '!'
        )}
        <br />
        Šta igramo?
      </h1>

      <ul className="cards">
        {games.map((g) => {
          const bestOf = (id: string) => (bests === null ? '…' : (bests[id] ?? '—'));
          // Isto što i rang-lista: rekord, ili npr. „8 pobjeda“ / „Nivo 26“.
          const value = rankValueLoader(g)
            ? g.slug in ranked
              ? (ranked[g.slug] ?? '—')
              : '…'
            : bestOf(g.slug);
          return (
            <li key={g.slug} className="card" style={{ background: g.accent }}>
              {/* Cijela kartica je link na igru; rang-lista je posebno dugme iznad njega. */}
              <Link to={`/${g.slug}`} className="card-main" aria-label={`Igraj: ${g.name}`} />
              <img src={g.logo} alt="" className="card-logo" width={112} height={112} />
              <div className="card-body">
                <span className="card-name">{g.name}</span>
                {g.description && <span className="card-desc">{g.description}</span>}
                <div className="card-row">
                  {signedIn ? (
                    <span className="card-best">
                      {showsModeBests(g) ? (
                        (g.modes ?? []).map((m) => (
                          <span key={m.id} className="card-mode">
                            {m.name} <b>{bestOf(m.id)}</b>
                          </span>
                        ))
                      ) : (
                        <>
                          <Icon name="rekord" /> {value}
                        </>
                      )}
                    </span>
                  ) : (
                    <span />
                  )}
                  <span className="card-play">Igraj ▶</span>
                </div>
              </div>
              {signedIn && (
                <Link to={`/${g.slug}/rang-lista`} className="card-lb">
                  <Icon name="trofej" /> Rang-lista
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
