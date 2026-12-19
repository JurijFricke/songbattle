import { useCallback } from "react";
import type { BattleSetup } from "../../domain/battle-setup";
import { useAsync } from "../../hooks/useAsync";
import { fetchSongsAPI } from "../../services/api";
import ProgressBar from "../ui/ProgressBar";
import LoadFailure from "./LoadFailure";
import Tournament from "./Tournament";

interface SongBattleProps {
  setup: BattleSetup;
  onExit: () => void;
}

/** Loads the songs for a setup, then plays the tournament. */
const SongBattle = ({ setup, onExit }: SongBattleProps) => {
  const loadBattle = useCallback(
    () => fetchSongsAPI(setup.songCount, setup.source),
    [setup],
  );
  const { data, error, isLoading, retry } = useAsync(loadBattle);

  if (isLoading) {
    return <ProgressBar current={0} total={1} label="Loading songs..." />;
  }
  if (!data || data.songs.length === 0) {
    return (
      <LoadFailure
        message={error ?? "No songs are available."}
        onRetry={retry}
        onExit={onExit}
      />
    );
  }
  return <Tournament key={data.sessionId} battle={data} onExit={onExit} />;
};

export default SongBattle;
