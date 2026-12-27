import type { SpotifyGateway } from "../spotify/client.js";
import { collectSearchResults } from "./search-collector.js";
import { poolFor, type CuratedSource } from "./song-pools.js";
import type { SongSupply } from "./song-supply.js";

export const curatedSupply = (
  spotify: SpotifyGateway,
  source: CuratedSource,
): SongSupply => {
  const { key, queries, releaseYears } = poolFor(source);
  return {
    cacheKey: key,
    fetch: () => collectSearchResults(spotify, queries, releaseYears),
    allowStale: true,
  };
};
