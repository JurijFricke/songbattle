import { loginRequestSchema, type AuthSession } from "@songbattle/contracts";
import { Router } from "express";
import type { Authenticator } from "../../auth/authenticator.js";
import { AppError } from "../../errors.js";
import { createRateLimiter } from "../rate-limit.js";

export const authRouter = (
  authenticator: Authenticator,
  maxFailedLoginsPerMinute: number,
): Router => {
  const failedLoginLimiter = createRateLimiter(
    "Too many attempts. Wait a minute and try again.",
    {
      windowMs: 60_000,
      limit: maxFailedLoginsPerMinute,
      skipSuccessfulRequests: true,
      standardHeaders: false,
    },
  );

  return Router()
    .get("/session", (request, response) => {
      const session: AuthSession = {
        authRequired: authenticator.required,
        username: authenticator.userOf(request),
      };
      response.json(session);
    })
    .post("/login", failedLoginLimiter, (request, response) => {
      const body = loginRequestSchema.safeParse(request.body);
      if (!body.success || !authenticator.logIn(response, body.data)) {
        throw new AppError(401, "Wrong username or password.");
      }
      response.json({ authRequired: true, username: body.data.username });
    })
    .post("/logout", (_request, response) => {
      authenticator.logOut(response);
      response.status(204).send();
    });
};
