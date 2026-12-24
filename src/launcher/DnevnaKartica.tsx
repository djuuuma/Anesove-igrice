import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { games } from '../games/registry';
import { broj, ispunjenoTekst, napredakIzazova, type Izazov } from '../lib/dnevni';
import { gameForScore } from '../lib/gameModes';
import { Broj } from './Broj';
import { Cilim } from './Cilim';
import { DoNovog } from './DoNovog';
import { Icon } from './Icon';
import { scenaIgre } from './scene';
import { useUlaz } from './UlazProvider';
import type { Korak, Slavlje } from './useSlavlje';

/** Šta „Igraj“ s kartice kaže igri da pokaže pri otvaranju (Play čita `state.izazov`). */
export const podsjetnik = (i: Pick<Izazov, 'tekst' | 'xp'>) => ({ izazov: `${i.tekst} · +${i.xp} XP` });

/**
 * Dnevni izazov na početnom ekranu: jedna igra i jedan cilj za sve, uz XP za nivo, i sedmica kao
 * ćilim (docs/plan-pocetna.md §4). Cilj se ispuni u običnoj partiji, pa kartica vodi pravo u igru.
 */
export function DnevnaKartica({
  izazov,
  greska,
  slavlje,
  korak,
}: {
  izazov: Izazov | null | undefined;
  greska: boolean;
  slavlje: Slavlje | null;
  korak: Korak;
}) {
  const otvori = useUlaz();
  if (izazov === null) return null;
  if (!izazov) {
    return (
      <section className="iz iz-prazan" aria-label="Dnevni izazov" aria-busy={!greska}>
        <Icon name="kalendar" /> {greska ? 'Dnevni izazov se učita čim bude interneta.' : 'Dnevni izazov…'}
      </section>
    );
  }

  const game = gameForScore(games, izazov.igra);
  if (!game) return null; // cilj za igru koju ova verzija nema
  // Dok se traka puni, kartica je još u starom stanju.
  const puni = korak === 'traka' && slavlje !== null;
  const ispunjen = izazov.ispunjen && !puni;
  const { udio, tekst } = napredakIzazova(puni ? slavlje.prije : izazov);
  const mod = game.modes?.find((m) => m.id === izazov.igra)?.name ?? game.name;
  const { a, b } = scenaIgre(game);
  const boja = `linear-gradient(135deg, ${a}, ${b})`;
  const broji = izazov.igraci.length;
  const novo = izazov.vrijednost === null;

  return (
    <section
      className={ispunjen ? 'iz iz-ok' : 'iz'}
      style={{ '--boja': boja, ...(ispunjen ? {} : { background: boja }) } as CSSProperties}
      aria-label="Dnevni izazov"
    >
      <Link
        to={ispunjen ? '/dnevni' : `/${game.slug}`}
        state={ispunjen ? undefined : podsjetnik(izazov)}
        onClick={ispunjen ? undefined : (e) => otvori(e, game, podsjetnik(izazov))}
        className="iz-link"
        aria-label={
          ispunjen
            ? `Dnevni izazov je ispunjen: ${izazov.tekst}. Pogledaj ko ga je ispunio`
            : `Igraj dnevni izazov: ${izazov.tekst}, ${mod}, ${izazov.xp} XP`
        }
      />
      <div className="iz-g">
        <div className="iz-logo">
          <img src={game.logo} alt="" width={64} height={64} />
          {ispunjen && <Pecat val={korak !== null} />}
          <span className="iz-xp">+{izazov.xp} XP</span>
        </div>
        <div className="iz-t">
          <small>Dnevni izazov · {mod}</small>
          <h2>{ispunjen ? ispunjenoTekst(izazov) : izazov.tekst}</h2>
          {ispunjen && <small>{izazov.tekst}</small>}
        </div>
        <div className="iz-dno">
          {ispunjen ? (
            <>
              <span className="iz-red">
                <DoNovog />
              </span>
              <span className="iz-cta">
                <Icon name="ljudi" /> Ko je ispunio: {broji}
              </span>
            </>
          ) : (
            <>
              <div>
                <div className="iz-traka">
                  <i style={{ transform: `scaleX(${puni ? 1 : udio})` }} />
                </div>
                <div className="iz-red">
                  <span>
                    {novo && izazov.mjera === 'bodovi' ? (
                      'Još nisi igrao danas'
                    ) : izazov.mjera === 'bodovi' ? (
                      <>
                        <Broj vrijednost={izazov.vrijednost ?? 0} od={puni ? (slavlje.prije.vrijednost ?? 0) : undefined} ms={450} /> /{' '}
                        {broj(izazov.cilj)}
                      </>
                    ) : (
                      tekst
                    )}
                  </span>
                  <Link to="/dnevni" className="iz-ko">
                    {broji === 0 ? (
                      'Budi prvi!'
                    ) : (
                      <>
                        <Icon name="ljudi" /> Ispunili: {broji}
                      </>
                    )}
                  </Link>
                </div>
              </div>
              <span className="iz-cta">{novo || izazov.mjera === 'partije' ? 'Igraj ▶' : 'Probaj opet ▶'}</span>
            </>
          )}
        </div>
      </div>
      <Cilim izazov={{ ...izazov, ispunjen }} />
    </section>
  );
}

/** Zlatni pečat ✔ na logu ispunjenog izazova; `val` = prsten kad udari (samo u slavlju). */
function Pecat({ val }: { val: boolean }) {
  return (
    <>
      {val && <span className="pecat-val" />}
      <svg className="pecat" viewBox="0 0 40 40" aria-hidden="true">
        <path d="M20 1l4 3.400 5-1.400 2 4.800 5 1.200-.4 5.200L39 18l-2.800 4.200 1 5-4.800 2-1.800 4.800-5.200-.4L21 38l-4-3.600-5.200 1-1.800-5-4.800-1.600.6-5.200L2 20l3.200-4L4.400 11l4.800-1.800L11.400 4l5.200.8z" fill="#f2b632" />
        <circle cx="20" cy="19.500" r="12.500" fill="#d99a1c" />
        <circle cx="20" cy="19.500" r="12.500" fill="none" stroke="#ffe39a" strokeWidth="1.200" strokeDasharray="1.500 2" />
        <path d="M14 20l4.500 4.500L27 15.500" fill="none" stroke="#fff8e0" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </>
  );
}
