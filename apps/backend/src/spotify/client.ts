import {
  fetchWithRetry,
  readJson,
  type RetryPolicy,
  type Schema,
} from "./http.js";
import { SpotifyTokenProvider, type Credentials } from "./token-provider.js";
import {
  spotifyPlaylistTracksResponseSchema,
  spotifySearchResponseSchema,
  type SpotifyPlaylistTracksResponse,
  type SpotifySearchResponse,
} from "./types.js";

const apiBaseUrl = "https://api.spotify.com/v1";
export const searchPageSize = 50;

/** What the application needs from Spotify. */
export interface SpotifyGateway {
  readonly isConfigured: boolean;
  readonly isAuthenticated: boolean;
  searchTracks(
    query: string,
    yearRange?: string,
    offset?: number,
  ): Promise<SpotifySearchResponse>;
  getPlaylistTracks(
    playlistId: string,
    offset: number,
    limit: number,
  ): Promise<SpotifyPlaylistTracksResponse>;
}

export type SpotifyClientOptions = Credentials &
  RetryPolicy & { market: string };

export class SpotifyClient implements SpotifyGateway {
  private readonly tokens: SpotifyTokenProvider;

  public constructor(private readonly options: SpotifyClientOptions) {
    this.tokens = new SpotifyTokenProvider(options);
  }

  public get isConfigured(): boolean {
    return this.tokens.isConfigured;
  }

  public get isAuthenticated(): boolean {
    return this.tokens.isAuthenticated;
  }

  public searchTracks(
    query: string,
    yearRange?: string,
    offset = 0,
  ): Promise<SpotifySearchResponse> {
    return this.get("/search", spotifySearchResponseSchema, {
      q: yearRange ? `${query} year:${yearRange}` : query,
      type: "track",
      limit: String(searchPageSize),
      offset: String(offset),
    });
  }

  public getPlaylistTracks(
    playlistId: string,
    offset: number,
    limit: number,
  ): Promise<SpotifyPlaylistTracksResponse> {
    return this.get(
      `/playlists/${playlistId}/items`,
      spotifyPlaylistTracksResponseSchema,
      { offset: String(offset), limit: String(limit) },
    );
  }

  private async get<T>(
    path: string,
    schema: Schema<T>,
    parameters: Record<string, string>,
  ): Promise<T> {
    const url = new URL(`${apiBaseUrl}${path}`);
    url.search = new URLSearchParams({
      ...parameters,
      market: this.options.market,
    }).toString();
    const authorization = `Bearer ${await this.tokens.getToken()}`;
    const response = await fetchWithRetry(
      url,
      { headers: { Authorization: authorization } },
      this.options,
    );
    return readJson(response, schema);
  }
}
