import { spotifyIdSchema } from "@songbattle/contracts";
import { Router } from "express";
import { getLeaderboard, getSongStats } from "../../database/stats.js";
import { AppError } from "../../errors.js";
import { parseRequest } from "../validate.js";

export const statsRouter = (): Router =>
  Router()
    .get("/", async (_request, response) => {
      response.json(await getLeaderboard());
    })
    .get("/:songId", async (request, response) => {
      const songId = parseRequest(spotifyIdSchema, request.params.songId);
      const stats = await getSongStats(songId);
      if (!stats) {
        throw new AppError(404, "No statistics exist for this song yet.");
      }
      response.json(stats);
    });
