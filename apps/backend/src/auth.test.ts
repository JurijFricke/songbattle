import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { migrate } from "drizzle-orm/libsql/migrator";
import request from "supertest";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { db, initializeDatabase } from "./database/client.js";
import { createApp } from "./server.js";

const directory = mkdtempSync(join(tmpdir(), "songbattle-auth-"));
const usersFile = join(directory, "users.txt");
const writeUsers = (content: string) => writeFileSync(usersFile, content);

beforeAll(async () => {
  await initializeDatabase();
  await migrate(db, { migrationsFolder: "./drizzle" });
});
beforeEach(() =>
  writeUsers("# comment\r\nalice:correct horse:battery\r\nbob:\r\n"),
);
afterAll(() => rmSync(directory, { recursive: true, force: true }));

const password = "correct horse:battery";
const login = (
  app: ReturnType<typeof createApp>,
  body: object = { username: "alice", password },
) => request(app).post("/api/auth/login").send(body);

const cookieFrom = (response: request.Response): string => {
  const cookie = response.headers["set-cookie"]?.[0];
  if (!cookie) throw new Error("No cookie was set.");
  return cookie.split(";")[0] ?? "";
};

describe("login", () => {
  it("blocks the API until logged in but leaves health open", async () => {
    const app = createApp({ usersFile });

    for (const path of ["/api/stats", "/api/songs?count=16"]) {
      expect((await request(app).get(path)).status).toBe(401);
    }
    expect((await request(app).post("/api/votes").send({})).status).toBe(401);
    expect((await request(app).get("/api/health")).status).toBe(200);
    expect((await request(app).get("/api/auth/session")).body).toEqual({
      authRequired: true,
      username: null,
    });
  });

  it("accepts the right password and keeps the session", async () => {
    const app = createApp({ usersFile });
    const response = await login(app);

    expect(response.status).toBe(200);
    expect(response.headers["set-cookie"]?.[0]).toMatch(
      /HttpOnly.*SameSite=Strict/,
    );
    const cookie = cookieFrom(response);
    expect(
      (await request(app).get("/api/stats").set("Cookie", cookie)).status,
    ).toBe(200);
    expect(
      (await request(app).get("/api/auth/session").set("Cookie", cookie)).body,
    ).toEqual({ authRequired: true, username: "alice" });
  });

  it.each([
    { username: "alice", password: "wrong" },
    { username: "mallory", password },
    { username: "bob", password: "x" },
    { username: "# comment", password: "x" },
    {},
  ])("rejects %j", async (body) => {
    const response = await login(createApp({ usersFile }), body);

    expect(response.status).toBe(401);
    expect(response.headers["set-cookie"]).toBeUndefined();
  });

  it("rejects a tampered cookie", async () => {
    const app = createApp({ usersFile });
    const [name, expires, signature] = cookieFrom(await login(app)).split(".");
    const forged = `${name}.${Number(expires) + 1}.${signature}`;

    expect(
      (await request(app).get("/api/stats").set("Cookie", forged)).status,
    ).toBe(401);
  });

  it("ends sessions when the password changes or the user is removed", async () => {
    const app = createApp({ usersFile });
    const cookie = cookieFrom(await login(app));
    const stats = () => request(app).get("/api/stats").set("Cookie", cookie);

    writeUsers("alice:new password\n");
    expect((await stats()).status).toBe(401);

    writeUsers("");
    expect((await stats()).status).toBe(401);
  });

  it("lets nobody in when the file is missing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const app = createApp({ usersFile: join(directory, "absent.txt") });

    expect((await login(app)).status).toBe(401);
    expect((await request(app).get("/api/stats")).status).toBe(401);
  });

  it("slows down password guessing without punishing good logins", async () => {
    const app = createApp({ usersFile, maxFailedLoginsPerMinute: 2 });
    const guess = () => login(app, { username: "alice", password: "no" });

    for (let index = 0; index < 4; index += 1) {
      expect((await login(app)).status).toBe(200);
    }
    await guess();
    await guess();
    expect((await guess()).status).toBe(429);
  });

  it("clears the cookie on logout", async () => {
    const response = await request(createApp({ usersFile })).post(
      "/api/auth/logout",
    );

    expect(response.status).toBe(204);
    expect(response.headers["set-cookie"]?.[0]).toMatch(/Expires=Thu, 01 Jan/);
  });
});
