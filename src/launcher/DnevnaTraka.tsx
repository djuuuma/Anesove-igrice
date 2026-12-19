import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { games } from '../games/registry';
import { useAuth } from '../auth/useAuth';
import { kratkiDatum, ucitajNeposlane } from '../lib/dnevni';
import { posaljiNeposlaneDnevne } from '../lib/dnevniSync';
import { fetchMyDaily } from '../lib/scores';
import { dnevneIgre, useDanas } from './dnevneIgre';
import { Icon } from './Icon';

/**
 * Traka „Dnevni izazov“ na početnom ekranu: dugme po igri iz izazova (plan §9). Stanje se čita
 * iz mojih redova u bazi i iz reda neposlanih rezultata; nedovršen pokušaj nastavlja igra sama.
 * Bez igara koje imaju izazov traka se ne pokazuje.
 */
export function DnevnaTraka() {
  const { status, user } = useAuth();
  const userId = status === 'signedIn' ? (user?.id ?? null) : null;
  const igre = useMemo(() => dnevneIgre(games), []);
  const dan = useDanas();
  // { igra: { dan: bodovi } }; null = učitava se.
  const [moji, setMoji] = useState<Record<string, Record<string, number>> | null>(null);
  const [cekaju, setCekaju] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!userId || igre.length === 0) return;
    let active = true;
    // Prvo pošalji ono što čeka, pa pročitaj stanje (da poslano odmah bude ✔).
    void posaljiNeposlaneDnevne(userId)
      .catch(() => 0)
      .then(() => {
        if (!active) return;
        setCekaju(new Set(ucitajNeposlane(userId, dan).filter((n) => n.dan === dan).map((n) => n.igra)));
        fetchMyDaily([dan]).then(
          (m) => active && setMoji(m),
          () => active && setMoji({}),
        );
      });
    return () => {
      active = false;
    };
  }, [userId, dan, igre.length]);

  if (igre.length === 0) return null;

  return (
    <section className="dnevni-traka" aria-label="Dnevni izazov">
      <Link to="/dnevni" className="dnevni-naslov">
        <Icon name="kalendar" /> Dnevni izazov · {kratkiDatum(dan)}
        <span className="dnevni-strelica" aria-hidden="true">
          ›
        </span>
      </Link>
      <ul className="dnevni-igre">
        {igre.map(({ igra, game, naziv }) => {
          const bodovi = moji?.[igra]?.[dan];
          const ceka = bodovi === undefined && cekaju.has(igra);
          const gotovo = bodovi !== undefined || ceka;
          return (
            <li key={igra}>
              <Link
                to={gotovo ? `/dnevni?igra=${igra}` : `/${game.slug}?dnevni=${igra}`}
                className={gotovo ? 'dnevni-igra dnevni-gotovo' : 'dnevni-igra'}
                style={{ background: game.accent }}
                aria-label={`${naziv}: ${gotovo ? (ceka ? 'rezultat čeka slanje' : `${bodovi} bodova`) : 'igraj izazov'}`}
              >
                <img src={game.logo} alt="" width={40} height={40} />
                <span className="dnevni-ime">{naziv}</span>
                <span className="dnevni-stanje">
                  {ceka ? 'čeka slanje' : bodovi !== undefined ? `✔ ${bodovi.toLocaleString('bs-BA')}` : 'Igraj ▶'}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
