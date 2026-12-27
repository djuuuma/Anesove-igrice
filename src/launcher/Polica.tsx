import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { games } from '../games/registry';
import type { GameModule } from '../games/types';
import type { ZapisPocetne } from '../lib/pocetna';
import { Broj } from './Broj';
import { Icon } from './Icon';
import { oznakaPlocice, type Oznaka } from './plocica';
import { mirno } from './pokret';
import { hasSavedRun } from './savedRun';
import { scenaIgre } from './scene';
import { ulazSeOtvara } from './ulaz';
import { useUlaz } from './UlazProvider';

/** Živa polica: svakih toliko jedna vidljiva pločica odigra svoju radnju. */
const RADNJA_SVAKIH_MS = 4500;
/** Najduža radnja traje 1,1 s. */
const RADNJA_MS = 1250;
/** Poslije dodira polica se smiri. */
const MIR_MS = 4000;

/** Sve igre kao male scene, 2 ili 3 u redu (docs/plan-pocetna.md §3a). */
export function Polica({ uid, zapis }: { uid: string | null; zapis: ZapisPocetne }) {
  const lista = useRef<HTMLUListElement>(null);
  // Igre sa započetom partijom ovog igrača (ili gosta): pločica pokazuje „Nastavi“.
  const zapocete = useMemo(() => new Set(games.filter((g) => hasSavedRun(g, uid)).map((g) => g.slug)), [uid]);

  useEffect(() => {
    if (mirno()) return;
    let dodir = -MIR_MS;
    let red = 0;
    const gasi = new Set<ReturnType<typeof setTimeout>>();
    const onDodir = () => (dodir = performance.now());
    window.addEventListener('pointerdown', onDodir, true);
    const t = setInterval(() => {
      if (document.hidden || ulazSeOtvara() || performance.now() - dodir < MIR_MS) return;
      const vidljive = [...(lista.current?.children ?? [])].filter((li) => {
        const r = li.getBoundingClientRect();
        return r.top > 0 && r.bottom < window.innerHeight + 20;
      });
      const li = vidljive[red++ % vidljive.length];
      if (!li) return;
      li.classList.add('zivi');
      const g = setTimeout(() => {
        li.classList.remove('zivi');
        gasi.delete(g);
      }, RADNJA_MS);
      gasi.add(g);
    }, RADNJA_SVAKIH_MS);
    return () => {
      clearInterval(t);
      gasi.forEach(clearTimeout);
      window.removeEventListener('pointerdown', onDodir, true);
    };
  }, []);

  return (
    <ul ref={lista} className="polica" aria-label="Igre">
      {games.map((g) => (
        <Plocica key={g.slug} game={g} nastavi={zapocete.has(g.slug)} oznaka={uid ? oznakaPlocice(g, zapis) : null} />
      ))}
    </ul>
  );
}

/** `oznaka` null = gost ili igra bez rang-liste: nema rezultata ni trofeja. */
function Plocica({ game, nastavi, oznaka }: { game: GameModule; nastavi: boolean; oznaka: Oznaka | null }) {
  const otvori = useUlaz();
  const s = scenaIgre(game);
  const samoTrofej = nastavi || oznaka?.vrsta === 'nepoznato';
  return (
    <li className="ploc" data-igra={game.slug} style={{ '--a': s.a, '--b': s.b, '--rub': s.rub } as CSSProperties}>
      <Link
        to={`/${game.slug}`}
        className="ploc-link"
        aria-label={`${nastavi ? 'Nastavi' : 'Igraj'}: ${game.name}`}
        onClick={(e) => otvori(e, game)}
      >
        <span className="ploc-bg" aria-hidden="true">
          <svg viewBox="0 0 165 112" dangerouslySetInnerHTML={{ __html: s.pozadina }} />
        </span>
        <span className="ploc-sc" aria-hidden="true">
          <svg className="junak" viewBox="0 0 104 126" dangerouslySetInnerHTML={{ __html: s.junak }} />
        </span>
        <span className="ploc-ime">
          {(s.redovi ?? [game.name]).map((r) => (
            <span key={r}>{r}</span>
          ))}
        </span>
      </Link>
      <span className="ploc-dno">
        {nastavi && <span className="ploc-nastavi">Nastavi ▶</span>}
        {oznaka?.vrsta === 'nije-igrao' && !nastavi ? (
          <span className="ploc-znak ploc-novo">Još nisi igrao</span>
        ) : (
          oznaka && (
            <Link
              to={`/${game.slug}/rang-lista`}
              className={samoTrofej ? 'ploc-znak ploc-trofej' : 'ploc-znak'}
              aria-label={`Rang-lista: ${game.name}`}
            >
              <Icon name="trofej" />
              {!samoTrofej && <Vrijednost oznaka={oznaka} />}
            </Link>
          )
        )}
      </span>
    </li>
  );
}

function Vrijednost({ oznaka }: { oznaka: Oznaka }) {
  if (oznaka.vrsta === 'tekst') return <span className="ploc-mod">{oznaka.tekst}</span>;
  if (oznaka.vrsta !== 'rekord') return null;
  return (
    <>
      {oznaka.mod && <span className="ploc-mod">{oznaka.mod}</span>}
      <b>
        <Broj key={oznaka.id} vrijednost={oznaka.bodovi} />
      </b>
    </>
  );
}
