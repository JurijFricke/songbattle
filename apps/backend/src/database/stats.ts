import type { SongStats } from "@songbattle/contracts";
import { asc, desc, eq, sql } from "drizzle-orm";
import { db, type Executor, type Transaction } from "./client.js";
import { songs, songStats, type SongRow, type SongStatsRow } from "./schema.js";
import { parseStringList } from "./song-mapper.js";

export interface StatsIncrement {
  songId: string;
  wins?: number;
  losses?: number;
  appearances?: number;
  bracketWins?: number;
  bracketAppearances?: number;
}

/** Adds the given amounts to each song's running totals. */
export const addStats = async (
  transaction: Transaction,
  increments: readonly StatsIncrement[],
  timestamp: number,
): Promise<void> => {
  await transaction
    .insert(songStats)
    .values(
      increments.map((increment) => ({ ...increment, updatedAt: timestamp })),
    )
    .onConflictDoUpdate({
      target: songStats.songId,
      set: {
        wins: sql`${songStats.wins} + excluded.wins`,
        losses: sql`${songStats.losses} + excluded.losses`,
        appearances: sql`${songStats.appearances} + excluded.appearances`,
        bracketWins: sql`${songStats.bracketWins} + excluded.bracket_wins`,
        bracketAppearances: sql`${songStats.bracketAppearances} + excluded.bracket_appearances`,
        updatedAt: timestamp,
      },
    });
};

const toSongStats = ({
  song,
  stats,
}: {
  song: SongRow;
  stats: SongStatsRow;
}): SongStats => ({
  songId: song.id,
  title: song.title,
  artists: parseStringList(song.artistsJson) ?? [],
  wins: stats.wins,
  losses: stats.losses,
  appearances: stats.appearances,
  bracketWins: stats.bracketWins,
  bracketAppearances: stats.bracketAppearances,
  winRate: stats.appearances > 0 ? stats.wins / stats.appearances : 0,
});

const statsWithSongs = (executor: Executor) =>
  executor
    .select({ song: songs, stats: songStats })
    .from(songStats)
    .innerJoin(songs, eq(songStats.songId, songs.id));

export const getLeaderboard = async (limit = 10): Promise<SongStats[]> => {
  const rows = await statsWithSongs(db)
    .orderBy(
      desc(songStats.bracketWins),
      desc(songStats.wins),
      asc(songStats.losses),
    )
    .limit(limit);
  return rows.map(toSongStats);
};

export const getSongStats = async (
  songId: string,
): Promise<SongStats | null> => {
  const rows = await statsWithSongs(db)
    .where(eq(songStats.songId, songId))
    .limit(1);
  return rows[0] ? toSongStats(rows[0]) : null;
};
