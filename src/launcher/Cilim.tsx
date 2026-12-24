import { danas, sedmicaIzazova, type Izazov, type StanjeDana } from '../lib/dnevni';
import { rombNiti } from './romb';

const DANI = [
  ['P', 'ponedjeljak'],
  ['U', 'utorak'],
  ['S', 'srijeda'],
  ['Č', 'četvrtak'],
  ['P', 'petak'],
  ['S', 'subota'],
  ['N', 'nedjelja'],
] as const;

const NITI = { __html: rombNiti() };

function Dan({ stanje }: { stanje: StanjeDana }) {
  if (stanje === 'ispunjen') {
    return <svg aria-hidden="true" className="cilim-romb" viewBox="0 0 9 9" shapeRendering="crispEdges" dangerouslySetInnerHTML={NITI} />;
  }
  if (stanje === 'propusten') {
    return (
      <svg aria-hidden="true" viewBox="0 0 9 9">
        <path d="M4.5 1.4 7.6 4.5 4.5 7.6 1.4 4.5Z" fill="#35090f" />
        <path d="M3.6 4.5h1.8" stroke="#a8747a" strokeWidth=".6" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 9 9">
      <path d="M4.5 1 8 4.5 4.5 8 1 4.5Z" fill="none" stroke="currentColor" strokeWidth=".55" strokeDasharray=".9 .7" />
    </svg>
  );
}

/** Sedmica dnevnog izazova kao ćilim: ispunjen dan je utkan romb (docs/plan-pocetna.md §4). */
export function Cilim({ izazov }: { izazov: Pick<Izazov, 'dan' | 'sedmica' | 'od' | 'ispunjen'> }) {
  const { dan, od, ispunjen } = izazov;
  // Današnji dan prati karticu i kad zapis sedmice kasni.
  const sedmica = izazov.sedmica.filter((d) => d !== dan).concat(ispunjen ? dan : []);
  return (
    <ol className="cilim" aria-label="Izazovi ove sedmice">
      {sedmicaIzazova(dan, sedmica, od).map((d, i) => {
        const jeDanas = d.dan === dan;
        const opis = [
          jeDanas && (dan === danas() ? 'danas' : ''),
          d.stanje === 'ispunjen' && 'ispunjen',
          d.stanje === 'propusten' && 'propušten',
          d.dan > dan && 'tek dolazi',
        ].filter(Boolean);
        return (
          <li
            key={d.dan}
            className={`${d.stanje}${jeDanas ? ' danas' : ''}`}
            aria-label={`${DANI[i][1]}${opis.length ? `: ${opis.join(', ')}` : ''}`}
          >
            <Dan stanje={d.stanje} />
            <small aria-hidden="true">{DANI[i][0]}</small>
          </li>
        );
      })}
    </ol>
  );
}
