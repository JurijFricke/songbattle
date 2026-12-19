import { genreSchema, type BattleSource } from "@songbattle/contracts";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { db, prepareDatabase } from "../database/client.js";
import { playlistCache } from "../database/schema.js";
import { selectBracket } from "../domain/bracket.js";
import type { SpotifyGateway } from "../spotify/client.js";
import { SpotifyApiError } from "../spotify/errors.js";
import type { SpotifyTrack } from "../spotify/types.js";
import { poolFor } from "./song-pools.js";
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
const library = createSongLibrary(spotify);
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

  it.each(["hip-hop", "alternative", "german"] as const)(
    "builds %s from artists because Spotify has no usable filter",
    (genre) => {
      const { queries } = poolFor({ type: "curated", genre });

      expect(queries.length).toBeGreaterThanOrEqual(20);
      expect(queries.every(({ query }) => query.startsWith("artist:"))).toBe(
        true,
      );
    },
  );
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
  it("fills a 256-song genre bracket from several result pages", async () => {
    const search = vi
      .spyOn(spotify, "searchTracks")
      .mockImplementation(async () => page(50));

    const result = await resolveBattleSongs(
      { type: "curated", genre: "rock" },
      256,
    );

    expect(result.effectiveCount).toBe(256);
    expect(search.mock.calls.map((call) => call[2])).toContain(350);
  });

  it("keeps only tracks led by the artist an artist pool asked for", async () => {
    vi.spyOn(spotify, "searchTracks").mockImplementation(async (query) => {
      const name = query.slice('artist:"'.length, -1);
      const byArtist = page(2, { artists: [{ name }] }).tracks.items;
      const lookalike = makeTrack({ artists: [{ name: `${name} Junior` }] });
      const featured = makeTrack({ artists: [{ name: "Other" }, { name }] });
      return { tracks: { items: [...byArtist, lookalike, featured] } };
    });
    const source = { type: "curated", genre: "hip-hop" } as const;
    const artists = poolFor(source).queries.map((query) => query.leadArtist);

    const result = await resolveBattleSongs(source, 32);

    expect(
      result.songs.every((song) => artists.includes(song.artists[0])),
    ).toBe(true);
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
