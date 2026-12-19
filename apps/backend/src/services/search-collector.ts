import type { Song } from "@songbattle/contracts";
import { searchPageSize, type SpotifyGateway } from "../spotify/client.js";
import { deduplicateSongs, normalizeTracks } from "../spotify/normalizer.js";
import type { PoolQuery } from "./song-pools.js";
import type { FetchedSongs } from "./song-supply.js";

const searchConcurrency = 6;

type PageRequest = Omit<PoolQuery, "pages"> & { offset: number };

const toPageRequests = (queries: readonly PoolQuery[]): PageRequest[] =>
  queries.flatMap(({ pages, ...search }) =>
    Array.from({ length: pages }, (_, page) => ({
      ...search,
      offset: page * searchPageSize,
    })),
  );

const isLedBy = (song: Song, artist: string): boolean =>
  song.artists[0]?.toLowerCase() === artist.toLowerCase();

const searchPage = async (
  spotify: SpotifyGateway,
  { query, yearRange, offset, leadArtist }: PageRequest,
): Promise<Song[]> => {
  const response = await spotify.searchTracks(query, yearRange, offset);
  const songs = normalizeTracks(response.tracks.items);
  return leadArtist ? songs.filter((song) => isLedBy(song, leadArtist)) : songs;
};

const settleInBatches = async <T, R>(
  items: readonly T[],
  size: number,
  run: (item: T) => Promise<R>,
): Promise<PromiseSettledResult<R>[]> => {
  const results: PromiseSettledResult<R>[] = [];
  for (let start = 0; start < items.length; start += size) {
    const batch = items.slice(start, start + size).map(run);
    results.push(...(await Promise.allSettled(batch)));
  }
  return results;
};

/** Runs every search page; some may fail as long as songs still come back. */
export const collectSearchResults = async (
  spotify: SpotifyGateway,
  queries: readonly PoolQuery[],
): Promise<FetchedSongs> => {
  const results = await settleInBatches(
    toPageRequests(queries),
    searchConcurrency,
    (page) => searchPage(spotify, page),
  );
  const songs = results.flatMap((result) =>
    result.status === "fulfilled" ? result.value : [],
  );
  const failure = results.find((result) => result.status === "rejected");
  if (songs.length === 0 && failure) throw failure.reason;
  return { songs: deduplicateSongs(songs), complete: !failure };
};
