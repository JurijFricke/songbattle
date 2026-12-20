import type { Song } from "@songbattle/contracts";

/** An immutable single-elimination tournament. */
export interface Bracket {
  round: number;
  /** Songs playing in this round. */
  contenders: readonly Song[];
  /** Songs that have already won their matchup in this round. */
  advancing: readonly Song[];
  /**
   * Counts matchups across the whole session, not per round: the server stores
   * one vote per number.
   */
  matchupNumber: number;
}

export type Pair = readonly [Song, Song];

export const createBracket = (songs: readonly Song[]): Bracket => ({
  round: 1,
  contenders: songs,
  advancing: [],
  matchupNumber: 1,
});

export const championOf = ({ contenders }: Bracket): Song | null =>
  contenders.length === 1 ? (contenders[0] ?? null) : null;

export const currentPair = ({
  contenders,
  advancing,
}: Bracket): Pair | null => {
  const [left, right] = contenders.slice(advancing.length * 2);
  return left && right ? [left, right] : null;
};

const roundNames: Partial<Record<number, string>> = {
  2: "Final",
  4: "Semi-final",
  8: "Quarter-final",
};

export const roundName = ({ contenders }: Bracket): string =>
  roundNames[contenders.length] ?? `Round of ${contenders.length}`;

/** The bracket after `winner` has won the current matchup. */
export const advance = (bracket: Bracket, winner: Song): Bracket => {
  const advancing = [...bracket.advancing, winner];
  const matchupNumber = bracket.matchupNumber + 1;
  if (advancing.length * 2 < bracket.contenders.length) {
    return { ...bracket, advancing, matchupNumber };
  }
  return {
    round: bracket.round + 1,
    contenders: advancing,
    advancing: [],
    matchupNumber,
  };
};
