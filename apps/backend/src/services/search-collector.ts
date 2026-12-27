import type { Song } from "@songbattle/contracts";
import { searchPageSize, type SpotifyGateway } from "../spotify/client.js";
import { normalizeTitle } from "../domain/title.js";
import { deduplicateSongs, normalizeTracks } from "../spotify/normalizer.js";
import type { SpotifyTrack } from "../spotify/types.js";
import type { PoolQuery } from "./song-pools.js";
import type { FetchedSongs } from "./song-supply.js";

const searchConcurrency = 6;

/**
 * Enough different songs for five of the biggest brackets without a repeat,
 * with some to spare.
 */
const targetSongs = 800;

/** One query in one market, fetched page by page until it runs dry. */
interface Search {
  query: PoolQuery;
  market: string | undefined;
  exhausted: boolean;
}

export type ReleaseYears = readonly [number, number] | undefined;

const isLedBy = (song: Song, artist: string): boolean =>
  song.artists[0]?.toLowerCase() === artist.toLowerCase();

const isRegisteredIn = (
  track: SpotifyTrack | null,
  countries: readonly string[] | undefined,
): boolean =>
  !countries ||
  countries.includes(track?.external_ids?.isrc?.slice(0, 2) ?? "");

const releasedWithin = (song: Song, years: ReleaseYears): boolean => {
  if (!years) return true;
  const year = Number(song.releaseDate?.slice(0, 4));
  return year >= years[0] && year <= years[1];
};

const searchPage = async (
  spotify: SpotifyGateway,
  search: Search,
  page: number,
  years: ReleaseYears,
): Promise<Song[]> => {
  const { query, yearRange, leadArtist, isrcCountries } = search.query;
  const response = await spotify.searchTracks(
    query,
    yearRange,
    page * searchPageSize,
    search.market,
  );
  const { items } = response.tracks;
  // A short page need not be the last one.
  search.exhausted = items.length === 0;
  return normalizeTracks(
    items.filter((track) => isRegisteredIn(track, isrcCountries)),
  ).filter(
    (song) =>
      releasedWithin(song, years) && (!leadArtist || isLedBy(song, leadArtist)),
  );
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

/**
 * Reads the first page of every search, then the second, and so on, until there
 * are enough songs. Markets take turns so that they do not enlarge the burst of
 * requests. Some pages may fail as long as songs still come back.
 */
export const collectSearchResults = async (
  spotify: SpotifyGateway,
  queries: readonly PoolQuery[],
  years?: ReleaseYears,
): Promise<FetchedSongs> => {
  const markets = spotify.searchMarkets ?? [undefined];
  const searches: Search[] = markets.flatMap((market) =>
    queries.map((query) => ({ query, market, exhausted: false })),
  );
  const songs: Song[] = [];
  const found = new Set<string>();
  let failure: PromiseRejectedResult | undefined;

  for (let page = 0; found.size < targetSongs; page += 1) {
    const open = searches.filter(
      (search) => !search.exhausted && page < search.query.pages,
    );
    if (open.length === 0) break;
    for (const market of markets) {
      const results = await settleInBatches(
        open.filter((search) => search.market === market),
        searchConcurrency,
        async (search) => {
          try {
            return await searchPage(spotify, search, page, years);
          } catch (error) {
            // Asking again would only add to a rate limit.
            search.exhausted = true;
            throw error;
          }
        },
      );
      for (const result of results) {
        if (result.status === "rejected") {
          failure = result;
          continue;
        }
        for (const song of result.value) {
          songs.push(song);
          found.add(
            `${song.artists[0]?.toLowerCase()}:${normalizeTitle(song.title)}`,
          );
        }
      }
    }
  }
  if (songs.length === 0 && failure) throw failure.reason;
  return { songs: deduplicateSongs(songs), complete: !failure };
};
