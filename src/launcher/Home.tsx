import { Link } from 'react-router-dom';
import { games } from '../games/registry';

export function Home() {
  return (
    <main className="home">
      <h1>Anesove igrice</h1>
      <ul className="cards">
        {games.map((g) => (
          <li key={g.slug}>
            <Link to={`/${g.slug}`} className="card" style={{ background: g.accent }}>
              <span className="card-name">{g.name}</span>
              <span className="card-desc">{g.description}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
