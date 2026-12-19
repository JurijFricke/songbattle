import { Buffer } from "node:buffer";
import { createSingleFlight } from "../lib/single-flight.js";
import { fetchWithRetry, readJson } from "./http.js";
import { spotifyTokenResponseSchema } from "./types.js";

const tokenUrl = "https://accounts.spotify.com/api/token";
const expiryMarginMs = 60_000;

export interface Credentials {
  clientId: string;
  clientSecret: string;
}

/** Obtains client-credentials tokens and reuses them until shortly before expiry. */
export class SpotifyTokenProvider {
  private token: { value: string; expiresAt: number } | null = null;
  private readonly singleFlight = createSingleFlight<string>();

  public constructor(private readonly credentials: Credentials) {}

  public get isConfigured(): boolean {
    const { clientId, clientSecret } = this.credentials;
    return clientId.length > 0 && clientSecret.length > 0;
  }

  public get isAuthenticated(): boolean {
    return this.token !== null && this.token.expiresAt > Date.now();
  }

  public async getToken(): Promise<string> {
    if (!this.isConfigured)
      throw new Error("Spotify API credentials are not configured.");
    if (this.token && this.token.expiresAt > Date.now() + expiryMarginMs)
      return this.token.value;
    return this.singleFlight("token", () => this.refresh());
  }

  private async refresh(): Promise<string> {
    const { clientId, clientSecret } = this.credentials;
    const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
    const response = await fetchWithRetry(
      tokenUrl,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${basic}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: "grant_type=client_credentials",
      },
      { maxAttempts: 1, maxRetryDelayMs: 0 },
    );
    const token = await readJson(response, spotifyTokenResponseSchema);
    this.token = {
      value: token.access_token,
      expiresAt: Date.now() + token.expires_in * 1000,
    };
    return token.access_token;
  }
}
