import rateLimit, { type Options } from "express-rate-limit";
import { AppError } from "../errors.js";

/** A rate limiter that answers through the common error handler. */
export const createRateLimiter = (message: string, options: Partial<Options>) =>
  rateLimit({
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_request, _response, next) => next(new AppError(429, message)),
    ...options,
  });
