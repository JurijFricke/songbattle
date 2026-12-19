import type { CookieOptions, Request, Response } from "express";
import { sessionLifetimeMs } from "./session-tokens.js";

const cookieName = "songbattle_session";

export const createSessionCookie = (secure: boolean) => {
  const options: CookieOptions = {
    httpOnly: true,
    sameSite: "strict",
    secure,
    path: "/api",
  };
  return {
    read: (request: Request): string | undefined =>
      request.headers.cookie
        ?.split(";")
        .map((part) => part.trim())
        .find((part) => part.startsWith(`${cookieName}=`))
        ?.slice(cookieName.length + 1),
    write: (response: Response, token: string): void => {
      response.cookie(cookieName, token, {
        ...options,
        maxAge: sessionLifetimeMs,
      });
    },
    clear: (response: Response): void => {
      response.clearCookie(cookieName, options);
    },
  };
};
