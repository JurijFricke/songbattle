import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import { createAuthenticator } from "./auth/authenticator.js";
import { requireSession } from "./auth/require-session.js";
import { config } from "./config.js";
import { errorHandler } from "./http/error-handler.js";
import { createRateLimiter } from "./http/rate-limit.js";
import { authRouter } from "./http/routes/auth.js";
import { battleRouter } from "./http/routes/battles.js";
import { healthRouter } from "./http/routes/health.js";
import { statsRouter } from "./http/routes/stats.js";
import { createBattleStarter } from "./services/battle-service.js";
import { createSongLibrary } from "./services/song-library.js";
import { SpotifyClient, type SpotifyGateway } from "./spotify/client.js";

export interface AppOptions {
  trustProxyHops?: number;
  rateLimitMaxRequests?: number;
  songRateLimitMaxRequests?: number;
  usersFile?: string | undefined;
  maxFailedLoginsPerMinute?: number;
  spotify?: SpotifyGateway;
}

const tooManyRequests = "Too many requests. Wait a minute and try again.";

// Production is same-origin behind Caddy, so no cross-origin access there.
const corsOrigin = (): string[] | boolean =>
  config.corsOrigins ?? !config.production;

const addMiddleware = (app: Express, trustProxyHops: number): void => {
  app.disable("x-powered-by");
  if (trustProxyHops > 0) app.set("trust proxy", trustProxyHops);
  app.use(helmet());
  app.use(cors({ origin: corsOrigin() }));
  app.use(express.json({ limit: "32kb" }));
};

const addRateLimits = (
  app: Express,
  maxRequests: number,
  maxSongRequests: number,
): void => {
  const { windowMs } = config.rateLimit;
  app.use(
    createRateLimiter(tooManyRequests, {
      windowMs,
      limit: maxRequests,
      skip: (request) => request.path === "/api/health",
    }),
  );
  // Starting a battle can cost many Spotify requests, so it is limited harder.
  app.use(
    "/api/songs",
    createRateLimiter(tooManyRequests, { windowMs, limit: maxSongRequests }),
  );
};

/** The composition root: wires the parts together without starting anything. */
export const createApp = ({
  trustProxyHops = config.trustProxyHops,
  rateLimitMaxRequests = config.rateLimit.maxRequests,
  songRateLimitMaxRequests = config.rateLimit.maxSongRequests,
  usersFile = config.auth.usersFile,
  maxFailedLoginsPerMinute = 10,
  spotify = new SpotifyClient(config.spotify),
}: AppOptions = {}): Express => {
  const authenticator = createAuthenticator({
    usersFile,
    sessionSecret: config.auth.sessionSecret,
    secureCookie: config.production,
  });
  const startBattle = createBattleStarter(createSongLibrary(spotify));

  const app = express();
  addMiddleware(app, trustProxyHops);
  addRateLimits(app, rateLimitMaxRequests, songRateLimitMaxRequests);
  app.use("/api/auth", authRouter(authenticator, maxFailedLoginsPerMinute));
  // Open without login for the container's own probe.
  app.use("/api/health", healthRouter(spotify));
  app.use("/api", requireSession(authenticator));
  app.use("/api", battleRouter(startBattle));
  app.use("/api/stats", statsRouter());
  app.use(errorHandler);
  return app;
};
