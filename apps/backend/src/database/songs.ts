import type { Song } from "@songbattle/contracts";
import { and, asc, count, inArray, notInArray, sql } from "drizzle-orm";
import { config } from "../config.js";
import { db } from "./client.js";
import { battleSessionSongs, songs, songStats } from "./schema.js";
import { toSong, toSongRow } from "./song-mapper.js";

const rowsPerInsert = 500;

export const saveSongs = async (
  songsToSave: readonly Song[],
): Promise<void> => {
  if (songsToSave.length === 0) return;
  const timestamp = Date.now();

  // One statement can only carry so many values.
  for (let start = 0; start < songsToSave.length; start += rowsPerInsert) {
    const batch = songsToSave.slice(start, start + rowsPerInsert);
    await db
      .insert(songs)
      .values(batch.map((song) => toSongRow(song, timestamp)))
      .onConflictDoUpdate({
        target: songs.id,
        set: {
          title: sql`excluded.title`,
          artistsJson: sql`excluded.artists_json`,
          albumName: sql`excluded.album_name`,
          albumImageUrl: sql`excluded.album_image_url`,
          releaseDate: sql`excluded.release_date`,
          releaseYear: sql`excluded.release_year`,
          durationMs: sql`excluded.duration_ms`,
          popularity: sql`excluded.popularity`,
          spotifyUri: sql`excluded.spotify_uri`,
          embedUrl: sql`excluded.embed_url`,
          updatedAt: timestamp,
        },
      });
  }
};

export const getSongCount = async (): Promise<number> => {
  const rows = await db.select({ total: count() }).from(songs);
  return rows[0]?.total ?? 0;
};

/** Returns the known songs in the order the IDs were given. */
export const getSongsByIds = async (
  ids: readonly string[],
): Promise<Song[]> => {
  if (ids.length === 0) return [];
  const rows = await db
    .select()
    .from(songs)
    .where(inArray(songs.id, [...ids]));
  const songsById = new Map(rows.map((row) => [row.id, toSong(row)]));
  return ids.flatMap((id) => songsById.get(id) ?? []);
};

/**
 * Removes the least recently saved songs above the limit. Songs that belong to a
 * session or have statistics are never removed.
 */
export const pruneSongCache = async (
  maxSize = config.retention.songCacheMaxSize,
): Promise<number> => {
  const excess = (await getSongCount()) - maxSize;
  if (excess <= 0) return 0;

  const removable = db
    .select({ id: songs.id })
    .from(songs)
    .where(
      and(
        notInArray(
          songs.id,
          db.select({ id: battleSessionSongs.songId }).from(battleSessionSongs),
        ),
        notInArray(
          songs.id,
          db.select({ id: songStats.songId }).from(songStats),
        ),
      ),
    )
    .orderBy(asc(songs.updatedAt))
    .limit(excess);
  const deleted = await db
    .delete(songs)
    .where(inArray(songs.id, removable))
    .returning({ id: songs.id });
  return deleted.length;
};
