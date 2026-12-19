import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@libsql/client";
import { config } from "../config.js";

const backupPattern = /^songbattle-.*\.db$/;

const backupName = (date: Date): string =>
  `songbattle-${date.toISOString().replace(/[:.]/g, "-")}.db`;

const copyDatabase = async (url: string, target: string): Promise<void> => {
  const client = createClient({ url });
  try {
    await client.execute({ sql: "VACUUM INTO ?", args: [target] });
  } finally {
    client.close();
  }
};

const removeOldBackups = (directory: string, keep: number): void => {
  const backups = readdirSync(directory)
    .filter((name) => backupPattern.test(name))
    .sort();
  for (const name of backups.slice(0, Math.max(0, backups.length - keep))) {
    rmSync(join(directory, name));
  }
};

/** Writes a consistent copy of the live database and drops the oldest copies. */
export const backupDatabase = async (
  databaseUrl: string,
  directory: string,
  keep = 14,
): Promise<string> => {
  mkdirSync(directory, { recursive: true });
  const target = join(directory, backupName(new Date()));
  await copyDatabase(databaseUrl, target);
  removeOldBackups(directory, keep);
  return target;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { url, backupDirectory } = config.database;
  const directory =
    backupDirectory ?? join(dirname(url.replace(/^file:/, "")), "backups");
  console.log(`Backup written to ${await backupDatabase(url, directory)}.`);
}
