import type { Server } from "node:http";
import { createApp } from "./app.js";
import { config } from "./config.js";
import { prepareDatabase, sqliteClient } from "./database/client.js";
import { pruneBattleSessions } from "./database/sessions.js";

const dayMs = 86_400_000;

// Refuse to expose the app by accident.
const assertSafeConfiguration = (): void => {
  if (config.production && !config.auth.usersFile) {
    throw new Error("USERS_FILE must be set in production.");
  }
};

const pruneOldSessions = async (): Promise<void> => {
  const cutoff = Date.now() - config.retention.sessionDays * dayMs;
  try {
    await pruneBattleSessions(cutoff);
  } catch (error) {
    console.error("Session pruning failed.", error);
  }
};

const schedulePruning = async (): Promise<void> => {
  await pruneOldSessions();
  setInterval(() => void pruneOldSessions(), dayMs).unref();
};

const shutDownOnSignal = (server: Server): void => {
  const shutDown = (): void => {
    server.close(() => {
      sqliteClient.close();
      process.exit(0);
    });
  };
  process.once("SIGINT", shutDown);
  process.once("SIGTERM", shutDown);
};

const start = async (): Promise<void> => {
  assertSafeConfiguration();
  await prepareDatabase();
  await schedulePruning();
  const server = createApp().listen(config.port, () => {
    console.log(`SongBattle API listening on port ${config.port}.`);
  });
  shutDownOnSignal(server);
};

await start();
