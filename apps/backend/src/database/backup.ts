import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@libsql/client";
import "dotenv/config";

const backupPattern = /^songbattle-.*\.db$/;

/** Writes a consistent copy of the live database and drops the oldest copies. */
export const backupDatabase = async (
  databaseUrl: string,
  directory: string,
  keep = 14,
): Promise<string> => {
  mkdirSync(directory, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const target = join(directory, `songbattle-${stamp}.db`);
  const client = createClient({ url: databaseUrl });
  try {
    await client.execute({ sql: "VACUUM INTO ?", args: [target] });
  } finally {
    client.close();
  }
  const backups = readdirSync(directory)
    .filter((name) => backupPattern.test(name))
    .sort();
  for (const name of backups.slice(0, Math.max(0, backups.length - keep))) {
    rmSync(join(directory, name));
  }
  return target;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const url = process.env.DATABASE_URL ?? "file:./data/songbattle.db";
  const directory =
    process.env.BACKUP_DIRECTORY ??
    join(dirname(url.replace(/^file:/, "")), "backups");
  console.log(`Backup written to ${await backupDatabase(url, directory)}.`);
}
