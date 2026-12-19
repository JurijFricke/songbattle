import { migrate } from "drizzle-orm/libsql/migrator";
import request from "supertest";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { db, initializeDatabase } from "./database/client.js";
import * as repository from "./database/repository.js";
import { createApp } from "./server.js";

beforeAll(async () => {
  await initializeDatabase();
  await migrate(db, { migrationsFolder: "./drizzle" });
});

const statsFrom = (app: ReturnType<typeof createApp>, ip: string) =>
  request(app).get("/api/stats").set("X-Forwarded-For", ip);

describe("rate limiting", () => {
  it("gives each visitor behind a proxy their own limit", async () => {
    const app = createApp({ trustProxyHops: 1, rateLimitMaxRequests: 1 });

    expect((await statsFrom(app, "203.0.113.1")).status).toBe(200);
    expect((await statsFrom(app, "203.0.113.2")).status).toBe(200);
    const repeat = await statsFrom(app, "203.0.113.1");
    expect(repeat.status).toBe(429);
    expect(repeat.body.error.message).toMatch(/too many requests/i);
  });

  it("ignores forwarded addresses when no proxy is trusted", async () => {
    const app = createApp({ trustProxyHops: 0, rateLimitMaxRequests: 1 });
    vi.spyOn(console, "error").mockImplementation(() => {});

    await statsFrom(app, "203.0.113.1");

    expect((await statsFrom(app, "203.0.113.2")).status).toBe(429);
  });

  it("never limits the health check", async () => {
    const app = createApp({ rateLimitMaxRequests: 1 });

    await request(app).get("/api/health");

    expect((await request(app).get("/api/health")).status).toBe(200);
  });

  it("limits starting battles more strictly than other calls", async () => {
    const app = createApp({ songRateLimitMaxRequests: 1 });
    const start = () => request(app).get("/api/songs?count=15");

    expect((await start()).status).toBe(400);
    expect((await start()).status).toBe(429);
    expect((await request(app).get("/api/stats")).status).toBe(200);
  });
});

describe("error responses", () => {
  it("hides internal error messages", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(repository, "getLeaderboard").mockRejectedValueOnce(
      new Error("SQLITE_ERROR: no such table: secret_table"),
    );

    const response = await request(createApp()).get("/api/stats");

    expect(response.status).toBe(500);
    expect(JSON.stringify(response.body)).not.toContain("secret_table");
  });

  it("answers malformed JSON with 400", async () => {
    const response = await request(createApp())
      .post("/api/votes")
      .set("Content-Type", "application/json")
      .send("{oops");

    expect(response.status).toBe(400);
  });

  it("rejects an unknown genre with 400", async () => {
    const response = await request(createApp()).get("/api/songs?genre=polka");

    expect(response.status).toBe(400);
  });
});
