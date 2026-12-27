import { genreSchema, type BattleSource } from "@songbattle/contracts";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { db, prepareDatabase } from "../database/client.js";
import { playlistCache } from "../database/schema.js";
import { selectBracket } from "../domain/bracket.js";
import type { SpotifyGateway } from "../spotify/client.js";
import { SpotifyApiError } from "../spotify/errors.js";
import type { SpotifyTrack } from "../spotify/types.js";
import { poolFor, spotlightQueries } from "./song-pools.js";
import { createSongLibrary } from "./song-library.js";

beforeAll(async () => {
  await prepareDatabase();
});

afterEach(async () => {
  vi.restoreAllMocks();
  await db.delete(playlistCache);
});

let serial = 0;
const makeTrack = (overrides: Partial<SpotifyTrack> = {}): SpotifyTrack => {
  serial += 1;
  const id = `svc${String(serial).padStart(19, "0")}`;
  return {
    id,
    name: `Service Song ${serial}`,
    type: "track",
    duration_ms: 200_000,
    popularity: 50,
    uri: `spotify:track:${id}`,
    artists: [{ name: `Service Artist ${serial}` }],
    album: { name: "Album", release_date: "1995-05-05", images: [] },
    ...overrides,
  };
};

const page = (count: number, overrides: Partial<SpotifyTrack> = {}) => ({
  tracks: {
    items: Array.from({ length: count }, () => makeTrack(overrides)),
  },
});

const spotify: SpotifyGateway = {
  isConfigured: true,
  isAuthenticated: true,
  searchTracks: async () => ({ tracks: { items: [] } }),
  getPlaylistTracks: async () => ({ items: [], next: null, total: 0 }),
};
// Random single years would make the number of searches unpredictable.
const noSpotlight = () => [];
const library = createSongLibrary(spotify, noSpotlight);
const resolveBattleSongs = async (source: BattleSource, count: number) =>
  selectBracket(await library(source), count);

describe("song pools", () => {
  it("defines searches for every offered genre", () => {
    for (const genre of genreSchema.options) {
      expect(
        poolFor({ type: "curated", genre }).queries.length,
      ).toBeGreaterThan(0);
    }
  });
});

describe("several markets", () => {
  it("finishes one market before the next and merges the results", async () => {
    const markets: (string | undefined)[] = [];
    const twoMarkets = createSongLibrary(
      {
        ...spotify,
        searchMarkets: ["DE", "US"],
        searchTracks: async (_query, _years, _offset, market) => {
          markets.push(market);
          return page(1);
        },
      },
      noSpotlight,
    );

    const songs = await twoMarkets({ type: "curated", genre: "rock" });

    expect(markets).toEqual(Array(20).fill(["DE", "US"]).flat());
    expect(songs).toHaveLength(40);
  });
});

describe("german music", () => {
  it("keeps only recordings from German-speaking countries", async () => {
    const german = createSongLibrary(
      {
        ...spotify,
        searchTracks: async () => ({
          tracks: {
            items: ["CH", "GB"].map((country) =>
              makeTrack({
                name: `From ${country}`,
                external_ids: { isrc: `${country}ABC0000001` },
              }),
            ),
          },
        }),
      },
      noSpotlight,
    );

    const songs = await german({ type: "curated", genre: "german" });

    expect([...new Set(songs.map((song) => song.title))]).toEqual(["From CH"]);
  });
});

describe("deutschrap", () => {
  it("keeps only German, Austrian and Swiss recordings", async () => {
    const from = (country: string) =>
      makeTrack({
        name: `From ${country}`,
        external_ids: { isrc: `${country}ABC0000001` },
        album: { name: "A", release_date: "2015-01-01", images: [] },
      });
    const german = createSongLibrary(
      {
        ...spotify,
        searchTracks: async () => ({
          tracks: { items: [from("DE"), from("AT"), from("US"), makeTrack()] },
        }),
      },
      noSpotlight,
    );

    const songs = await german({ type: "curated", genre: "deutschrap" });

    expect([...new Set(songs.map((song) => song.title))].sort()).toEqual([
      "From AT",
      "From DE",
    ]);
  });

  it("starts in 2000 when no decade is chosen", () => {
    const pool = poolFor({ type: "curated", genre: "deutschrap" });

    expect(pool.releaseYears?.[0]).toBe(2000);
  });
});

