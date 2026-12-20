import type { VoteRequest } from "@songbattle/contracts";
import { and, eq } from "drizzle-orm";
import { AppError } from "../errors.js";
import { db } from "./client.js";
import { battleVotes } from "./schema.js";
import { getSessionSongIds, requireSessionRow } from "./sessions.js";
import { addStats } from "./stats.js";

export type VoteOutcome = "recorded" | "duplicate";

const assertVotable = async ({
  sessionId,
  winnerSongId,
  loserSongId,
}: VoteRequest): Promise<void> => {
  if (winnerSongId === loserSongId) {
    throw new AppError(400, "Winner and loser must be different songs.");
  }
  const session = await requireSessionRow(db, sessionId);
  if (session.completedAt !== null) {
    throw new AppError(409, "This battle session is already complete.");
  }
  const songIds = await getSessionSongIds(db, sessionId);
  if (!songIds.includes(winnerSongId) || !songIds.includes(loserSongId)) {
    throw new AppError(
      409,
      "Both voted songs must belong to this battle session.",
    );
  }
};

const findVote = async ({ sessionId, matchupNumber }: VoteRequest) => {
  const rows = await db
    .select()
    .from(battleVotes)
    .where(
      and(
        eq(battleVotes.sessionId, sessionId),
        eq(battleVotes.matchupNumber, matchupNumber),
      ),
    )
    .limit(1);
  return rows[0];
};

const insertVote = async (vote: VoteRequest): Promise<void> => {
  const timestamp = Date.now();
  await db.transaction(async (transaction) => {
    await transaction
      .insert(battleVotes)
      .values({ ...vote, createdAt: timestamp });
    await addStats(
      transaction,
      [
        { songId: vote.winnerSongId, wins: 1, appearances: 1 },
        { songId: vote.loserSongId, losses: 1, appearances: 1 },
      ],
      timestamp,
    );
  });
};

/** A matchup counts once: repeating it is harmless, changing it is refused. */
export const recordBattleVote = async (
  vote: VoteRequest,
): Promise<VoteOutcome> => {
  const existing = await findVote(vote);
  // Checked first: a reload can resend the last vote of a completed bracket.
  if (
    existing?.winnerSongId === vote.winnerSongId &&
    existing.loserSongId === vote.loserSongId
  ) {
    return "duplicate";
  }
  await assertVotable(vote);
  if (!existing) {
    await insertVote(vote);
    return "recorded";
  }
  throw new AppError(
    409,
    "This matchup has already been recorded with a different result.",
  );
};
