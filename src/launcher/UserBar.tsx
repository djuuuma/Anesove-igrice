import { Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';

/** Zaglavlje početnog ekrana: ko je prijavljen + odjava. */
export function UserBar() {
  const { status, profile, signOut } = useAuth();

  if (status === 'unconfigured') {
    return (
      <div className="userbar">
        <span className="who">🍬 Gost</span>
        <Link to="/prijava" className="btn btn-small">
          Info
        </Link>
      </div>
    );
  }

  return (
    <div className="userbar">
      <span className="who">🍬 {profile?.username ?? '…'}</span>
      <button type="button" className="btn btn-small" onClick={() => void signOut()}>
        Odjava
      </button>
    </div>
  );
}
