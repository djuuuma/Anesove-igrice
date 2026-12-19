import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { dostignucaUkljucena, imeNivoa, nivoIzBodova } from '../lib/dostignuca';
import { fetchAvatari, imaNevidjeno, type AvatarPodaci } from '../lib/dostignucaApi';
import { Avatar } from './Avatar';
import { Icon } from './Icon';

/** Zaglavlje početnog ekrana: ko je prijavljen + odjava (sa značkama: avatar i nivo → profil). */
export function UserBar() {
  const { status, profile, user, signOut } = useAuth();
  const profil = status === 'signedIn' && dostignucaUkljucena();
  const uid = user?.id ?? null;
  const [ja, setJa] = useState<AvatarPodaci | null>(null);

  useEffect(() => {
    if (!profil || !uid) return;
    let active = true;
    fetchAvatari([uid]).then(
      (a) => active && setJa(a[uid] ?? null),
      () => {},
    );
    return () => {
      active = false;
    };
  }, [profil, uid]);

  if (status === 'unconfigured') {
    return (
      <div className="userbar">
        <span className="who">Gost</span>
        <div className="userbar-actions">
          <SettingsLink />
          <Link to="/prijava" className="btn btn-small">
            Info
          </Link>
        </div>
      </div>
    );
  }

  const name = profile?.username ?? '…';
  if (profil && uid) {
    const nivo = nivoIzBodova(ja?.bodovi ?? 0);
    const novo = !!ja && imaNevidjeno(uid, ja.najnovija);
    return (
      <div className="userbar userbar-profil">
        <Link to="/profil" className="userbar-ja" aria-label={`Moj profil${novo ? ', ima nova značka' : ''}`}>
          <Avatar userId={uid} ime={name} avatar={ja?.avatar} boja={ja?.boja} okvir={ja?.okvir ?? 0} tackica={novo} />
          <span className="userbar-ime">
            {name}
            <small>
              Nivo {nivo} · {imeNivoa(nivo)}
            </small>
          </span>
        </Link>
        <div className="userbar-actions">
          <SettingsLink />
          <button type="button" className="btn btn-small" onClick={() => void signOut()}>
            Odjava
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="userbar">
      <span className="who">{name}</span>
      <div className="userbar-actions">
        <SettingsLink />
        <button type="button" className="btn btn-small" onClick={() => void signOut()}>
          Odjava
        </button>
      </div>
    </div>
  );
}

function SettingsLink() {
  return (
    <Link to="/postavke" className="btn btn-small btn-icon" aria-label="Postavke">
      <Icon name="postavke" />
    </Link>
  );
}
