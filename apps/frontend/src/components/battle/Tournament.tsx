import type { BattleResponse } from "@songbattle/contracts";
import { championOf, currentPair } from "../../domain/bracket";
import Arena from "./Arena";
import { useTournament } from "./useTournament";
import WinnerView from "./WinnerView";

interface TournamentProps {
  battle: BattleResponse;
  onExit: () => void;
}

const Tournament = ({ battle, onExit }: TournamentProps) => {
  const { bracket, isVoting, error, vote } = useTournament(battle);
  const champion = championOf(bracket);
  const pair = currentPair(bracket);

  if (champion) return <WinnerView song={champion} onPlayAgain={onExit} />;
  if (!pair) return null;
  return (
    <Arena
      bracket={bracket}
      pair={pair}
      notice={battle.warning}
      error={error}
      isVoting={isVoting}
      onVote={(song) => void vote(song)}
    />
  );
};

export default Tournament;
