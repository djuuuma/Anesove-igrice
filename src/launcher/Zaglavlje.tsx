import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { dostignucaUkljucena, imeNivoa, napredakNivoa } from '../lib/dostignuca';
import { imaNevidjeno, type AvatarPodaci } from '../lib/dostignucaApi';
import { Avatar } from './Avatar';
import { Icon } from './Icon';
import { pozdrav } from './plocica';
import { mirno } from './pokret';

/**
 * Zaglavlje početnog ekrana: pozdrav, avatar i nivo (vodi na profil) i Postavke. `uid` null = gost.
 * Dok se nivo ne zna, njegovo mjesto je prazno.
 */
export function Zaglavlje({
  uid,
  ime,
  ja,
  bodovi,
  plus = null,
}: {
  uid: string | null;
  ime: string;
  ja: AvatarPodaci | null;
  /** XP koji se prikazuje (u slavlju kratko stari); null = nepoznato. */
  bodovi: number | null;
  /** „+10 XP“ uz nivo dok traje slavlje. */
  plus?: number | null;
}) {
  const rijeci = pozdrav(new Date().getHours());
  if (!uid) {
    return (
      <header className="zaglavlje">
        <Link to="/prijava" className="zaglavlje-ja">
          <span className="avatar zaglavlje-gost" aria-hidden="true">
            ?
          </span>
          <div className="zaglavlje-tekst">
            <h1 className="pozdrav">{rijeci}!</h1>
            <small>Gost · rezultati se ne čuvaju</small>
          </div>
        </Link>
        <Postavke />
      </header>
    );
  }

  const nivoi = dostignucaUkljucena();
  const novo = nivoi && !!ja && imaNevidjeno(uid, ja.najnovija);
  const nivo = bodovi === null ? null : napredakNivoa(bodovi).nivo;
  return (
    <header className="zaglavlje">
      <Link to={nivoi ? '/profil' : '/postavke'} className="zaglavlje-ja" aria-label={`${ime}${nivo ? `, nivo ${nivo}` : ''}, moj profil${novo ? ', ima nova značka' : ''}`}>
        <Avatar userId={uid} ime={ime} avatar={ja?.avatar} boja={ja?.boja} okvir={ja?.okvir ?? 0} size={48} tackica={novo} />
        <div className="zaglavlje-tekst">
          {/* Kad oboje ne stane u red, ostaje samo ime. */}
          <h1 className="pozdrav">
            <span>{rijeci},</span>
            <em>{ime}</em>
          </h1>
          {nivoi && (
            <>
              <small>
                {nivo === null ? ' ' : `Nivo ${nivo} · ${imeNivoa(nivo)}`}
                {plus !== null && <span className="nivo-plus">+{plus} XP</span>}
              </small>
              <NivoTraka bodovi={bodovi} />
            </>
          )}
        </div>
      </Link>
      <Postavke />
    </header>
  );
}

function Postavke() {
  return (
    <Link to="/postavke" className="zaglavlje-postavke" aria-label="Postavke">
      <Icon name="postavke" />
    </Link>
  );
}

const udio = (bodovi: number) => {
  const n = napredakNivoa(bodovi);
  return (bodovi - n.od) / (n.do - n.od);
};

/** XP do sljedećeg nivoa. Kad XP poraste, traka se dopuni (preko novog nivoa: do kraja, pa iz početka). */
function NivoTraka({ bodovi }: { bodovi: number | null }) {
  const traka = useRef<HTMLElement>(null);
  const zadnji = useRef(bodovi);

  useEffect(() => {
    const od = zadnji.current;
    zadnji.current = bodovi;
    if (od === null || bodovi === null || bodovi <= od || mirno()) return;
    const skala = (x: number) => `scaleX(${x})`;
    const noviNivo = napredakNivoa(bodovi).nivo > napredakNivoa(od).nivo;
    const a = traka.current?.animate?.(
      noviNivo
        ? [
            { transform: skala(udio(od)) },
            { transform: skala(1), offset: 0.5 },
            { transform: skala(0), offset: 0.5 },
            { transform: skala(udio(bodovi)) },
          ]
        : [{ transform: skala(udio(od)) }, { transform: skala(udio(bodovi)) }],
      { duration: noviNivo ? 900 : 500, easing: noviNivo ? 'ease-out' : 'cubic-bezier(.23,1,.32,1)' },
    );
    return () => a?.cancel();
  }, [bodovi]);

  return (
    <span className="nivo-traka" aria-hidden="true">
      <i ref={traka} style={{ transform: `scaleX(${bodovi === null ? 0 : udio(bodovi)})` }} />
    </span>
  );
}
