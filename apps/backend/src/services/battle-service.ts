import { randomUUID } from "node:crypto";
import {
  sourceParameters,
  type BattleResponse,
  type BattleSource,
} from "@songbattle/contracts";
import { createBattleSession } from "../database/sessions.js";
import { selectBracket } from "../domain/bracket.js";
import type { SongLibrary } from "./song-library.js";

export type StartBattle = (
  source: BattleSource,
  requestedCount: number,
) => Promise<BattleResponse>;

/** Draws a bracket from the source and opens a session for it. */
export const createBattleStarter =
  (library: SongLibrary): StartBattle =>
  async (source, requestedCount) => {
    const bracket = selectBracket(await library(source), requestedCount);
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
