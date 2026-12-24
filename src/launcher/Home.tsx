import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { DnevnaKartica } from './DnevnaKartica';
import { Polica } from './Polica';
import { Scena } from './Scena';
import { useDanas } from './useDanas';
import { usePocetna } from './usePocetna';
import { useSlavlje, type Korak } from './useSlavlje';
import { Zaglavlje } from './Zaglavlje';

/** Klase slavlja (pocetna.css): šta se u kojem koraku pokrene. */
const KLASA: Record<NonNullable<Korak>, string> = {
  traka: 'slavi-traka',
  pecat: 'slavi',
  nivo: 'slavi stiglo',
  gotovo: 'slavi-kraj',
};

/** Početni ekran (docs/plan-pocetna.md): Sarajevo, nivo, dnevni izazov i sve igre. */
export function Home() {
  const { user, status, profile } = useAuth();
  const uid = status === 'signedIn' ? (user?.id ?? null) : null;
  // Ključ po igraču: drugi igrač = potpuno novo stanje.
  return <Pocetna key={uid ?? 'gost'} uid={uid} ime={profile?.username ?? '…'} />;
}

function Pocetna({ uid, ime }: { uid: string | null; ime: string }) {
  const ekran = useRef<HTMLElement>(null);
  const navigate = useNavigate();
  const { state } = useLocation();
  // Upravo se prijavio → dijelovi ekrana „ulete“. Samo jednom: oznaka se briše iz istorije, pa se
  // ne ponavlja na sistemsko Nazad.
  const [entered] = useState(() => (state as { entered?: boolean } | null)?.entered === true);
  useEffect(() => {
    if (entered) navigate('/', { replace: true, state: null });
  }, [entered, navigate]);

  const { zapis, izazov, greska, slavlje } = usePocetna(uid, useDanas());
  const korak = useSlavlje(slavlje, ekran);
  // XP se dopuni tek kad „+10 XP“ stigne do nivoa.
  const prijeNivoa = slavlje !== null && (korak === 'traka' || korak === 'pecat');
  const bodovi = prijeNivoa ? slavlje.bodoviPrije : (zapis.ja?.bodovi ?? null);

  const klase = ['home', 'pocetna', entered && 'home-enter', korak && KLASA[korak]].filter(Boolean).join(' ');
  return (
    <>
      <Scena />
      <main ref={ekran} className={klase}>
        <Zaglavlje uid={uid} ime={ime} ja={zapis.ja} bodovi={bodovi} plus={korak === 'nivo' ? slavlje?.poslije.xp : null} />
        <div className="scena-mjesto" />
        <DnevnaKartica izazov={izazov} greska={greska} slavlje={slavlje} korak={korak} />
        <Polica uid={uid} zapis={zapis} />
      </main>
    </>
  );
}
