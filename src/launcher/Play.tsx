import { useEffect, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { findGame } from '../games/registry';

export function Play() {
  const { slug = '' } = useParams();
  const game = findGame(slug);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!game || !ref.current) return;
    return game.mount(ref.current, {
      bestScore: null, // stiže s računima u fazi 4–5
      onGameOver: () => {},
      onExit: () => navigate('/'),
    });
  }, [game, navigate]);

  if (!game) {
    return (
      <main className="home">
        <p>Ta igra ne postoji.</p>
        <Link to="/">Nazad</Link>
      </main>
    );
  }

  return (
    <div className="play">
      <header className="play-bar">
        <Link to="/" aria-label="Nazad">←</Link>
        <span>{game.name}</span>
      </header>
      <div ref={ref} className="play-area" />
    </div>
  );
}
