import { copyFileSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient } from "@libsql/client";
import type { Song } from "@songbattle/contracts";
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/libsql/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { backupDatabase } from "./backup.js";
import { db, initializeDatabase } from "./client.js";
import {
  createBattleSession,
  getSongStats,
  pruneBattleSessions,
  recordBattleVote,
  saveSongs,
} from "./repository.js";
import { battleSessions, battleVotes } from "./schema.js";

const directory = mkdtempSync(join(tmpdir(), "songbattle-backup-"));
afterAll(() => rmSync(directory, { recursive: true, force: true }));

beforeAll(async () => {
  await initializeDatabase();
  await migrate(db, { migrationsFolder: "./drizzle" });
});

const songId = (number: number): string =>
  `maint${String(number).padStart(17, "0")}`;

const makeSong = (number: number): Song => ({
  id: songId(number),
  title: `Maintenance Song ${number}`,
  artists: ["Artist"],
  album: { name: "Album" },
  durationMs: 1000,
  popularity: 10,
  spotify: {
    provider: "spotify",
    contentType: "track",
    spotifyId: songId(number),
    spotifyUri: `spotify:track:${songId(number)}`,
    embedUrl: `https://open.spotify.com/embed/track/${songId(number)}`,
  },
});

const startSession = async (id: string) => {
  await saveSongs([makeSong(1), makeSong(2)]);
  await createBattleSession({
    id,
    sourceType: "random",
    requestedCount: 2,
    effectiveCount: 2,
    songIds: [songId(1), songId(2)],
  });
  await recordBattleVote({
    sessionId: id,
    matchupNumber: 1,
    winnerSongId: songId(1),
    loserSongId: songId(2),
  });
};

const countRows = async (sessionId: string) => ({
  sessions: (
    await db
      .select()
      .from(battleSessions)
      .where(eq(battleSessions.id, sessionId))
  ).length,
  votes: (
    await db
      .select()
      .from(battleVotes)
      .where(eq(battleVotes.sessionId, sessionId))
  ).length,
});

describe("session retention", () => {
  it("removes old sessions and votes but keeps statistics", async () => {
    await startSession("old-session");
    await db
      .update(battleSessions)
      .set({ startedAt: 1000 })
      .where(eq(battleSessions.id, "old-session"));
    await startSession("new-session");
    const before = await getSongStats(songId(1));

    expect(await pruneBattleSessions(2000)).toBe(1);

    expect(await countRows("old-session")).toEqual({ sessions: 0, votes: 0 });
    expect(await countRows("new-session")).toEqual({ sessions: 1, votes: 1 });
    expect(await getSongStats(songId(1))).toEqual(before);
  });
});

describe("backups", () => {
  const url = process.env.DATABASE_URL ?? "";

  it("restores into a readable database with the same data", async () => {
    await startSession("backup-session");
    const backups = join(directory, "restore");
    const file = await backupDatabase(url, backups);

    const restored = join(directory, "restored.db");
    copyFileSync(file, restored);
    const client = createClient({ url: `file:${restored}` });
    const check = await client.execute("PRAGMA integrity_check");
    const sessions = await client.execute(
      "SELECT id FROM battle_sessions WHERE id = 'backup-session'",
    );
    client.close();

    expect(check.rows[0]?.[0]).toBe("ok");
    expect(sessions.rows).toHaveLength(1);
  });

  it("keeps only the newest copies", async () => {
    const backups = join(directory, "rotate");
    const written: string[] = [];
    for (let index = 0; index < 4; index += 1) {
      written.push(await backupDatabase(url, backups, 2));
      await new Promise((resolve) => setTimeout(resolve, 5));
    }

    expect(readdirSync(backups).sort()).toEqual(
      written.slice(-2).map((path) => path.slice(backups.length + 1)),
    );
  });
});
