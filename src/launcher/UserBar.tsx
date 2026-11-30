import { Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { Icon } from './Icon';

/** Zaglavlje početnog ekrana: ko je prijavljen + odjava. */
export function UserBar() {
  const { status, profile, signOut } = useAuth();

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

  return (
    <div className="userbar">
      <span className="who">{profile?.username ?? '…'}</span>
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
