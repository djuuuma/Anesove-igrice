import { useEffect, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { games } from '../games/registry';
import { useAuth } from '../auth/useAuth';
import { napredakIzazova, type Izazov } from '../lib/dnevni';
import { fetchIzazov, zapamcenIzazov, zapamtiIzazov } from '../lib/dnevniApi';
import { gameForScore, scoreName } from '../lib/gameModes';
import { Icon } from './Icon';
import { useDanas } from './useDanas';

/** Šta „Igraj“ s kartice kaže igri da pokaže pri otvaranju (Play čita `state.izazov`). */
export const podsjetnik = (i: Pick<Izazov, 'tekst' | 'xp'>) => ({ izazov: `${i.tekst} · +${i.xp} XP` });

/**
 * Dnevni izazov na početnom ekranu: jedna igra i jedan cilj za sve, uz XP za nivo. Cilj se ispuni
 * u običnoj partiji, pa kartica vodi pravo u igru. Prvo se pokaže zadnje poznato stanje s
 * telefona, pa svježe iz baze. Gost nema nivo, pa ni karticu.
 */
export function DnevnaKartica() {
  const { status, user } = useAuth();
  const userId = status === 'signedIn' ? (user?.id ?? null) : null;
  const dan = useDanas();
  // undefined = učitava se, null = danas nema cilja.
  const [izazov, setIzazov] = useState<Izazov | null | undefined>(undefined);
  const [greska, setGreska] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    const zapamcen = zapamcenIzazov(userId, dan);
    setIzazov(zapamcen ?? undefined);
    setGreska(false);
    fetchIzazov().then(
      (i) => {
        if (i) zapamtiIzazov(userId, i);
        if (active) setIzazov(i);
      },
      (err: unknown) => {
        console.warn('Dnevni izazov nije učitan:', err);
        if (active) setGreska(true);
      },
    );
    return () => {
      active = false;
    };
  }, [userId, dan]);

  if (!userId || izazov === null) return null;
  if (!izazov) {
    return (
      <section className="izazov izazov-prazan" aria-label="Dnevni izazov" aria-busy={!greska}>
        <Icon name="kalendar" /> {greska ? 'Dnevni izazov se učita čim bude interneta.' : 'Dnevni izazov…'}
      </section>
    );
  }

  const game = gameForScore(games, izazov.igra);
  if (!game) return null; // cilj za igru koju ova verzija nema
  const { udio, tekst } = napredakIzazova(izazov);
  const { ispunjen, igraci } = izazov;
  return (
    <section
      className={ispunjen ? 'izazov izazov-ispunjen' : 'izazov'}
      style={{ background: game.accent }}
      aria-label="Dnevni izazov"
    >
      <Link
        to={ispunjen ? '/dnevni' : `/${game.slug}`}
        state={ispunjen ? undefined : podsjetnik(izazov)}
        className="card-main"
        aria-label={
          ispunjen
            ? `Dnevni izazov je ispunjen: ${izazov.tekst}. Pogledaj ko ga je ispunio`
            : `Igraj dnevni izazov: ${izazov.tekst}, ${scoreName(game, izazov.igra)}, ${izazov.xp} XP`
        }
      />
      <div className="izazov-vrh">
        <span className="izazov-naslov">
          <Icon name="kalendar" /> Dnevni izazov
        </span>
        <span className="izazov-xp">
          {ispunjen && '✔ '}+{izazov.xp} XP
        </span>
      </div>
      <div className="izazov-cilj">
        <img src={game.logo} alt="" width={64} height={64} />
        <div>
          <b>{izazov.tekst}</b>
          <small>
            {scoreName(game, izazov.igra)} · {ispunjen ? 'ispunjeno!' : tekst}
          </small>
        </div>
      </div>
      <div className="izazov-traka" style={{ '--udio': udio } as CSSProperties}>
        <i />
      </div>
      <div className="izazov-dno">
        <Link to="/dnevni" className="izazov-ko">
          <Icon name="ljudi" /> {igraci.length === 0 ? 'Budi prvi!' : `Ispunili: ${igraci.length}`}
        </Link>
        {ispunjen ? (
          <span className="izazov-sutra">Novi izazov sutra</span>
        ) : (
          <span className="card-play">{izazov.vrijednost === null ? 'Igraj ▶' : 'Probaj opet ▶'}</span>
        )}
      </div>
    </section>
  );
}
