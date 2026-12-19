import { useRef, useState } from "react";
import type { BattleResponse, Song } from "@songbattle/contracts";
import {
  advance,
  championOf,
  createBracket,
  currentPair,
  type Bracket,
  type Pair,
} from "../../domain/bracket";
import {
  completeBattleAPI,
  errorMessage,
  saveBattleVoteAPI,
} from "../../services/api";

// Long enough to notice that the vote was taken.
const transitionMs = 300;

const pause = (ms: number): Promise<void> =>
  new Promise((resolve) => window.setTimeout(resolve, ms));

/** Records the result on the server and returns the bracket that follows. */
const playMatchup = async (
  sessionId: string,
  bracket: Bracket,
  [left, right]: Pair,
  winner: Song,
): Promise<Bracket> => {
  await saveBattleVoteAPI({
    sessionId,
    matchupNumber: bracket.matchupNumber,
    winnerSongId: winner.id,
    loserSongId: winner.id === left.id ? right.id : left.id,
  });
  await pause(transitionMs);
  const next = advance(bracket, winner);
  const champion = championOf(next);
  if (champion) await completeBattleAPI(sessionId, champion.id);
  return next;
};

export const useTournament = ({ sessionId, songs }: BattleResponse) => {
  const [bracket, setBracket] = useState(() => createBracket(songs));
  const [isVoting, setIsVoting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // State updates too late to stop a double click.
  const inFlight = useRef(false);

  const vote = async (winner: Song): Promise<void> => {
    const pair = currentPair(bracket);
    if (!pair || inFlight.current) return;
    inFlight.current = true;
    setError(null);
    setIsVoting(true);
    try {
      setBracket(await playMatchup(sessionId, bracket, pair, winner));
    } catch (voteError) {
      setError(errorMessage(voteError));
    } finally {
      setIsVoting(false);
      inFlight.current = false;
    }
  };

  return { bracket, isVoting, error, vote };
};
