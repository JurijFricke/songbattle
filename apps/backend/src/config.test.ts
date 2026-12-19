import { afterEach, describe, expect, it, vi } from "vitest";

const load = async () => {
  vi.resetModules();
  return (await import("./config.js")).config;
};

afterEach(() => vi.unstubAllEnvs());

describe("config", () => {
  it("splits the allowed origins", async () => {
    vi.stubEnv("CORS_ORIGIN", "https://a.example, https://b.example");

    expect((await load()).corsOrigins).toEqual([
      "https://a.example",
      "https://b.example",
    ]);
  });

  it.each(["abc", "0"])("refuses PORT=%s", async (port) => {
    vi.stubEnv("PORT", port);

    await expect(load()).rejects.toThrow(/PORT must be an integer/);
  });
});
