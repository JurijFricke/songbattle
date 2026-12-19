import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer, type AddressInfo } from "node:net";
import { describe, expect, it, vi } from "vitest";

const freePort = async (): Promise<number> => {
  const probe = createServer().listen(0);
  await once(probe, "listening");
  const { port } = probe.address() as AddressInfo;
  probe.close();
  return port;
};

/** Runs the real entry point as its own process. */
const startProcess = (environment: Record<string, string>) => {
  const child = spawn(process.execPath, ["--import", "tsx", "src/server.ts"], {
    env: { ...process.env, ...environment },
  });
  let output = "";
  child.stdout.on("data", (chunk) => (output += String(chunk)));
  child.stderr.on("data", (chunk) => (output += String(chunk)));
  return { child, output: () => output, exit: once(child, "exit") };
};

describe("server process", () => {
  it("starts, answers and stops cleanly on SIGTERM", async () => {
    const port = await freePort();
    const server = startProcess({ PORT: String(port), USERS_FILE: "" });

    await vi.waitFor(() => expect(server.output()).toContain("listening"), {
      timeout: 15_000,
      interval: 50,
    });
    const health = await fetch(`http://127.0.0.1:${port}/api/health`);
    server.child.kill("SIGTERM");

    expect(health.status).toBe(200);
    expect((await server.exit)[0]).toBe(0);
  }, 20_000);

  it("refuses to run in production without a login", async () => {
    const server = startProcess({ NODE_ENV: "production", USERS_FILE: "" });

    expect((await server.exit)[0]).not.toBe(0);
    expect(server.output()).toContain("USERS_FILE must be set");
  }, 20_000);
});
