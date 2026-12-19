import type { LoginRequest } from "@songbattle/contracts";
import type { Request, Response } from "express";
import { secureEquals } from "./secure-equals.js";
import { createSessionCookie } from "./session-cookie.js";
import { createSessionTokens } from "./session-tokens.js";
import { readUsers } from "./users-file.js";

export interface AuthOptions {
  /** Login is off when this is unset. */
  usersFile: string | undefined;
  sessionSecret: string | undefined;
  secureCookie: boolean;
}

export const createAuthenticator = ({
  usersFile,
  sessionSecret,
  secureCookie,
}: AuthOptions) => {
  const tokens = createSessionTokens(sessionSecret);
  const cookie = createSessionCookie(secureCookie);
  const passwordOf = (name: string): string | undefined =>
    usersFile ? readUsers(usersFile).get(name) : undefined;

  return {
    required: Boolean(usersFile),

    userOf: (request: Request): string | null => {
      const token = cookie.read(request);
      return token ? tokens.verify(token, passwordOf) : null;
    },

    /** Starts a session if the credentials are right. */
    logIn: (
      response: Response,
      { username, password }: LoginRequest,
    ): boolean => {
      const expected = passwordOf(username);
      if (expected === undefined || !secureEquals(password, expected)) {
        return false;
      }
      cookie.write(response, tokens.issue(username, expected));
      return true;
    },

    logOut: (response: Response): void => cookie.clear(response),
  };
};

export type Authenticator = ReturnType<typeof createAuthenticator>;
