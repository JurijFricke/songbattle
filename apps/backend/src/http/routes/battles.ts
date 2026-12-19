import {
  completionRequestSchema,
  voteRequestSchema,
} from "@songbattle/contracts";
import { Router } from "express";
import { z } from "zod";
import { completeBattleSession } from "../../database/sessions.js";
import { recordBattleVote } from "../../database/votes.js";
import type { StartBattle } from "../../services/battle-service.js";
import { parseRequest } from "../validate.js";
import { battleQuerySchema } from "./battle-query.js";

const sessionIdSchema = z.string().uuid();

export const battleRouter = (startBattle: StartBattle): Router =>
  Router()
    .get("/songs", async (request, response) => {
      const { source, count } = parseRequest(
        battleQuerySchema,
        request.query,
        "Invalid song request.",
      );
      response.json(await startBattle(source, count));
    })
    .post("/votes", async (request, response) => {
      const vote = parseRequest(
        voteRequestSchema,
        request.body,
        "Invalid vote request.",
      );
      const outcome = await recordBattleVote(vote);
      response.status(outcome === "recorded" ? 201 : 200).json({
        recorded: outcome === "recorded",
        duplicate: outcome === "duplicate",
      });
    })
    .post("/sessions/:sessionId/complete", async (request, response) => {
      const sessionId = parseRequest(sessionIdSchema, request.params.sessionId);
      const { winnerSongId } = parseRequest(
        completionRequestSchema,
        request.body,
      );
      await completeBattleSession(sessionId, winnerSongId);
      response.status(204).send();
    });
