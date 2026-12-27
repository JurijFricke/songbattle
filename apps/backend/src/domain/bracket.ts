import { bracketSizes, type Song } from "@songbattle/contracts";
import { AppError } from "../errors.js";
import { shuffle } from "./shuffle.js";
import { normalizeTitle } from "./title.js";

interface VarietyLimit {
  perArtist: number;
  perAlbum: number;
}

/**
 * Tried in order until the bracket is full, so each step should be looser than
 * the one before.
 */
const varietyLimits: readonly VarietyLimit[] = [
  { perArtist: 1, perAlbum: 1 },
  { perArtist: 2, perAlbum: 1 },
  { perArtist: 4, perAlbum: 2 },
  { perArtist: Number.POSITIVE_INFINITY, perAlbum: 3 },
  // Only a tiny source, such as a one-album playlist, gets this far.
  { perArtist: Number.POSITIVE_INFINITY, perAlbum: Number.POSITIVE_INFINITY },
];

export interface BracketResult {
  songs: Song[];
  effectiveCount: number;
  warning?: string;
}

const primaryArtist = (song: Song): string =>
  song.artists[0]?.toLowerCase() ?? "unknown";

/** Equal for different releases of one song. */
const songKey = (song: Song): string =>
  `${primaryArtist(song)}:${normalizeTitle(song.title)}`;

/** Takes from the first group as far as possible before touching the next. */
const pickSongs = (
  groups: readonly (readonly Song[])[],
  count: number,
): Song[] => {
  const picked: Song[] = [];
  const perArtist = new Map<string, number>();
  const perAlbum = new Map<string, number>();
  const titles = new Set<string>();

  const passes = groups.flatMap((songs) =>
    varietyLimits.map((limit) => ({ songs, limit })),
  );
  for (const { songs, limit } of passes) {
    for (const song of songs) {
      if (picked.length >= count) return picked;
      const artist = primaryArtist(song);
      const title = songKey(song);
      // Normalising also merges "Album" with "Album (Deluxe Edition)".
      const album = `${artist}:${normalizeTitle(song.album.name)}`;
      const artistCount = perArtist.get(artist) ?? 0;
      const albumCount = perAlbum.get(album) ?? 0;
      if (
        titles.has(title) ||
        artistCount >= limit.perArtist ||
        albumCount >= limit.perAlbum
      ) {
        continue;
      }
      picked.push(song);
      titles.add(title);
      perArtist.set(artist, artistCount + 1);
      perAlbum.set(album, albumCount + 1);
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

/**
 * Fresh songs come first. Recently played ones only fill what is left, the
 * longest unplayed first.
 */
const byFreshness = (
  pool: readonly Song[],
  recentlyPlayed: readonly Song[],
): Song[][] => {
  // 0 is the latest; a song played twice keeps its latest position.
  const age = new Map<string, number>();
  recentlyPlayed.forEach((song, index) => {
    const key = songKey(song);
    if (!age.has(key)) age.set(key, index);
  });
  const ageOf = (song: Song): number => age.get(songKey(song)) ?? -1;
  return [
    pool.filter((song) => ageOf(song) < 0),
    pool
      .filter((song) => ageOf(song) >= 0)
      .sort((left, right) => ageOf(right) - ageOf(left)),
  ];
};

/** `recentlyPlayed` lists the latest battle's songs first. */
export const selectBracket = (
  pool: readonly Song[],
  requestedCount: number,
  recentlyPlayed: readonly Song[] = [],
): BracketResult => {
  const picked = pickSongs(
    byFreshness(shuffle(pool), recentlyPlayed),
    requestedCount,
  );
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
