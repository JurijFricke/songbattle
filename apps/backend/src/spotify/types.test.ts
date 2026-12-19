import { describe, expect, it } from "vitest";
import {
  spotifyPlaylistTracksResponseSchema,
  spotifySearchResponseSchema,
} from "./types.js";

const track = {
  id: "4uLU6hMCjMI75M1A2tKUQC",
  name: "Song",
  type: "track",
  duration_ms: 1000,
  popularity: 10,
  uri: "spotify:track:4uLU6hMCjMI75M1A2tKUQC",
  artists: [{ name: "Artist" }],
  album: { name: "Album", images: [] },
};

describe("Spotify responses", () => {
  it("keeps good tracks when a playlist holds episodes or broken entries", () => {
    const parsed = spotifyPlaylistTracksResponseSchema.parse({
      items: [
        { item: track },
        { item: { type: "episode", name: "Podcast" } },
        { item: { ...track, album: { name: "", images: [] } } },
        null,
      ],
      next: null,
      total: 4,
    });

    // Positions are kept so that paging offsets stay correct.
    expect(parsed.items).toHaveLength(4);
    expect(parsed.items.map((entry) => entry.item?.name ?? null)).toEqual([
      "Song",
      null,
      null,
      null,
    ]);
  });

  it("nulls unusable search results", () => {
    const parsed = spotifySearchResponseSchema.parse({
      tracks: { items: [null, track] },
    });

    expect(parsed.tracks.items.map((item) => item?.name ?? null)).toEqual([
      null,
      "Song",
    ]);
  });
});
