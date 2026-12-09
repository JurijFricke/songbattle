import { useState, useEffect } from "react";
import type { LeaderboardEntry } from "@songbattle/contracts";
import { fetchStatsAPI } from "../services/api";
import styles from "./HallOfFame.module.css";

const HallOfFame = () => {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const getStats = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const stats = await fetchStatsAPI();
        if (active) {
          setLeaderboard(stats);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load Hall of Fame.",
          );
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };
    void getStats();
    return () => {
      active = false;
    };
  }, []);

  if (isLoading) {
    return <div className={styles.container}>Loading Hall of Fame...</div>;
  }

  if (error) {
    return (
      <div className={styles.container} role="alert">
        <h2>Hall of Fame</h2>
        <p>{error}</p>
      </div>
    );
  }

  if (leaderboard.length === 0) {
    return (
      <div className={styles.container}>
        <h2>Hall of Fame</h2>
        <p>
          No battles have been recorded yet. Play some games to see the winners
          here!
        </p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <h2>Hall of Fame - Top 10 by Brackets Won</h2>
      <ol className={styles.leaderboardList}>
        {leaderboard.map((entry, index) => (
          <li key={entry.songId}>
            <span className={styles.rank}>{index + 1}.</span>
            <div className={styles.songInfo}>
              <span className={styles.title}>{entry.title}</span>
              <span className={styles.artist}>{entry.artists.join(", ")}</span>
            </div>
            <span className={styles.wins}>
              {entry.bracketWins}{" "}
              {entry.bracketWins === 1 ? "bracket" : "brackets"} · {entry.wins}{" "}
              match wins
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
};

export default HallOfFame;
