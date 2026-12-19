import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { games } from '../games/registry';
import { useAuth } from '../auth/useAuth';
import { doNovogIzazova, juce, kratkiDatum, tekstDoNovog, trajanje, ucitajNeposlane } from '../lib/dnevni';
import { dostignucaUkljucena } from '../lib/dostignuca';
import { fetchAvatari, type AvatarPodaci } from '../lib/dostignucaApi';
import { fetchDailyLeaderboard, type DailyRow } from '../lib/scores';
import { Avatar } from './Avatar';
import { dnevneIgre, useDanas } from './dnevneIgre';
import { Icon } from './Icon';

/** Odbrojavanje se osvježi svakih pola minute. */
const TIK_MS = 30_000;

/**
 * Stranica `/dnevni`: lista dnevnog izazova po igri, za danas i juče (plan §9). Igra se bira
 * tabom (`?igra=`), dan drugim tabom (`?dan=juce`).
 */
export function Dnevni() {
  const igre = useMemo(() => dnevneIgre(games), []);
  const [params, setParams] = useSearchParams();
  const izabrana = igre.find((i) => i.igra === params.get('igra')) ?? igre[0] ?? null;
  const jucer = params.get('dan') === 'juce';
  const danas = useDanas();
  const dan = jucer ? juce(danas) : danas;
  const { user, status } = useAuth();
  const signedIn = status === 'signedIn';
  const [rows, setRows] = useState<DailyRow[] | null>(null);
  const [error, setError] = useState(false);
  const profil = signedIn && dostignucaUkljucena();
  const [avatari, setAvatari] = useState<Record<string, AvatarPodaci>>({});
  const [, setTik] = useState(0);

  useEffect(() => {
    if (jucer) return;
    const t = setInterval(() => setTik((n) => n + 1), TIK_MS);
    return () => clearInterval(t);
  }, [jucer]);

  const igra = izabrana?.igra ?? null;
  const load = useCallback(() => {
    if (!igra || !signedIn) return () => {};
    let active = true;
    setError(false);
    setRows(null);
    fetchDailyLeaderboard(igra, dan).then(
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
  }, [igra, dan, signedIn]);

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

  const postavi = (igraId: string, juceTab: boolean) => {
    const p = new URLSearchParams();
    if (igraId !== igre[0]?.igra) p.set('igra', igraId);
    if (juceTab) p.set('dan', 'juce');
    setParams(p, { replace: true });
  };

  const moj = rows?.find((r) => r.userId === user?.id) ?? null;
  const ceka =
    !!user && !!igra && !moj && ucitajNeposlane(user.id, danas).some((n) => n.igra === igra && n.dan === dan);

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

      {!izabrana ? (
        <div className="notice">Dnevni izazov još nije dostupan.</div>
      ) : (
        <>
          <p className="muted center board-note">
            Svi danas igraju istu podjelu. Računa se prvi završeni pokušaj.
          </p>

          {igre.length > 1 && (
            <nav className="tabs board-tabs" aria-label="Igra">
              {igre.map((i) => (
                <button
                  key={i.igra}
                  type="button"
                  className={i.igra === igra ? 'tab active' : 'tab'}
                  aria-current={i.igra === igra ? 'page' : undefined}
                  onClick={() => postavi(i.igra, jucer)}
                >
                  {i.naziv}
                </button>
              ))}
            </nav>
          )}

          <nav className="tabs board-tabs board-period" aria-label="Dan">
            {[false, true].map((j) => (
              <button
                key={String(j)}
                type="button"
                className={j === jucer ? 'tab active' : 'tab'}
                aria-current={j === jucer ? 'page' : undefined}
                onClick={() => postavi(izabrana.igra, j)}
              >
                {j ? 'Juče' : 'Danas'} · {kratkiDatum(j ? juce(danas) : danas)}
              </button>
            ))}
          </nav>
          {!jucer && <p className="muted center board-note">{tekstDoNovog(doNovogIzazova())}</p>}

          {status === 'unconfigured' ? (
            <div className="notice">Prijavi se da uđeš na dnevnu listu.</div>
          ) : rows === null ? (
            <p className="muted center">Učitavam…</p>
          ) : error ? (
            <div className="notice">
              <p>Lista se nije mogla učitati.</p>
              <button type="button" className="btn btn-small" onClick={load}>
                Probaj ponovo
              </button>
            </div>
          ) : rows.length === 0 ? (
            <div className="notice">
              {jucer ? 'Juče niko nije završio izazov.' : 'Danas još niko nije završio izazov. Budi prvi!'}
            </div>
          ) : (
            <ol className="board-list">
              {rows.map((r) => {
                const cls = r.userId === user?.id ? 'board-row dnevni-row me' : 'board-row dnevni-row';
                const cells = (
                  <>
                    <span className={r.rank <= 3 ? `board-rank board-medal board-medal-${r.rank}` : 'board-rank'}>
                      {r.rank}
                    </span>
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
                    <span className="dnevni-vrijeme">{trajanje(r.durationMs)}</span>
                    <span className="board-score">{r.value.toLocaleString('bs-BA')}</span>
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

          {ceka && <p className="muted center board-note">Tvoj rezultat čeka internet da se pošalje.</p>}
          {!jucer && !moj && !ceka && (
            <Link to={`/${izabrana.game.slug}?dnevni=${izabrana.igra}`} className="btn btn-primary board-play">
              Igraj izazov
            </Link>
          )}
        </>
      )}
    </main>
  );
}
