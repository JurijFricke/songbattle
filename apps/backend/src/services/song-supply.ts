import type { Song } from "@songbattle/contracts";

export interface FetchedSongs {
  songs: Song[];
  /** False when part of the source could not be read. */
  complete: boolean;
}

/** One strategy for obtaining the songs of a battle source. */
export interface SongSupply {
  cacheKey: string;
  fetch: () => Promise<FetchedSongs>;
  /** Whether outdated cache entries may stand in when fetching fails. */
  allowStale: boolean;
}
