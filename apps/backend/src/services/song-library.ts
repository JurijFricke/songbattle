import type { BattleSource, Song } from "@songbattle/contracts";
import {
  cachePlaylistSongs,
  getCachedPlaylistSongs,
  pruneExpiredPlaylistCache,
} from "../database/playlist-cache.js";
import { pruneSongCache, saveSongs } from "../database/songs.js";
import { createSingleFlight } from "../lib/single-flight.js";
import type { SpotifyGateway } from "../spotify/client.js";
import { curatedSupply } from "./curated-supply.js";
import { spotlightQueries } from "./song-pools.js";
import { playlistSupply } from "./playlist-supply.js";
import type { FetchedSongs, SongSupply } from "./song-supply.js";

const store = async (
  key: string,
  { songs, complete }: FetchedSongs,
): Promise<void> => {
  // A partial result is usable now but must not be kept for a whole day.
  if (!complete) return saveSongs(songs);
  await cachePlaylistSongs(key, songs);
  await pruneExpiredPlaylistCache();
  await pruneSongCache();
};

const loadThroughCache = async ({
  cacheKey,
  fetch,
  allowStale,
}: SongSupply): Promise<Song[]> => {
  const cached = await getCachedPlaylistSongs(cacheKey);
  if (cached) return cached;
  try {
    const fetched = await fetch();
    await store(cacheKey, fetched);
    return fetched.songs;
  } catch (error) {
    const stale = allowStale
      ? await getCachedPlaylistSongs(cacheKey, { allowExpired: true })
      : null;
    if (stale) return stale;
    throw error;
  }
};

export type SongLibrary = (source: BattleSource) => Promise<Song[]>;

export const createSongLibrary = (
  spotify: SpotifyGateway,
  spotlight = spotlightQueries,
): SongLibrary => {
  // Concurrent requests for the same source share one Spotify refresh.
  const singleFlight = createSingleFlight<Song[]>();
  return async (source) => {
    const supply =
      source.type === "playlist"
        ? playlistSupply(spotify, source.playlistUrl)
        : curatedSupply(spotify, source, spotlight);
    return singleFlight(supply.cacheKey, () => loadThroughCache(supply));
  };
};