describe("single years that change with every refresh", () => {
  it("stay within the pool's years and keep its filters", () => {
    const pool = poolFor({
      type: "curated",
      genre: "german",
      decade: "1980s",
    });

    const spotlight = spotlightQueries(pool);

    expect(new Set(spotlight.map(({ yearRange }) => yearRange)).size).toBe(4);
    for (const { yearRange, isrcCountries } of spotlight) {
      expect(Number(yearRange)).toBeGreaterThanOrEqual(1980);
      expect(Number(yearRange)).toBeLessThanOrEqual(1989);
      expect(isrcCountries).toContain("DE");
    }
  });

  it("are searched along with the broad searches", async () => {
    const search = vi.spyOn(spotify, "searchTracks");

    await createSongLibrary(spotify)({ type: "curated", genre: "rock" });

    const years = search.mock.calls.map(([, range]) => range);
    expect(years.filter(Boolean)).toHaveLength(4);
  });
});

describe("how deep a pool is read", () => {
  it("stops once the pool is big enough", async () => {
    const search = vi
      .spyOn(spotify, "searchTracks")
      .mockImplementation(async () => page(50));

    await library({ type: "curated", genre: "alternative" });

    // Five searches could read 20 pages each; 40 pages of 50 are enough.
    expect(search).toHaveBeenCalledTimes(40);
  });

  it("gives up on a search that fails and keeps the rest", async () => {
    const search = vi
      .spyOn(spotify, "searchTracks")
      .mockImplementation(async (query) => {
        if (query === "genre:indie") throw new Error("busy");
        return page(50);
      });

    const songs = await library({ type: "curated", genre: "indie" });

    expect(songs).toHaveLength(1000);
    expect(
      search.mock.calls.filter(([query]) => query === "genre:indie"),
    ).toHaveLength(1);
  });
});

describe("genre spellings", () => {
  it.each([
    ["hip-hop", "genre:hiphop"],
    ["indie-pop", 'genre:"indie pop"'],
  ] as const)("searches %s as Spotify understands it", (genre, expected) => {
    const { queries } = poolFor({ type: "curated", genre });

    expect(queries.map(({ query }) => query)).toEqual([expected]);
  });
});

describe("combined decade and genre", () => {
  it.each(genreSchema.options)("searches %s within the decade", (genre) => {
    const pool = poolFor({ type: "curated", genre, decade: "1990s" });
    const plain = poolFor({ type: "curated", genre });

    expect(pool.releaseYears).toEqual([1990, 1999]);
    expect(pool.queries).toEqual(
      plain.queries.map((query) => ({ ...query, yearRange: "1990-1999" })),
    );
  });

  it("caches every combination separately, keeping the single-filter keys", () => {
    const key = (filters: { genre?: "rock"; decade?: "1990s" }) =>
      poolFor({ type: "curated", ...filters }).key;

    expect([
      key({}),
      key({ genre: "rock" }),
      key({ decade: "1990s" }),
      key({ genre: "rock", decade: "1990s" }),
    ]).toEqual([
      "pool:random",
      "pool:genre:rock",
      "pool:decade:1990s",
      "pool:genre:rock:decade:1990s",
    ]);
  });

  it("returns only the genre's releases from that decade", async () => {
    const search = vi
      .spyOn(spotify, "searchTracks")
      .mockImplementation(async (_query, yearRange) => ({
        tracks: {
          items: [
            ...page(5).tracks.items,
            makeTrack({
              name: `Outside ${yearRange}`,
              album: { name: "A", release_date: "2011-01-01", images: [] },
            }),
          ],
        },
      }));

    const result = await resolveBattleSongs(
      { type: "curated", genre: "rock", decade: "1990s" },
      32,
    );

    expect(
      search.mock.calls.every(
        ([query, years]) => query === "genre:rock" && years === "1990-1999",
      ),
    ).toBe(true);
    expect(result.songs.map((song) => song.title)).not.toContain(
      "Outside 1990-1999",
    );
  });
});

