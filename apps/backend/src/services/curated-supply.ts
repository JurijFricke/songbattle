import type { SpotifyGateway } from "../spotify/client.js";
import { collectSearchResults } from "./search-collector.js";
import { poolFor, spotlightQueries, type CuratedSource } from "./song-pools.js";
import type { SongSupply } from "./song-supply.js";

export const curatedSupply = (
  spotify: SpotifyGateway,
  source: CuratedSource,
  spotlight = spotlightQueries,
): SongSupply => {
  const pool = poolFor(source);
  const { key, queries, releaseYears } = pool;
  return {
    cacheKey: key,
    fetch: () =>
      collectSearchResults(
        spotify,
        [...spotlight(pool), ...queries],
        releaseYears,
      ),
    allowStale: true,
  };
};
