import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { config } from "../config.js";
import * as schema from "./schema.js";

const { url, authToken } = config.database;

const ensureLocalDatabaseDirectory = (): void => {
  if (!url.startsWith("file:")) return;
  mkdirSync(dirname(resolve(url.slice("file:".length))), { recursive: true });
};

ensureLocalDatabaseDirectory();

export const sqliteClient = createClient({
  url,
  ...(authToken ? { authToken } : {}),
});

export const db = drizzle(sqliteClient, { schema });

export type Database = typeof db;
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
/** Either the database or a running transaction. */
export type Executor = Database | Transaction;

/** Configures the connection and applies pending migrations. */
export const prepareDatabase = async (): Promise<void> => {
  await sqliteClient.execute("PRAGMA foreign_keys = ON");
  await sqliteClient.execute("PRAGMA journal_mode = WAL");
  await migrate(db, { migrationsFolder: "./drizzle" });
};
