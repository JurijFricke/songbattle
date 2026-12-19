import { bracketSizes, type Song } from "@songbattle/contracts";
import { AppError } from "../errors.js";
import { shuffle } from "./shuffle.js";
import { normalizeTitle } from "./title.js";

/** Variety first: two songs per artist, then as many as it takes. */
const artistLimits = [2, Number.POSITIVE_INFINITY];

export interface BracketResult {
  songs: Song[];
  effectiveCount: number;
  warning?: string;
}

const primaryArtist = (song: Song): string =>
  song.artists[0]?.toLowerCase() ?? "unknown";

const pickSongs = (pool: readonly Song[], count: number): Song[] => {
  const picked: Song[] = [];
  const perArtist = new Map<string, number>();
  const titles = new Set<string>();

  for (const limit of artistLimits) {
    for (const song of pool) {
      if (picked.length >= count) return picked;
      const artist = primaryArtist(song);
      const title = `${artist}:${normalizeTitle(song.title)}`;
      const artistCount = perArtist.get(artist) ?? 0;
      if (titles.has(title) || artistCount >= limit) continue;
      picked.push(song);
      titles.add(title);
      perArtist.set(artist, artistCount + 1);
    }
  }
  return picked;
};

const largestBracket = (songCount: number): number => {
  const size = bracketSizes.findLast((candidate) => candidate <= songCount);
  if (!size) {
    throw new AppError(
      422,
      `Not enough playable tracks for a ${bracketSizes[0]}-song bracket. Try another source.`,
    );
  }
  return size;
};

export const selectBracket = (
  pool: readonly Song[],
  requestedCount: number,
): BracketResult => {
  const picked = pickSongs(shuffle(pool), requestedCount);
  const effectiveCount = largestBracket(picked.length);
  return {
    songs: picked.slice(0, effectiveCount),
    effectiveCount,
    ...(effectiveCount < requestedCount
      ? {
          warning: `Only enough songs were available for a ${effectiveCount}-song bracket.`,
        }
      : {}),
  };
};
