import type { BattleSource, Song } from "@songbattle/contracts";
import {
  cachePlaylistSongs,
  getCachedPlaylistSongs,
  pruneExpiredPlaylistCache,
  pruneSongCache,
  saveSongs,
} from "../database/repository.js";
import { selectBracket } from "../domain/bracket.js";
import { AppError } from "../errors.js";
import { SpotifyClient } from "../spotify/client.js";
import { deduplicateSongs, normalizeTrack } from "../spotify/normalizer.js";
import { extractPlaylistId } from "../spotify/playlist-url.js";
import type { SpotifyTrack } from "../spotify/types.js";
import { poolFor, type PoolQuery, type SongPool } from "./song-pools.js";

const maximumPlaylistTracks = 1000;
const searchPageSize = 50;
const searchConcurrency = 6;

export interface BattleSongsResult {
  songs: Song[];
  effectiveCount: number;
  warning?: string;
}

export const spotifyClient = new SpotifyClient({
  clientId: process.env.SPOTIFY_CLIENT_ID ?? "",
  clientSecret: process.env.SPOTIFY_CLIENT_SECRET ?? "",
  market: process.env.SPOTIFY_MARKET ?? "DE",
});

const toSongs = (tracks: readonly (SpotifyTrack | null)[]): Song[] =>
  tracks.flatMap((track) => {
    const song = track ? normalizeTrack(track) : null;
    return song ? [song] : [];
  });

const isLedBy = (song: Song, artist: string): boolean =>
  song.artists[0]?.toLowerCase() === artist.toLowerCase();

const searchSongs = async (
  queries: readonly PoolQuery[],
): Promise<{ songs: Song[]; complete: boolean }> => {
  const pages = queries.flatMap(({ pages: pageCount, ...search }) =>
    Array.from({ length: pageCount }, (_, page) => ({
      ...search,
      offset: page * searchPageSize,
    })),
  );
  const songs: Song[] = [];
  const failures: unknown[] = [];
  for (let start = 0; start < pages.length; start += searchConcurrency) {
    const results = await Promise.allSettled(
      pages
        .slice(start, start + searchConcurrency)
        .map(async ({ query, yearRange, offset, leadArtist }) => {
          const response = await spotifyClient.searchTracks(
            query,
            yearRange,
            offset,
          );
          const found = toSongs(response.tracks.items);
          return leadArtist
            ? found.filter((song) => isLedBy(song, leadArtist))
            : found;
        }),
    );
    for (const result of results) {
      if (result.status === "fulfilled") songs.push(...result.value);
      else failures.push(result.reason);
    }
  }
  if (songs.length === 0 && failures.length > 0) throw failures[0];
  return { songs: deduplicateSongs(songs), complete: failures.length === 0 };
};

const storeSongs = async (key: string, songs: readonly Song[]) => {
  await cachePlaylistSongs(key, songs);
  await pruneExpiredPlaylistCache();
  await pruneSongCache();
};

const loadPool = async ({
  key,
  queries,
  releaseYears,
}: SongPool): Promise<Song[]> => {
  const cached = await getCachedPlaylistSongs(key);
  if (cached) return cached;

  try {
    const found = await searchSongs(queries);
    const songs = releaseYears
      ? found.songs.filter((song) => {
          const year = Number(song.releaseDate?.slice(0, 4));
          return year >= releaseYears[0] && year <= releaseYears[1];
        })
      : found.songs;
    // A partial result is usable now but must not be kept for a whole day.
    if (found.complete) await storeSongs(key, songs);
    else await saveSongs(songs);
    return songs;
  } catch (error) {
    const stale = await getCachedPlaylistSongs(key, { allowExpired: true });
    if (stale) return stale;
    throw error;
  }
};

const loadPlaylist = async (playlistId: string): Promise<Song[]> => {
  const cached = await getCachedPlaylistSongs(playlistId);
  if (cached) return cached;

  const songs: Song[] = [];
  for (let offset = 0; offset < maximumPlaylistTracks;) {
    const limit = Math.min(50, maximumPlaylistTracks - offset);
    const response = await spotifyClient.getPlaylistTracks(
      playlistId,
      offset,
      limit,
    );
    songs.push(
      ...toSongs(
        response.items.map(({ item, track }) => item ?? track ?? null),
      ),
    );
    offset += response.items.length;
    if (!response.next || response.items.length === 0) break;
  }

  const uniqueSongs = deduplicateSongs(songs);
  if (uniqueSongs.length > 0) await storeSongs(playlistId, uniqueSongs);
  return uniqueSongs;
};

// Concurrent requests for the same source share one Spotify refresh.
const pending = new Map<string, Promise<Song[]>>();

const singleFlight = (
  key: string,
  load: () => Promise<Song[]>,
): Promise<Song[]> => {
  const running = pending.get(key);
  if (running) return running;
  const request = load().finally(() => pending.delete(key));
  pending.set(key, request);
  return request;
};

export const resolveBattleSongs = async (
  source: BattleSource,
  requestedCount: number,
): Promise<BattleSongsResult> => {
  let pool: Song[];

  if (source.type === "playlist") {
    const playlistId = extractPlaylistId(source.playlistUrl);
    if (!playlistId) {
      throw new AppError(
        400,
        "That is not a Spotify playlist link. Copy it from Spotify via Share → Copy link to playlist.",
      );
    }
    pool = await singleFlight(playlistId, () => loadPlaylist(playlistId));
  } else {
    const songPool = poolFor(source);
    pool = await singleFlight(songPool.key, () => loadPool(songPool));
  }

  try {
    return selectBracket(pool, requestedCount, true);
  } catch {
    throw new AppError(
      422,
      "Not enough playable tracks for a 16-song bracket. Try another source.",
    );
  }
};
