import "dotenv/config";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { migrate } from "drizzle-orm/libsql/migrator";
import { db, initializeDatabase, sqliteClient } from "./database/client.js";
import { createAuth } from "./auth.js";
import { config } from "./config.js";
import { pruneBattleSessions } from "./database/repository.js";
import { formatError, apiRouter } from "./routes.js";
import { SpotifyApiError } from "./spotify/client.js";

export interface AppOptions {
  trustProxyHops?: number;
  rateLimitMaxRequests?: number;
  songRateLimitMaxRequests?: number;
  usersFile?: string | undefined;
  maxFailedLoginsPerMinute?: number;
}

const limiter = (limit: number, skip?: (path: string) => boolean) =>
  rateLimit({
    windowMs: config.rateLimitWindowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    ...(skip ? { skip: (request) => skip(request.path) } : {}),
    message: {
      error: {
        code: 429,
        message: "Too many requests. Wait a minute and try again.",
      },
    },
  });

const errorHandler: ErrorRequestHandler = (
  error,
  _request,
  response,
  _next,
) => {
  if (
    error instanceof SpotifyApiError &&
    error.retryAfterSeconds !== undefined
  ) {
    response.setHeader("Retry-After", String(error.retryAfterSeconds));
  }
  const formatted = formatError(error);
  if (formatted.status >= 500) console.error(error);
  response.status(formatted.status).json(formatted.body);
};

const corsOrigin = (): string[] | boolean =>
  process.env.CORS_ORIGIN?.split(",").map((origin) => origin.trim()) ??
  // Production is same-origin behind Caddy, so no cross-origin access.
  config.nodeEnvironment !== "production";

export const createApp = ({
  trustProxyHops = config.trustProxyHops,
  rateLimitMaxRequests = config.rateLimitMaxRequests,
  songRateLimitMaxRequests = config.songRateLimitMaxRequests,
  usersFile = config.usersFile,
  maxFailedLoginsPerMinute,
}: AppOptions = {}) => {
  const auth = createAuth({
    usersFile,
    sessionSecret: config.sessionSecret,
    secureCookie: config.nodeEnvironment === "production",
    ...(maxFailedLoginsPerMinute ? { maxFailedLoginsPerMinute } : {}),
  });
  const application = express();
  application.disable("x-powered-by");
  if (trustProxyHops > 0) application.set("trust proxy", trustProxyHops);
  application.use(helmet());
  application.use(cors({ origin: corsOrigin() }));
  application.use(express.json({ limit: "32kb" }));
  application.use(
    limiter(rateLimitMaxRequests, (path) => path === "/api/health"),
  );
  // Starting a battle can cost many Spotify requests, so it is limited harder.
  application.use("/api/songs", limiter(songRateLimitMaxRequests));
  application.use("/api/auth", auth.router);
  application.use("/api", auth.requireSession, apiRouter);
  application.use(errorHandler);
  return application;
};

export const app = createApp();

const dayMs = 86_400_000;

const pruneOldSessions = () =>
  pruneBattleSessions(Date.now() - config.sessionRetentionDays * dayMs).catch(
    (error: unknown) => console.error("Session pruning failed.", error),
  );

export const startServer = async (): Promise<ReturnType<typeof app.listen>> => {
  // Refuse to expose the app by accident.
  if (config.nodeEnvironment === "production" && !config.usersFile) {
    throw new Error("USERS_FILE must be set in production.");
  }
  await initializeDatabase();
  await migrate(db, { migrationsFolder: "./drizzle" });
  await pruneOldSessions();
  setInterval(() => void pruneOldSessions(), dayMs).unref();
  return app.listen(config.port, () => {
    console.log(`SongBattle API listening on port ${config.port}.`);
  });
};

const shutdown = (server: ReturnType<typeof app.listen>): void => {
  server.close(() => {
    sqliteClient.close();
    process.exit(0);
  });
};

const isMainModule = process.argv[1]
  ? fileURLToPath(import.meta.url) === process.argv[1]
  : false;

if (isMainModule) {
  const server = await startServer();
  process.once("SIGINT", () => shutdown(server));
  process.once("SIGTERM", () => shutdown(server));
}
