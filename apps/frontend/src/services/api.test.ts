import { describe, expect, it, vi } from "vitest";
import { fetchSongsAPI, fetchSongStatsAPI } from "./api";

describe("frontend API client", () => {
  it("validates the typed battle response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            sessionId: "00000000-0000-4000-8000-000000000000",
            songs: [],
            requestedCount: 16,
            effectiveCount: 16,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    const result = await fetchSongsAPI(16, { type: "curated" });
    expect(result.sessionId).toBe("00000000-0000-4000-8000-000000000000");
    expect(result.effectiveCount).toBe(16);
  });
});

describe("frontend API errors", () => {
  const respond = (body: string, status: number) =>
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(body, { status })),
    );

  it("shows the server's message rather than raw JSON", async () => {
    respond(JSON.stringify({ error: { code: 422, message: "Too few." } }), 422);

    await expect(fetchSongsAPI(16, { type: "curated" })).rejects.toThrow(
      /^Too few\.$/,
    );
  });

  it("stays readable when a proxy answers with no JSON", async () => {
    respond("<html>Bad gateway</html>", 502);

    await expect(fetchSongsAPI(16, { type: "curated" })).rejects.toThrow(
      "The server is not responding",
    );
  });

  it("explains a network failure", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("x")));

    await expect(fetchSongsAPI(16, { type: "curated" })).rejects.toThrow(
      "Could not reach the server",
    );
  });

  it("treats missing song statistics as none", async () => {
    respond(JSON.stringify({ error: { code: 404, message: "None." } }), 404);

    await expect(fetchSongStatsAPI("4uLU6hMCjMI75M1A2tKUQC")).resolves.toBe(
      null,
    );
  });
});
