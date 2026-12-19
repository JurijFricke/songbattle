import type { HealthResponse } from "@songbattle/contracts";
import { Router } from "express";
import { getSongCount } from "../../database/songs.js";
import type { SpotifyGateway } from "../../spotify/client.js";

export const healthRouter = (spotify: SpotifyGateway): Router =>
  Router().get("/", async (_request, response) => {
    const health: HealthResponse = {
      status: spotify.isConfigured ? "ok" : "degraded",
      uptimeSeconds: process.uptime(),
      database: { connected: true, songCount: await getSongCount() },
      spotify: {
        configured: spotify.isConfigured,
        authenticated: spotify.isAuthenticated,
      },
    };
    response.json(health);
  });
