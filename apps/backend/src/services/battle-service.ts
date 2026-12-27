import { randomUUID } from "node:crypto";
import {
  sourceParameters,
  type BattleResponse,
  type BattleSource,
} from "@songbattle/contracts";
import {
  createBattleSession,
  getRecentSessionSongs,
} from "../database/sessions.js";
import { selectBracket } from "../domain/bracket.js";
import type { SongLibrary } from "./song-library.js";

export type StartBattle = (
  source: BattleSource,
  requestedCount: number,
) => Promise<BattleResponse>;

/** With the new one, this many battles plus one share no songs. */
const battlesWithoutRepeats = 4;

/** Draws a bracket from the source and opens a session for it. */
export const createBattleStarter =
  (library: SongLibrary): StartBattle =>
  async (source, requestedCount) => {
    const bracket = selectBracket(
      await library(source),
      requestedCount,
      await getRecentSessionSongs(battlesWithoutRepeats),
    );
    const sessionId = randomUUID();
    await createBattleSession({
      id: sessionId,
      sourceType: source.type,
      sourceValue: Object.values(sourceParameters(source)).join(" "),
      requestedCount,
      effectiveCount: bracket.effectiveCount,
      songIds: bracket.songs.map((song) => song.id),
    });
    return { sessionId, requestedCount, ...bracket };
  };
