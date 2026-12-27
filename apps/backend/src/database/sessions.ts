import type { Song } from "@songbattle/contracts";
import { desc, eq, inArray, lt, sql } from "drizzle-orm";
import { AppError } from "../errors.js";
import { db, type Executor, type Transaction } from "./client.js";
import {
  battleSessions,
  battleSessionSongs,
  battleVotes,
  songs,
} from "./schema.js";
import { toSong } from "./song-mapper.js";
import { addStats } from "./stats.js";

export interface NewBattleSession {
  id: string;
  sourceType: string;
  sourceValue?: string | undefined;
  requestedCount: number;
  effectiveCount: number;
  songIds: readonly string[];
}

export const createBattleSession = async ({
  songIds,
  sourceValue,
  ...session
}: NewBattleSession): Promise<void> => {
  await db.transaction(async (transaction) => {
    await transaction.insert(battleSessions).values({
      ...session,
      ...(sourceValue ? { sourceValue } : {}),
      startedAt: Date.now(),
    });
    await transaction.insert(battleSessionSongs).values(
      songIds.map((songId, position) => ({
        sessionId: session.id,
        songId,
        position,
      })),
    );
  });
};

/** Songs of the latest sessions, finished or not; the newest session first. */
export const getRecentSessionSongs = async (
  sessionCount: number,
): Promise<Song[]> => {
  // The row id settles sessions started within the same millisecond.
  const newestFirst = [desc(battleSessions.startedAt), desc(sql`rowid`)];
  const recent = await db
    .select({ id: battleSessions.id })
    .from(battleSessions)
    .orderBy(...newestFirst)
    .limit(sessionCount);
  const ids = recent.map(({ id }) => id);
  if (ids.length === 0) return [];
  const rows = await db
    .select({ sessionId: battleSessionSongs.sessionId, song: songs })
    .from(battleSessionSongs)
    .innerJoin(songs, eq(songs.id, battleSessionSongs.songId))
    .where(inArray(battleSessionSongs.sessionId, ids));
  return rows
    .sort((a, b) => ids.indexOf(a.sessionId) - ids.indexOf(b.sessionId))
    .map(({ song }) => toSong(song));
};

export const requireSessionRow = async (
  executor: Executor,
  sessionId: string,
) => {
  const rows = await executor
    .select()
    .from(battleSessions)
    .where(eq(battleSessions.id, sessionId))
    .limit(1);
  const session = rows[0];
  if (!session) throw new AppError(404, "Battle session was not found.");
  return session;
};

export const getSessionSongIds = async (
  executor: Executor,
  sessionId: string,
): Promise<string[]> => {
  const rows = await executor
    .select({ songId: battleSessionSongs.songId })
    .from(battleSessionSongs)
    .where(eq(battleSessionSongs.sessionId, sessionId));
  return rows.map(({ songId }) => songId);
};

const markCompleted = async (
  transaction: Transaction,
  sessionId: string,
  winnerSongId: string,
): Promise<void> => {
  const songIds = await getSessionSongIds(transaction, sessionId);
  if (!songIds.includes(winnerSongId)) {
    throw new AppError(
      409,
      "The winning song must belong to this battle session.",
    );
  }

  const timestamp = Date.now();
  await transaction
    .update(battleSessions)
    .set({ completedAt: timestamp, winnerSongId })
    .where(eq(battleSessions.id, sessionId));
  await addStats(
    transaction,
    songIds.map((songId) => ({
      songId,
      bracketWins: songId === winnerSongId ? 1 : 0,
      bracketAppearances: 1,
    })),
    timestamp,
  );
};

/** Completing again with the same winner is accepted and changes nothing. */
export const completeBattleSession = async (
  sessionId: string,
  winnerSongId: string,
): Promise<void> => {
  await db.transaction(async (transaction) => {
    const session = await requireSessionRow(transaction, sessionId);
    if (session.completedAt === null) {
      await markCompleted(transaction, sessionId, winnerSongId);
    } else if (session.winnerSongId !== winnerSongId) {
      throw new AppError(
        409,
        "This battle session is already complete with a different winner.",
      );
    }
  });
};

/**
 * Deletes old sessions with their songs and votes. Aggregated statistics live in
 * song_stats and are not affected.
 */
export const pruneBattleSessions = async (cutoff: number): Promise<number> => {
  const isExpired = lt(battleSessions.startedAt, cutoff);
  const expiredIds = db
    .select({ id: battleSessions.id })
    .from(battleSessions)
    .where(isExpired);
  return db.transaction(async (transaction) => {
    await transaction
      .delete(battleVotes)
      .where(inArray(battleVotes.sessionId, expiredIds));
    await transaction
      .delete(battleSessionSongs)
      .where(inArray(battleSessionSongs.sessionId, expiredIds));
    const deleted = await transaction
      .delete(battleSessions)
      .where(isExpired)
      .returning({ id: battleSessions.id });
    return deleted.length;
  });
};
