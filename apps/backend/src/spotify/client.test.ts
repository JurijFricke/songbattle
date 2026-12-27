import { afterEach, describe, expect, it, vi } from "vitest";
import { SpotifyClient } from "./client.js";

const options = {
  clientId: "id",
  clientSecret: "secret",
  market: "DE",
  maxAttempts: 3,
  maxRetryDelayMs: 1,
};

const json = (body: unknown, init?: ResponseInit) =>
  new Response(JSON.stringify(body), init);
const token = (expiresIn = 3600) =>
  json({ access_token: "abc", token_type: "Bearer", expires_in: expiresIn });
const emptySearch = () => json({ tracks: { items: [] } });
const busy = (headers: Record<string, string> = {}) =>
  new Response("", { status: 429, headers });

/** Answers token requests itself and API requests from the queue. */
const spotifyApi = (
  api: (() => Response)[],
  issueToken: () => Response = token,
) => {
  const fetchMock = vi.fn(async (url: URL | string, _init?: RequestInit) =>
    String(url).includes("accounts.spotify.com")
      ? issueToken()
      : (api.shift() ?? emptySearch)(),
  );
  vi.stubGlobal("fetch", fetchMock);
  const urls = () => fetchMock.mock.calls.map(([url]) => String(url));
  return {
    fetchMock,
    tokenRequests: () => urls().filter((url) => url.includes("accounts")),
    apiRequests: () => urls().filter((url) => url.includes("api.spotify")),
  };
};

afterEach(() => vi.unstubAllGlobals());

describe("SpotifyClient", () => {
  it("searches with the market, offset and year range", async () => {
    const { fetchMock, apiRequests } = spotifyApi([]);

    await new SpotifyClient(options).searchTracks(
      "genre:rock",
      "1990-1999",
      50,
    );

    const url = new URL(apiRequests()[0] ?? "");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      q: "genre:rock year:1990-1999",
      type: "track",
      limit: "50",
      offset: "50",
      market: "DE",
    });
    expect(fetchMock.mock.calls.at(-1)?.[1]?.headers).toEqual({
      Authorization: "Bearer abc",
    });
  });

  it("lists the main market first and searches the one asked for", async () => {
    const { apiRequests } = spotifyApi([]);
    const client = new SpotifyClient({
      ...options,
      extraSearchMarkets: ["US", "DE"],
    });

    await client.searchTracks("genre:rock", undefined, 0, "US");

    expect(client.searchMarkets).toEqual(["DE", "US"]);
    expect(apiRequests()[0]).toContain("market=US");
  });

  it("reads playlist pages", async () => {
    const { apiRequests } = spotifyApi([
      () => json({ items: [], next: null, total: 0 }),
    ]);

    await new SpotifyClient(options).getPlaylistTracks("list", 100, 50);

    expect(apiRequests()[0]).toContain(
      "/playlists/list/items?offset=100&limit=50&market=DE",
    );
  });

  it("asks for one token and reuses it", async () => {
    const { tokenRequests } = spotifyApi([]);
    const client = new SpotifyClient(options);
    expect(client.isAuthenticated).toBe(false);

    await Promise.all([client.searchTracks("a"), client.searchTracks("b")]);
    await client.searchTracks("c");

    expect(tokenRequests()).toHaveLength(1);
    expect(client.isAuthenticated).toBe(true);
  });

  it("renews a token that is about to expire", async () => {
    const { tokenRequests } = spotifyApi([], () => token(30));
    const client = new SpotifyClient(options);

    await client.searchTracks("a");
    await client.searchTracks("b");

    expect(tokenRequests()).toHaveLength(2);
  });

  it("refuses to call Spotify without credentials", async () => {
    const { fetchMock } = spotifyApi([]);
    const client = new SpotifyClient({ ...options, clientSecret: "" });

    expect(client.isConfigured).toBe(false);
    await expect(client.searchTracks("a")).rejects.toThrow(/not configured/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([{ "retry-after": "1" }, {} as Record<string, string>])(
    "retries while rate limited (%j)",
    async (headers) => {
      const { apiRequests } = spotifyApi([() => busy(headers)]);

      await new SpotifyClient(options).searchTracks("a");

      expect(apiRequests()).toHaveLength(2);
    },
  );

  it("gives up after the last attempt and passes on Retry-After", async () => {
    const limited = () => busy({ "retry-after": "7" });
    const { apiRequests } = spotifyApi([limited, limited, limited]);

    await expect(
      new SpotifyClient(options).searchTracks("a"),
    ).rejects.toMatchObject({ status: 429, retryAfterSeconds: 7 });
    expect(apiRequests()).toHaveLength(3);
  });

  it("does not retry other failures", async () => {
    const { apiRequests } = spotifyApi([
      () => new Response("", { status: 403 }),
    ]);

    await expect(
      new SpotifyClient(options).searchTracks("a"),
    ).rejects.toMatchObject({ status: 403 });
    expect(apiRequests()).toHaveLength(1);
  });

  it.each([
    ["API", [() => json({ unexpected: true })], token],
    ["token", [], () => json({})],
  ])("reports a malformed %s reply as 502", async (_name, api, issueToken) => {
    spotifyApi(api, issueToken);

    await expect(
      new SpotifyClient(options).searchTracks("a"),
    ).rejects.toMatchObject({ status: 502 });
  });
});
