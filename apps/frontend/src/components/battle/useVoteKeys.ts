import { useEffect } from "react";
import type { Song } from "@songbattle/contracts";
import type { Pair } from "../../domain/bracket";

const sides: Partial<Record<string, 0 | 1>> = {
  "1": 0,
  ArrowLeft: 0,
  "2": 1,
  ArrowRight: 1,
};

/** Lets the keyboard vote for either side of the current matchup. */
export const useVoteKeys = (pair: Pair, onVote: (song: Song) => void) => {
  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      const side = sides[event.key];
      const isShortcut = event.altKey || event.ctrlKey || event.metaKey;
      if (side === undefined || isShortcut || event.repeat) return;
      event.preventDefault();
      onVote(pair[side]);
    };
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, [pair, onVote]);
};
