import "dotenv/config";

const integerEnvironment = (
  name: string,
  fallback: number,
  minimum = 1,
): number => {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number.parseInt(raw, 10);
  if (!Number.isFinite(value) || value < minimum)
    throw new Error(`${name} must be an integer of at least ${minimum}.`);
  return value;
};

export const config = {
  nodeEnvironment: process.env.NODE_ENV ?? "development",
  port: integerEnvironment("PORT", 3001),
  rateLimitWindowMs: integerEnvironment("RATE_LIMIT_WINDOW_MS", 60_000),
  rateLimitMaxRequests: integerEnvironment("RATE_LIMIT_MAX_REQUESTS", 300),
  songRateLimitMaxRequests: integerEnvironment(
    "SONG_RATE_LIMIT_MAX_REQUESTS",
    20,
  ),
  // Number of reverse proxies in front of the API, used to find the client IP.
  trustProxyHops: integerEnvironment("TRUST_PROXY_HOPS", 0, 0),
  // Login is required when this file is set; see auth.ts.
  usersFile: process.env.USERS_FILE || undefined,
  sessionSecret: process.env.SESSION_SECRET || undefined,
  sessionRetentionDays: integerEnvironment("SESSION_RETENTION_DAYS", 30),
  songCacheMaxSize: integerEnvironment("SONG_POOL_MAX_SIZE", 20_000),
  playlistCacheTtlMs:
    integerEnvironment("SONG_CACHE_TTL_SECONDS", 86_400) * 1000,
  spotifyMaxAttempts: integerEnvironment("SPOTIFY_MAX_ATTEMPTS", 3),
  spotifyMaxRetryDelayMs:
    integerEnvironment("SPOTIFY_MAX_RETRY_DELAY_SECONDS", 10) * 1000,
} as const;
