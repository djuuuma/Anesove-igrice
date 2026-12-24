import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { games } from '../games/registry';
import { useAuth } from '../auth/useAuth';
import { doNovogIzazova, juce, kratkiDatum, napredakIzazova, satTekst, tekstDoNovog, type Izazov } from '../lib/dnevni';
import { fetchIzazov } from '../lib/dnevniApi';
import { dostignucaUkljucena } from '../lib/dostignuca';
import { fetchAvatari, type AvatarPodaci } from '../lib/dostignucaApi';
import { gameForScore, scoreName } from '../lib/gameModes';
import { Avatar } from './Avatar';
import { podsjetnik } from './DnevnaKartica';
import { Icon } from './Icon';
import { useDanas } from './useDanas';

/** Odbrojavanje se osvježi svakih pola minute. */
const TIK_MS = 30_000;

/**
 * Stranica `/dnevni`: cilj dana i ko ga je ispunio, za danas i juče (`?dan=juce`). Plan:
 * docs/plan-dnevni-cilj.md.
 */
export function Dnevni() {
  const [params, setParams] = useSearchParams();
  const jucer = params.get('dan') === 'juce';
  const danas = useDanas();
  const { user, status } = useAuth();
  const signedIn = status === 'signedIn';
  // undefined = učitava se, null = za taj dan nema cilja.
  const [izazov, setIzazov] = useState<Izazov | null | undefined>(undefined);
  const [error, setError] = useState(false);
  const profil = signedIn && dostignucaUkljucena();
  const [avatari, setAvatari] = useState<Record<string, AvatarPodaci>>({});
  const [, setTik] = useState(0);

  useEffect(() => {
    if (jucer) return;
    const t = setInterval(() => setTik((n) => n + 1), TIK_MS);
    return () => clearInterval(t);
  }, [jucer]);

  const load = useCallback(() => {
    if (!signedIn) return () => {};
    let active = true;
    setError(false);
    setIzazov(undefined);
    fetchIzazov(jucer ? juce(danas) : null).then(
      (i) => active && setIzazov(i),
      () => active && setError(true),
    );
    return () => {
      active = false;
    };
  }, [jucer, danas, signedIn]);

  useEffect(() => load(), [load]);

  useEffect(() => {
    if (!profil || !izazov?.igraci.length) return;
    let active = true;
    fetchAvatari(izazov.igraci.map((i) => i.id)).then(
      (a) => active && setAvatari((prev) => ({ ...prev, ...a })),
      () => {},
    );
    return () => {
      active = false;
    };
  }, [profil, izazov]);

  const game = izazov ? gameForScore(games, izazov.igra) : null;

  return (
    <main className="home board dnevni">
      <header className="board-bar">
        <Link to="/" className="icon-btn" aria-label="Nazad">
          ←
        </Link>
        <h1>
          <Icon name="kalendar" /> Dnevni izazov
        </h1>
      </header>

      <nav className="tabs board-tabs board-period" aria-label="Dan">
        {[false, true].map((j) => (
          <button
            key={String(j)}
            type="button"
            className={j === jucer ? 'tab active' : 'tab'}
            aria-current={j === jucer ? 'page' : undefined}
            onClick={() => setParams(j ? { dan: 'juce' } : {}, { replace: true })}
          >
            {j ? 'Juče' : 'Danas'} · {kratkiDatum(j ? juce(danas) : danas)}
          </button>
        ))}
      </nav>

      {!signedIn ? (
        <div className="notice">Prijavi se da igraš dnevni izazov i skupljaš XP.</div>
      ) : error ? (
        <div className="notice">
          <p>Izazov se nije mogao učitati.</p>
          <button type="button" className="btn btn-small" onClick={load}>
            Probaj ponovo
          </button>
        </div>
      ) : izazov === undefined ? (
        <p className="muted center">Učitavam…</p>
      ) : izazov === null ? (
        <div className="notice">Za taj dan nema izazova.</div>
      ) : (
        <>
          <section className="panel dnevni-cilj">
            {game && <img src={game.logo} alt="" width={64} height={64} />}
            <div>
              <b>{izazov.tekst}</b>
              <small>{game ? scoreName(game, izazov.igra) : 'Ažuriraj aplikaciju da igraš ovaj izazov.'}</small>
              <small>{izazov.ispunjen ? '✔ Ispunjeno' : napredakIzazova(izazov).tekst}</small>
            </div>
            <span className="izazov-xp">+{izazov.xp} XP</span>
          </section>
          {!jucer && <p className="muted center board-note">{tekstDoNovog(doNovogIzazova())}</p>}

          {izazov.igraci.length === 0 ? (
            <div className="notice">
              {jucer ? 'Juče niko nije ispunio izazov.' : 'Danas ga još niko nije ispunio. Budi prvi!'}
            </div>
          ) : (
            <ol className="board-list" aria-label="Ko je ispunio izazov">
              {izazov.igraci.map((r, n) => {
                const cls = r.id === user?.id ? 'board-row me' : 'board-row';
                const cells = (
                  <>
                    <span className="board-rank">{n + 1}</span>
                    {profil && (
                      <Avatar
                        userId={r.id}
                        ime={r.ime}
                        avatar={avatari[r.id]?.avatar}
                        boja={avatari[r.id]?.boja}
                        okvir={avatari[r.id]?.okvir ?? 0}
                        size={36}
                      />
                    )}
                    <span className="board-name">{r.ime}</span>
                    <span className="board-score">{satTekst(r.at)}</span>
                  </>
                );
                return (
                  <li key={r.id} className={profil ? 'board-li' : cls}>
                    {profil ? (
                      <Link to={`/profil/${encodeURIComponent(r.ime)}`} className={`${cls} board-row-ava`}>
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

          {!jucer && !izazov.ispunjen && game && (
            <Link to={`/${game.slug}`} state={podsjetnik(izazov)} className="btn btn-primary board-play">
              Igraj izazov
            </Link>
          )}
        </>
      )}
    </main>
  );
}
