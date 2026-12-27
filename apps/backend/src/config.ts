import "dotenv/config";

// The only module that reads the environment.

const text = (name: string): string | undefined =>
  process.env[name] || undefined;

const integer = (name: string, fallback: number, minimum = 1): number => {
  const raw = text(name);
  if (!raw) return fallback;
  const value = Number.parseInt(raw, 10);
  if (!Number.isFinite(value) || value < minimum)
    throw new Error(`${name} must be an integer of at least ${minimum}.`);
  return value;
};

const list = (name: string): string[] | undefined =>
  text(name)
    ?.split(",")
    .map((entry) => entry.trim());

export const config = {
  production: process.env.NODE_ENV === "production",
  port: integer("PORT", 3001),
  corsOrigins: list("CORS_ORIGIN"),
  // Number of reverse proxies in front of the API, used to find the client IP.
  trustProxyHops: integer("TRUST_PROXY_HOPS", 0, 0),
  rateLimit: {
    windowMs: integer("RATE_LIMIT_WINDOW_MS", 60_000),
    maxRequests: integer("RATE_LIMIT_MAX_REQUESTS", 300),
    maxSongRequests: integer("SONG_RATE_LIMIT_MAX_REQUESTS", 20),
  },
  auth: {
    // Login is required when this file is set.
    usersFile: text("USERS_FILE"),
    sessionSecret: text("SESSION_SECRET"),
  },
  database: {
    url: text("DATABASE_URL") ?? "file:./data/songbattle.db",
    authToken: text("DATABASE_AUTH_TOKEN"),
    backupDirectory: text("BACKUP_DIRECTORY"),
  },
  retention: {
    sessionDays: integer("SESSION_RETENTION_DAYS", 30),
    songCacheMaxSize: integer("SONG_POOL_MAX_SIZE", 100_000),
    playlistCacheTtlMs: integer("SONG_CACHE_TTL_SECONDS", 86_400) * 1000,
  },
  spotify: {
    clientId: text("SPOTIFY_CLIENT_ID") ?? "",
    clientSecret: text("SPOTIFY_CLIENT_SECRET") ?? "",
    market: text("SPOTIFY_MARKET") ?? "DE",
    // Also searched for the app's own pools, after the main market.
    extraSearchMarkets: list("SPOTIFY_EXTRA_MARKETS") ?? ["US"],
    maxAttempts: integer("SPOTIFY_MAX_ATTEMPTS", 3),
    maxRetryDelayMs: integer("SPOTIFY_MAX_RETRY_DELAY_SECONDS", 10) * 1000,
  },
} as const;
