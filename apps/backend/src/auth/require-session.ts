import type { RequestHandler } from "express";
import { AppError } from "../errors.js";
import type { Authenticator } from "./authenticator.js";

export const requireSession =
  (authenticator: Authenticator): RequestHandler =>
  (request, _response, next) => {
    if (!authenticator.required || authenticator.userOf(request)) return next();
    next(new AppError(401, "Please log in."));
  };
