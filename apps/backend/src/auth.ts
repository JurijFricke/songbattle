import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { readFileSync } from "node:fs";
import { loginRequestSchema } from "@songbattle/contracts";
import { Router, type Request, type RequestHandler } from "express";
import rateLimit from "express-rate-limit";

const cookieName = "songbattle_session";
const sessionLifetimeMs = 30 * 86_400_000;

export interface AuthOptions {
  /** Lines of "username:password"; login is off when this is unset. */
  usersFile: string | undefined;
  sessionSecret: string | undefined;
  secureCookie: boolean;
  maxFailedLoginsPerMinute?: number;
}

/**
 * Read on every use, so edits apply without a restart. A missing file means
 * nobody can log in.
 */
export const readUsers = (path: string): Map<string, string> => {
  let content: string;
  try {
    content = readFileSync(path, "utf8");
  } catch (error) {
    console.error(`Cannot read the users file ${path}.`, error);
    return new Map();
  }
  const users = new Map<string, string>();
  for (const line of content.split(/\r?\n/)) {
    const separator = line.indexOf(":");
    if (line.startsWith("#") || separator < 1) continue;
    const password = line.slice(separator + 1);
    if (password) users.set(line.slice(0, separator).trim(), password);
  }
  return users;
};

const equals = (left: string, right: string): boolean =>
  timingSafeEqual(
    createHash("sha256").update(left).digest(),
    createHash("sha256").update(right).digest(),
  );

const readCookie = (request: Request): string | undefined =>
  request.headers.cookie
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`))
    ?.slice(cookieName.length + 1);

export const createAuth = ({
  usersFile,
  sessionSecret,
  secureCookie,
  maxFailedLoginsPerMinute = 10,
}: AuthOptions) => {
  // Without a configured secret, sessions end when the server restarts.
  const secret = sessionSecret || randomBytes(32).toString("hex");

  // The password is signed too, so changing or removing it ends the session.
  const sign = (name: string, expires: string, password: string): string =>
    createHmac("sha256", secret)
      .update(JSON.stringify([name, expires, password]))
      .digest("base64url");

  const createToken = (name: string, password: string): string => {
    const expires = String(Date.now() + sessionLifetimeMs);
    const encodedName = Buffer.from(name).toString("base64url");
    return `${encodedName}.${expires}.${sign(name, expires, password)}`;
  };

  const userFrom = (request: Request): string | null => {
    if (!usersFile) return null;
    const [encodedName, expires, signature] =
      readCookie(request)?.split(".") ?? [];
    if (!encodedName || !expires || !signature) return null;
    if (!(Number(expires) > Date.now())) return null;
    const name = Buffer.from(encodedName, "base64url").toString();
    const password = readUsers(usersFile).get(name);
    if (password === undefined) return null;
    return equals(signature, sign(name, expires, password)) ? name : null;
  };

  const cookieOptions = {
    httpOnly: true,
    sameSite: "strict",
    secure: secureCookie,
    path: "/api",
  } as const;

  const router = Router();

  router.get("/session", (request, response) => {
    response.json({
      authRequired: Boolean(usersFile),
      username: userFrom(request),
    });
  });

  router.post(
    "/login",
    rateLimit({
      windowMs: 60_000,
      limit: maxFailedLoginsPerMinute,
      skipSuccessfulRequests: true,
      standardHeaders: false,
      legacyHeaders: false,
      message: {
        error: {
          code: 429,
          message: "Too many attempts. Wait a minute and try again.",
        },
      },
    }),
    (request, response) => {
      const body = loginRequestSchema.safeParse(request.body);
      const password =
        body.success && usersFile
          ? readUsers(usersFile).get(body.data.username)
          : undefined;
      if (
        !body.success ||
        password === undefined ||
        !equals(body.data.password, password)
      ) {
        response.status(401).json({
          error: { code: 401, message: "Wrong username or password." },
        });
        return;
      }
      response.cookie(cookieName, createToken(body.data.username, password), {
        ...cookieOptions,
        maxAge: sessionLifetimeMs,
      });
      response.json({ authRequired: true, username: body.data.username });
    },
  );

  router.post("/logout", (_request, response) => {
    response.clearCookie(cookieName, cookieOptions);
    response.status(204).send();
  });

  const requireSession: RequestHandler = (request, response, next) => {
    // The health check stays open for the container's own probe.
    if (!usersFile || request.path === "/health" || userFrom(request)) {
      next();
      return;
    }
    response
      .status(401)
      .json({ error: { code: 401, message: "Please log in." } });
  };

  return { router, requireSession };
};
