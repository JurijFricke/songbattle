import type { Song } from "@songbattle/contracts";
import type { SpotifyGateway } from "../spotify/client.js";
import { collectSearchResults } from "./search-collector.js";
import { poolFor, type CuratedSource, type SongPool } from "./song-pools.js";
import type { SongSupply } from "./song-supply.js";

const releasedWithin = (
  songs: Song[],
  years: SongPool["releaseYears"],
): Song[] => {
  if (!years) return songs;
  const [first, last] = years;
  return songs.filter((song) => {
    const year = Number(song.releaseDate?.slice(0, 4));
    return year >= first && year <= last;
  });
};

export const curatedSupply = (
  spotify: SpotifyGateway,
  source: CuratedSource,
): SongSupply => {
  const { key, queries, releaseYears } = poolFor(source);
  return {
    cacheKey: key,
    fetch: async () => {
      const found = await collectSearchResults(spotify, queries);
      return { ...found, songs: releasedWithin(found.songs, releaseYears) };
    },
    allowStale: true,
  };
};
