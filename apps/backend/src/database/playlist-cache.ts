import type { Song } from "@songbattle/contracts";
import { and, eq, lte, notLike } from "drizzle-orm";
import { config } from "../config.js";
import { db } from "./client.js";
import { playlistCache } from "./schema.js";
import { parseStringList } from "./song-mapper.js";
import { getSongsByIds, saveSongs } from "./songs.js";

/** Cache keys with this prefix are the app's own pools, not visitor playlists. */
export const poolKeyPrefix = "pool:";

export const getCachedPlaylistSongs = async (
  playlistId: string,
  { allowExpired = false } = {},
): Promise<Song[] | null> => {
  const row = await db.query.playlistCache.findFirst({
    where: eq(playlistCache.playlistId, playlistId),
  });
  if (!row || (!allowExpired && row.expiresAt <= Date.now())) return null;

  const ids = parseStringList(row.trackIdsJson);
  const cachedSongs = ids ? await getSongsByIds(ids) : [];
  return cachedSongs.length > 0 ? cachedSongs : null;
};

export const cachePlaylistSongs = async (
  playlistId: string,
  cachedSongs: readonly Song[],
): Promise<void> => {
  if (cachedSongs.length === 0) return;
  await saveSongs(cachedSongs);
  const fetchedAt = Date.now();
  const entry = {
    trackIdsJson: JSON.stringify(cachedSongs.map((song) => song.id)),
    fetchedAt,
    expiresAt: fetchedAt + config.retention.playlistCacheTtlMs,
  };
  await db
    .insert(playlistCache)
    .values({ playlistId, ...entry })
    .onConflictDoUpdate({ target: playlistCache.playlistId, set: entry });
};

export const pruneExpiredPlaylistCache = async (): Promise<void> => {
  // Expired pools are kept as a fallback for when Spotify is down.
  await db
    .delete(playlistCache)
    .where(
      and(
        lte(playlistCache.expiresAt, Date.now()),
        notLike(playlistCache.playlistId, `${poolKeyPrefix}%`),
      ),
    );
};
