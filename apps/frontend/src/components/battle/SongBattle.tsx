import { useCallback } from "react";
import type { BattleSetup } from "../../domain/battle-setup";
import { useAsync } from "../../hooks/useAsync";
import { fetchSongsAPI } from "../../services/api";
import { freshProgress, type SavedBattle } from "../../services/saved-battle";
import ProgressBar from "../ui/ProgressBar";
import LoadFailure from "./LoadFailure";
import Tournament from "./Tournament";

interface SongBattleProps {
  setup: BattleSetup;
  /** A battle from before a reload, to continue instead of loading one. */
  saved?: SavedBattle | null;
  onExit: () => void;
}

/** Loads the songs for a setup, then plays the tournament. */
const NewBattle = ({ setup, onExit }: SongBattleProps) => {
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
  return (
    <Tournament
      key={data.sessionId}
      setup={setup}
      battle={data}
      initial={freshProgress(data)}
      onExit={onExit}
    />
  );
};

const SongBattle = ({ setup, saved, onExit }: SongBattleProps) =>
  saved ? (
    <Tournament
      setup={setup}
      battle={saved.battle}
      initial={saved}
      onExit={onExit}
    />
  ) : (
    <NewBattle setup={setup} onExit={onExit} />
  );

export default SongBattle;
