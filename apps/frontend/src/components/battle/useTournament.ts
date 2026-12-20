import { useEffect, useRef, useState } from "react";
import type { BattleResponse, Song } from "@songbattle/contracts";
import {
  advance,
  championOf,
  currentPair,
  type Bracket,
  type Pair,
} from "../../domain/bracket";
import {
  completeBattleAPI,
  errorMessage,
  saveBattleVoteAPI,
} from "../../services/api";
import type { Progress } from "../../services/saved-battle";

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

export const useTournament = (
  { sessionId }: BattleResponse,
  initial: Progress,
  onProgress: (progress: Progress) => void,
) => {
  const [progress, setProgress] = useState(initial);
  const [isVoting, setIsVoting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // State updates too late to stop a double click.
  const inFlight = useRef(false);
  const { bracket, pendingWinnerId } = progress;

  useEffect(() => onProgress(progress), [onProgress, progress]);

  const vote = async (winner: Song): Promise<void> => {
    const pair = currentPair(bracket);
    if (!pair || inFlight.current) return;
    inFlight.current = true;
    setError(null);
    setIsVoting(true);
    setProgress({ bracket, pendingWinnerId: winner.id });
    try {
      const next = await playMatchup(sessionId, bracket, pair, winner);
      setProgress({ bracket: next, pendingWinnerId: null });
    } catch (voteError) {
      setError(errorMessage(voteError));
    } finally {
      setIsVoting(false);
      inFlight.current = false;
    }
  };

  // A reload can interrupt a vote. Sending it again is harmless.
  const resume = useRef(() => {
    const winner = currentPair(initial.bracket)?.find(
      (song) => song.id === initial.pendingWinnerId,
    );
    if (winner) void vote(winner);
  });
  useEffect(() => {
    const timer = window.setTimeout(resume.current);
    return () => window.clearTimeout(timer);
  }, []);

  return {
    bracket,
    votingFor: isVoting ? pendingWinnerId : null,
    error,
    vote,
  };
};
