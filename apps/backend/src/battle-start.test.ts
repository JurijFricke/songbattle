import { genreSchema } from "@songbattle/contracts";
import { eq } from "drizzle-orm";
import request from "supertest";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";
import { db, prepareDatabase } from "./database/client.js";
import { battleSessions, playlistCache } from "./database/schema.js";
import { SpotifyApiError } from "./spotify/errors.js";
import type { SpotifyGateway } from "./spotify/client.js";
import type { SpotifyTrack } from "./spotify/types.js";

beforeAll(prepareDatabase);
afterEach(async () => {
  vi.restoreAllMocks();
  await db.delete(playlistCache);
});

let serial = 0;
const track = (): SpotifyTrack => {
  serial += 1;
  const id = `run${String(serial).padStart(19, "0")}`;
  return {
    id,
    name: `Start Song ${serial}`,
    type: "track",
    duration_ms: 200_000,
    popularity: 50,
    uri: `spotify:track:${id}`,
    artists: [{ name: `Start Artist ${serial}` }],
    album: { name: "Album", release_date: "1995-05-05", images: [] },
  };
};

const spotify = (
  searchTracks: SpotifyGateway["searchTracks"] = async () => ({
    tracks: { items: Array.from({ length: 5 }, track) },
  }),
): SpotifyGateway => ({
  isConfigured: true,
  isAuthenticated: false,
  searchTracks,
  getPlaylistTracks: async () => ({ items: [], next: null, total: 0 }),
});

const failing = (status: number, retryAfter?: number) =>
  spotify(async () => {
    throw new SpotifyApiError("nope", status, retryAfter);
  });

const storedSession = async (sessionId: string) =>
  (
    await db
      .select()
      .from(battleSessions)
      .where(eq(battleSessions.id, sessionId))
  )[0];

describe("starting a battle over HTTP", () => {
  it.each([
    ["", null],
    ["&genre=rock", "rock"],
    ["&decade=1990s", "1990s"],
    ["&decade=1990s&genre=rock", "1990s rock"],
  ])("opens a session for count=16%s", async (filters, sourceValue) => {
    const app = createApp({ spotify: spotify() });

    const response = await request(app).get(`/api/songs?count=16${filters}`);

    expect(response.status).toBe(200);
    expect(response.body.songs).toHaveLength(16);
    expect(await storedSession(response.body.sessionId)).toMatchObject({
      sourceType: "curated",
      sourceValue,
      effectiveCount: 16,
    });
  });

  it("defaults to the smallest bracket", async () => {
    const response = await request(createApp({ spotify: spotify() })).get(
      "/api/songs",
    );

    expect(response.body.requestedCount).toBe(16);
  });

  it("refuses a genre and decade that cannot fill a tournament", async () => {
    const response = await request(createApp()).get(
      "/api/songs?decade=1980s&genre=deutschrap",
    );

    expect(response.status).toBe(400);
  });

  it("says so when the filters leave too few songs", async () => {
    const empty = spotify(async () => ({ tracks: { items: [] } }));

    const response = await request(createApp({ spotify: empty })).get(
      `/api/songs?decade=1970s&genre=${genreSchema.enum.rock}`,
    );

    expect(response.status).toBe(422);
  });

  it.each([
    [404, 404],
    [429, 503],
    [500, 502],
  ])("turns a Spotify %i into %i", async (from, to) => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await request(
      createApp({ spotify: failing(from, 9) }),
    ).get("/api/songs");

    expect(response.status).toBe(to);
    expect(response.body.error.code).toBe(to);
    if (from !== 404) expect(response.headers["retry-after"]).toBe("9");
  });

  it("reports a missing Spotify setup as degraded", async () => {
    const app = createApp({
      spotify: { ...spotify(), isConfigured: false },
    });

    expect((await request(app).get("/api/health")).body.status).toBe(
      "degraded",
    );
  });

  it("has no statistics for a song that never played", async () => {
    const response = await request(createApp({ spotify: spotify() })).get(
      `/api/stats/${"z".repeat(22)}`,
    );

    expect(response.status).toBe(404);
  });
});
