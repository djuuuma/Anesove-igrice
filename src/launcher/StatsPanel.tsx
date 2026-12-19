import { Fragment, useEffect, useState } from 'react';
import { useAuth } from '../auth/useAuth';
import { games } from '../games/registry';
import { fetchMyDuelRecord, fetchMyScoreCount, fetchMyStats, type DuelRecord, type GameStats } from '../lib/scores';
import { Icon } from './Icon';
import {
  countWord,
  formatDate,
  gameOfScore,
  orderStats,
  recordLabel,
  statsName,
  statsUnit,
  totalGames,
  winPercent,
  winScoreFor,
} from './stats';

/** Moja statistika (Postavke): učitava se iz mojih rezultata. */
export function StatsPanel() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [stats, setStats] = useState<GameStats[] | null>(null);
  const [failed, setFailed] = useState(false);
  // Dodatno, ako se uspije učitati: broj pobjeda po ID-u rezultata (igre sa `statsWinScore`) i
  // pobjede/porazi/neriješeno po igri (rang-lista po pobjedama, migracija 0042).
  const [wins, setWins] = useState<Record<string, number>>({});
  const [records, setRecords] = useState<Record<string, DuelRecord>>({});

  useEffect(() => {
    if (!userId) return;
    let active = true;
    fetchMyStats(userId).then(
      (s) => {
        if (!active) return;
        setStats(s);
        for (const row of s) {
          const min = winScoreFor(games, row.gameId);
          if (min === undefined) continue;
          fetchMyScoreCount(userId, row.gameId, min).then(
            (n) => active && setWins((w) => ({ ...w, [row.gameId]: n })),
            () => {},
          );
        }
        const played = new Set(s.map((row) => gameOfScore(games, row.gameId)?.slug));
        for (const game of games) {
          if (game.leaderboard !== 'wins' || !played.has(game.slug)) continue;
          fetchMyDuelRecord().then(
            (r) => active && r && setRecords((rec) => ({ ...rec, [game.slug]: r })),
            () => {},
          );
        }
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [userId]);

  return (
    <section className="panel">
      <h2>Moja statistika</h2>
      {failed ? (
        <p className="muted stats-note">Statistika se sad ne može učitati. Provjeri internet.</p>
      ) : stats === null ? (
        <p className="muted stats-note">Učitavam…</p>
      ) : (
        <StatsView stats={stats} wins={wins} records={records} empty="Još nisi odigrao nijednu partiju." />
      )}
    </section>
  );
}

/**
 * Statistika po igri: ukupno partija, pa red po igri (i modu) s rekordom, brojem partija,
 * postotkom pobjeda i pobjedama/porazima. `wins` = broj pobjeda po ID-u rezultata (igre sa
 * `statsWinScore`), `records` = pobjede/porazi/neriješeno po slugu igre.
 */
export function StatsView({
  stats,
  wins,
  records,
  empty,
}: {
  stats: readonly GameStats[];
  wins: Readonly<Record<string, number>>;
  records: Readonly<Record<string, DuelRecord>>;
  empty: string;
}) {
  if (stats.length === 0) return <p className="muted stats-note">{empty}</p>;
  const total = totalGames(stats, games);
  return (
    <>
      <div className="panel-row">
        <span>Ukupno partija</span>
        <span className="panel-value">{total}</span>
      </div>
      <ul className="stats-list">
        {orderStats(stats, games).map((s, i, all) => {
          const game = gameOfScore(games, s.gameId);
          // Pobjede/porazi/neriješeno jednom po igri: u njenom redu, a kad igra ima modove,
          // u posebnom redu ispred prvog moda.
          const firstOfGame = !!game && gameOfScore(games, all[i - 1]?.gameId ?? '') !== game;
          const record = firstOfGame && game ? records[game.slug] : undefined;
          const ownRow = !!record && !!game?.modes?.length;
          const pct = s.gameId in wins ? winPercent(wins[s.gameId], s.gamesPlayed) : null;
          return (
            <Fragment key={s.gameId}>
              {ownRow && game && record && (
                <li className="stats-item">
                  <span className="stats-name">{game.name}</span>
                  <span className="stats-detail">{recordLabel(record)}</span>
                </li>
              )}
              <li className="stats-item">
                <span className="stats-name">{statsName(games, s.gameId)}</span>
                <span className="stats-detail">
                  <Icon name="trofej" /> {s.bestScore.toLocaleString('bs')} · {s.gamesPlayed}{' '}
                  {countWord(s.gamesPlayed, statsUnit(game))}
                  {pct !== null && ` · ${pct} % pobjeda`} · {formatDate(s.lastPlayedAt)}
                </span>
                {record && !ownRow && <span className="stats-detail">{recordLabel(record)}</span>}
              </li>
            </Fragment>
          );
        })}
      </ul>
    </>
  );
}
