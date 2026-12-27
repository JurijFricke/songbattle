import { describe, expect, it } from "vitest";
import type { Song } from "@songbattle/contracts";
import { selectBracket } from "./bracket.js";

const songs = (count: number): Song[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `4uLU6hMCjMI75M${String(index).padStart(2, "0")}QC`,
    title: `Song ${index}`,
    artists: [`Artist ${index % 8}`],
    album: { name: `Album ${index}` },
    durationMs: 180_000,
    popularity: 50,
    spotify: {
      provider: "spotify",
      contentType: "track",
      spotifyId: `4uLU6hMCjMI75M${String(index).padStart(2, "0")}QC`,
      spotifyUri: `spotify:track:4uLU6hMCjMI75M${String(index).padStart(2, "0")}QC`,
      embedUrl: `https://open.spotify.com/embed/track/4uLU6hMCjMI75M${String(index).padStart(2, "0")}QC`,
    },
  }));

describe("recently played songs", () => {
  const ids = (list: readonly Song[]) => list.map((song) => song.id);

  it("leaves them out while enough others remain", () => {
    const pool = songs(96);
    const played = pool.slice(0, 64);

    const result = selectBracket(pool, 32, played);

    expect(ids(result.songs).sort()).toEqual(ids(pool.slice(64)).sort());
  });

  it("fills up with the longest unplayed instead of shrinking", () => {
    const pool = songs(40);
    // Newest first: songs 8-39 were played after songs 0-7.
    const played = [...pool.slice(8), ...pool.slice(0, 8)];

    const result = selectBracket(pool, 16, played);

    expect(result.effectiveCount).toBe(16);
    expect(ids(result.songs)).toEqual(
      expect.arrayContaining(ids(pool.slice(0, 8))),
    );
  });

  it("recognises another release of a played song", () => {
    const pool = songs(17);
    const original = pool[0];
    const rerelease = { ...pool[1], id: "4uLU6hMCjMI75M99QC" } as Song;
    const played = [
      {
        ...rerelease,
        title: `${original?.title} - Remastered`,
        artists: original?.artists ?? [],
      },
    ];

    const result = selectBracket(pool, 16, played);

    expect(ids(result.songs)).not.toContain(original?.id);
  });
});

describe("selectBracket", () => {
  it("returns the requested power-of-two bracket", () => {
    const result = selectBracket(songs(64), 16);
    expect(result.songs).toHaveLength(16);
    expect(result.effectiveCount).toBe(16);
    expect(result.warning).toBeUndefined();
  });

  it("downsized when the source cannot fill the requested bracket", () => {
    const result = selectBracket(songs(20), 32);
    expect(result.effectiveCount).toBe(16);
    expect(result.songs).toHaveLength(16);
    expect(result.warning).toBeDefined();
  });

  it("rejects sources that cannot fill the minimum bracket", () => {
    expect(() => selectBracket(songs(8), 16)).toThrow(/16-song bracket/i);
  });

  it("keeps different non-Latin titles by one artist apart", () => {
    const pool = songs(16).map((song, index) => ({
      ...song,
      artists: ["Artist"],
      title: `曲${String.fromCharCode(0x4e00 + index)}`,
    }));

    expect(selectBracket(pool, 16).effectiveCount).toBe(16);
  });
});
