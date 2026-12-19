import { useCallback } from "react";
import type { SongStats } from "@songbattle/contracts";
import { formatPercent } from "../../domain/format";
import { useAsync } from "../../hooks/useAsync";
import { fetchSongStatsAPI } from "../../services/api";
import Alert from "../ui/Alert";
import { classNames } from "../ui/class-names";
import DefinitionList from "../ui/DefinitionList";
import ui from "../ui/ui.module.css";
import styles from "./PerformanceStats.module.css";

const entriesOf = (stats: SongStats) =>
  [
    ["Brackets won", stats.bracketWins],
    ["Bracket appearances", stats.bracketAppearances],
    ["Match wins", stats.wins],
    ["Match losses", stats.losses],
    ["Match appearances", stats.appearances],
    ["Match win rate", formatPercent(stats.winRate)],
  ] as const;

const StatsContent = ({ songId }: { songId: string }) => {
  const load = useCallback(() => fetchSongStatsAPI(songId), [songId]);
  const { data: stats, error, isLoading } = useAsync(load);

  if (isLoading) return <p role="status">Loading performance statistics...</p>;
  if (error) return <Alert>{error}</Alert>;
  if (!stats) return <p>No recorded performance statistics yet.</p>;
  return <DefinitionList className={styles.list} entries={entriesOf(stats)} />;
};

const PerformanceStats = ({ songId }: { songId: string }) => (
  <section
    className={classNames(ui.card, styles.performance)}
    aria-labelledby="performance-heading"
  >
    <h3 id="performance-heading">Tournament performance</h3>
    <StatsContent songId={songId} />
  </section>
);

export default PerformanceStats;
