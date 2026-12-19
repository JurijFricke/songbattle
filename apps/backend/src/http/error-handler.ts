import type { ErrorResponse } from "@songbattle/contracts";
import type { ErrorRequestHandler } from "express";
import { AppError } from "../errors.js";
import { SpotifyApiError } from "../spotify/errors.js";

const fromSpotify = ({
  status,
  retryAfterSeconds,
}: SpotifyApiError): AppError => {
  if (status === 404) {
    return new AppError(
      404,
      "Spotify could not find that playlist. It may be private, or one of Spotify's own editorial playlists, which other apps cannot read.",
    );
  }
  if (status === 429) {
    return new AppError(503, "Spotify is busy right now. Try again shortly.", {
      details: { retryAfterSeconds },
      retryAfterSeconds,
    });
  }
  return new AppError(
    502,
    "Spotify did not allow this request. Try another source.",
    { retryAfterSeconds },
  );
};

// Body parser errors carry a 4xx status.
const clientStatusOf = (error: unknown): number | null =>
  typeof error === "object" &&
  error !== null &&
  "status" in error &&
  typeof error.status === "number" &&
  error.status >= 400 &&
  error.status < 500
    ? error.status
    : null;

/** Anything unexpected becomes a 500 that reveals nothing. */
export const toAppError = (error: unknown): AppError => {
  if (error instanceof AppError) return error;
  if (error instanceof SpotifyApiError) return fromSpotify(error);
  const status = clientStatusOf(error);
  return status
    ? new AppError(status, "Invalid request.")
    : new AppError(500, "Something went wrong. Please try again.");
};

const toBody = ({ status, message, extras }: AppError): ErrorResponse => ({
  error: {
    code: status,
    message,
    ...(extras.details === undefined ? {} : { details: extras.details }),
  },
});

export const errorHandler: ErrorRequestHandler = (
  error,
  _request,
  response,
  _next,
) => {
  const appError = toAppError(error);
  if (appError.status >= 500) console.error(error);
  const { retryAfterSeconds } = appError.extras;
  if (retryAfterSeconds !== undefined) {
    response.setHeader("Retry-After", String(retryAfterSeconds));
  }
  response.status(appError.status).json(toBody(appError));
};
