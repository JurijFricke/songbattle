import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";
import { Router } from "express";
import { z } from "zod";
import {
  bracketSizes,
  decadeSchema,
  genreSchema,
  sourceSchema,
  voteRequestSchema,
} from "@songbattle/contracts";
import {
  completeBattleSession,
  createBattleSession,
  getLeaderboard,
  getSongCount,
  getSongStats,
  BattleVoteError,
  recordBattleVote,
} from "./database/repository.js";
import { AppError } from "./errors.js";
import { SpotifyApiError } from "./spotify/client.js";
import { resolveBattleSongs, spotifyClient } from "./services/song-service.js";

const battleQuerySchema = z
  .object({
    count: z.coerce
      .number()
      .int()
      .refine(
        (value) => (bracketSizes as readonly number[]).includes(value),
        "Invalid bracket size.",
      ),
    playlistUrl: z.url().optional(),
    decade: decadeSchema.optional(),
    genre: genreSchema.optional(),
  })
  .superRefine((query, context) => {
    const selectedSources = [
      query.playlistUrl,
      query.decade,
      query.genre,
    ].filter(Boolean);
    if (selectedSources.length > 1) {
      context.addIssue({
        code: "custom",
        message: "Choose only one of playlistUrl, decade, or genre.",
      });
    }
  });

const sourceFromQuery = (query: z.infer<typeof battleQuerySchema>) => {
  if (query.playlistUrl)
    return sourceSchema.parse({
      type: "playlist",
      playlistUrl: query.playlistUrl,
    });
  if (query.decade)
    return sourceSchema.parse({ type: "decade", decade: query.decade });
  if (query.genre)
    return sourceSchema.parse({ type: "genre", genre: query.genre });
  return sourceSchema.parse({ type: "random" });
};

const asyncHandler =
  (handler: RequestHandler): RequestHandler =>
  (request, response, next) => {
    Promise.resolve(handler(request, response, next)).catch(next);
  };

export const apiRouter = Router();

apiRouter.get(
  "/health",
  asyncHandler(async (_request, response) => {
    const songCount = await getSongCount();
    response.json({
      status: spotifyClient.isConfigured ? "ok" : "degraded",
      uptimeSeconds: process.uptime(),
      database: { connected: true, songCount },
      spotify: {
        configured: spotifyClient.isConfigured,
        authenticated: spotifyClient.isAuthenticated,
      },
    });
  }),
);

apiRouter.get(
  "/songs",
  asyncHandler(async (request, response) => {
    const parsedQuery = battleQuerySchema.safeParse({
      count: request.query.count ?? 16,
      playlistUrl: request.query.playlistUrl,
      decade: request.query.decade,
      genre: request.query.genre,
    });
    if (!parsedQuery.success) {
      response.status(400).json({
        error: {
          code: 400,
          message: "Invalid song request.",
          details: parsedQuery.error.flatten(),
        },
      });
      return;
    }

    const source = sourceFromQuery(parsedQuery.data);
    const result = await resolveBattleSongs(source, parsedQuery.data.count);
    const sessionId = randomUUID();
    const sourceValue =
      source.type === "playlist"
        ? source.playlistUrl
        : source.type === "decade"
          ? source.decade
          : source.type === "genre"
            ? source.genre
            : undefined;
    await createBattleSession({
      id: sessionId,
      sourceType: source.type,
      requestedCount: parsedQuery.data.count,
      effectiveCount: result.effectiveCount,
      songIds: result.songs.map((song) => song.id),
      ...(sourceValue ? { sourceValue } : {}),
    });

    response.json({
      sessionId,
      songs: result.songs,
      requestedCount: parsedQuery.data.count,
      effectiveCount: result.effectiveCount,
      ...(result.warning ? { warning: result.warning } : {}),
    });
  }),
);

apiRouter.post(
  "/votes",
  asyncHandler(async (request, response) => {
    const parsedBody = voteRequestSchema.safeParse(request.body);
    if (!parsedBody.success) {
      response.status(400).json({
        error: {
          code: 400,
          message: "Invalid vote request.",
          details: parsedBody.error.flatten(),
        },
      });
      return;
    }

    const result = await recordBattleVote(parsedBody.data);
    response.status(result === "recorded" ? 201 : 200).json({
      recorded: result === "recorded",
      duplicate: result === "duplicate",
    });
  }),
);

apiRouter.post(
  "/sessions/:sessionId/complete",
  asyncHandler(async (request, response) => {
    const sessionId = z.string().uuid().parse(request.params.sessionId);
    const winnerSongId = z
      .string()
      .regex(/^[A-Za-z0-9]{22}$/)
      .parse(request.body?.winnerSongId);
    await completeBattleSession(sessionId, winnerSongId);
    response.status(204).send();
  }),
);

apiRouter.get(
  "/stats",
  asyncHandler(async (_request, response) => {
    response.json(await getLeaderboard());
  }),
);

apiRouter.get(
  "/stats/:songId",
  asyncHandler(async (request, response) => {
    const songId = z
      .string()
      .regex(/^[A-Za-z0-9]{22}$/)
      .parse(request.params.songId);
    const stats = await getSongStats(songId);
    if (!stats) {
      response.status(404).json({
        error: {
          code: 404,
          message: "No statistics exist for this song yet.",
        },
      });
      return;
    }
    response.json(stats);
  }),
);

const failure = (
  status: number,
  message: string,
  details?: unknown,
): { status: number; body: unknown } => ({
  status,
  body: {
    error: {
      code: status,
      message,
      ...(details === undefined ? {} : { details }),
    },
  },
});

export const formatError = (
  error: unknown,
): { status: number; body: unknown } => {
  if (error instanceof BattleVoteError || error instanceof AppError) {
    return failure(error.status, error.message);
  }
  if (error instanceof SpotifyApiError) {
    if (error.status === 404) {
      return failure(
        404,
        "Spotify could not find that playlist. It may be private, or one of Spotify's own editorial playlists, which other apps cannot read.",
      );
    }
    if (error.status === 429) {
      return failure(503, "Spotify is busy right now. Try again shortly.", {
        retryAfterSeconds: error.retryAfterSeconds,
      });
    }
    return failure(
      502,
      "Spotify did not allow this request. Try another source.",
    );
  }
  if (error instanceof z.ZodError) {
    return failure(400, "Invalid request.", error.flatten());
  }
  // Body parser errors carry a 4xx status.
  if (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    typeof error.status === "number" &&
    error.status >= 400 &&
    error.status < 500
  ) {
    return failure(error.status, "Invalid request.");
  }
  return failure(500, "Something went wrong. Please try again.");
};
