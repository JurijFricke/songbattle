import { useCallback } from "react";
import type { BattleResponse } from "@songbattle/contracts";
import type { BattleSetup } from "../../domain/battle-setup";
import { championOf, currentPair } from "../../domain/bracket";
import { saveBattle, type Progress } from "../../services/saved-battle";
import Arena from "./Arena";
import { useTournament } from "./useTournament";
import WinnerView from "./WinnerView";

interface TournamentProps {
  setup: BattleSetup;
  battle: BattleResponse;
  initial: Progress;
  onExit: () => void;
}

const Tournament = ({ setup, battle, initial, onExit }: TournamentProps) => {
  const save = useCallback(
    (progress: Progress) => saveBattle({ setup, battle, ...progress }),
    [setup, battle],
  );
  const { bracket, votingFor, error, vote } = useTournament(
    battle,
    initial,
    save,
  );
  const champion = championOf(bracket);
  const pair = currentPair(bracket);

  if (champion) {
    return (
      <WinnerView
        song={champion}
        songCount={battle.songs.length}
        onPlayAgain={onExit}
      />
    );
  }
  if (!pair) return null;

  const startOver = () => {
    const hasVoted = bracket.matchupNumber > 1;
    if (
      !hasVoted ||
      window.confirm("Start a new bracket? This one will be lost.")
    ) {
      onExit();
    }
  };

  return (
    <Arena
      bracket={bracket}
      pair={pair}
      notice={battle.warning}
      error={error}
      votingFor={votingFor}
      onVote={(song) => void vote(song)}
      onNewBracket={startOver}
    />
  );
};

export default Tournament;
