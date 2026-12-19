import type { SongStats } from "@songbattle/contracts";
import { useAsync } from "../hooks/useAsync";
import { fetchStatsAPI } from "../services/api";
import styles from "./HallOfFame.module.css";

const bracketRecord = ({ bracketWins, wins }: SongStats): string =>
  `${bracketWins} ${bracketWins === 1 ? "bracket" : "brackets"} · ${wins} match wins`;

const Entry = ({ entry, rank }: { entry: SongStats; rank: number }) => (
  <li>
    <span className={styles.rank}>{rank}.</span>
    <div className={styles.songInfo}>
      <span className={styles.title}>{entry.title}</span>
      <span className={styles.artist}>{entry.artists.join(", ")}</span>
    </div>
    <span className={styles.wins}>{bracketRecord(entry)}</span>
  </li>
);

const Leaderboard = ({ entries }: { entries: readonly SongStats[] }) => {
  if (entries.length === 0) {
    return (
      <>
        <h2>Hall of Fame</h2>
        <p>
          No battles have been recorded yet. Play some games to see the winners
          here!
        </p>
      </>
    );
  }
  return (
    <>
      <h2>Hall of Fame - Top 10 by Brackets Won</h2>
      <ol className={styles.leaderboardList}>
        {entries.map((entry, index) => (
          <Entry key={entry.songId} entry={entry} rank={index + 1} />
        ))}
      </ol>
    </>
  );
};

const HallOfFame = () => {
  const { data, error } = useAsync(fetchStatsAPI);

  if (error) {
    return (
      <div className={styles.container} role="alert">
        <h2>Hall of Fame</h2>
        <p>{error}</p>
      </div>
    );
  }
  return (
    <div className={styles.container}>
      {data ? <Leaderboard entries={data} /> : "Loading Hall of Fame..."}
    </div>
  );
};

export default HallOfFame;