describe("drawing a bracket from a source", () => {
  it("fills the biggest genre bracket from several result pages", async () => {
    const search = vi
      .spyOn(spotify, "searchTracks")
      .mockImplementation(async () => page(50));

    const result = await resolveBattleSongs(
      { type: "curated", genre: "rock" },
      128,
    );

    expect(result.effectiveCount).toBe(128);
    expect(search.mock.calls.map((call) => call[2])).toContain(350);
  });

  it("serves the cached pool without asking Spotify again", async () => {
    const search = vi
      .spyOn(spotify, "searchTracks")
      .mockImplementation(async () => page(10));
    await resolveBattleSongs({ type: "curated", genre: "pop" }, 16);
    const calls = search.mock.calls.length;

    await resolveBattleSongs({ type: "curated", genre: "pop" }, 16);

    expect(search.mock.calls.length).toBe(calls);
  });

  it("shares one refresh between concurrent requests", async () => {
    const search = vi
      .spyOn(spotify, "searchTracks")
      .mockImplementation(async () => page(10));
    const source = { type: "curated", genre: "metal" } as const;

    await Promise.all([
      resolveBattleSongs(source, 16),
      resolveBattleSongs(source, 16),
    ]);

    expect(search.mock.calls.length).toBe(poolFor(source).queries[0]?.pages);
  });

  it("does not build the random pool from visitors' playlists", async () => {
    vi.spyOn(spotify, "getPlaylistTracks").mockResolvedValue({
      items: Array.from({ length: 20 }, () => ({
        item: makeTrack({ name: `Private taste ${serial}` }),
      })),
      next: null,
      total: 20,
    });
    await resolveBattleSongs(
      {
        type: "playlist",
        playlistUrl: "https://open.spotify.com/playlist/visitor",
      },
      16,
    );
    vi.spyOn(spotify, "searchTracks").mockImplementation(async () => page(5));

    const random = await resolveBattleSongs({ type: "curated" }, 32);

    expect(
      random.songs.filter((song) => song.title.startsWith("Private taste")),
    ).toEqual([]);
  });

  it("drops releases outside the requested decade", async () => {
    vi.spyOn(spotify, "searchTracks").mockImplementation(async () => ({
      tracks: {
        items: [
          ...page(5).tracks.items,
          makeTrack({
            name: "Later reissue",
            album: { name: "A", release_date: "2011-01-01", images: [] },
          }),
        ],
      },
    }));

    const result = await resolveBattleSongs(
      { type: "curated", decade: "1990s" },
      32,
    );

    expect(result.songs.map((song) => song.title)).not.toContain(
      "Later reissue",
    );
  });

  it("falls back to an expired pool when Spotify is unavailable", async () => {
    const source = { type: "curated", genre: "dance" } as const;
    const search = vi
      .spyOn(spotify, "searchTracks")
      .mockImplementation(async () => page(10));
    await resolveBattleSongs(source, 16);
    await db.update(playlistCache).set({ expiresAt: 0 });
    search.mockRejectedValue(new SpotifyApiError("down", 500));

    const result = await resolveBattleSongs(source, 16);

    expect(result.effectiveCount).toBe(16);
  });

  it("reports the Spotify error when there is nothing to fall back on", async () => {
    vi.spyOn(spotify, "searchTracks").mockRejectedValue(
      new SpotifyApiError("busy", 429),
    );

    await expect(
      resolveBattleSongs({ type: "curated", genre: "indie" }, 16),
    ).rejects.toMatchObject({ status: 429 });
  });

  it("rejects a non-playlist link with 400", async () => {
    await expect(
      resolveBattleSongs(
        { type: "playlist", playlistUrl: "https://example.com/x" },
        16,
      ),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("rejects a pool that is too small with 422", async () => {
    vi.spyOn(spotify, "searchTracks").mockResolvedValue({
      tracks: { items: [] },
    });

    await expect(
      resolveBattleSongs({ type: "curated", genre: "r-n-b" }, 16),
    ).rejects.toMatchObject({ status: 422 });
  });
});
