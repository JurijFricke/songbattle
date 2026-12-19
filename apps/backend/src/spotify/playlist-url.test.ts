import { describe, expect, it } from "vitest";
import { extractPlaylistId } from "./playlist-url.js";

const id = "3q9Fh1QK2OMBHh3FIHE7kV";

describe("extractPlaylistId", () => {
  it.each([
    `https://open.spotify.com/playlist/${id}`,
    `https://open.spotify.com/playlist/${id}?si=abc123`,
    `https://open.spotify.com/intl-de/playlist/${id}`,
    `https://open.spotify.com/user/someone/playlist/${id}`,
    `spotify:playlist:${id}`,
  ])("reads %s", (url) => {
    expect(extractPlaylistId(url)).toBe(id);
  });

  it.each([
    "not a url",
    `https://example.com/playlist/${id}`,
    `https://open.spotify.com/album/${id}`,
    "https://open.spotify.com/playlist/",
    "spotify:track:abc",
  ])("rejects %s", (url) => {
    expect(extractPlaylistId(url)).toBeNull();
  });
});
