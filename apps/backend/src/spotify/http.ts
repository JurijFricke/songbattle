import { SpotifyApiError } from "./errors.js";

export interface Schema<T> {
  parse: (value: unknown) => T;
}

export interface RetryPolicy {
  maxAttempts: number;
  maxRetryDelayMs: number;
}

const retryAfterSecondsOf = (response: Response): number | undefined => {
  const seconds = Number.parseInt(
    response.headers.get("retry-after") ?? "",
    10,
  );
  return Number.isFinite(seconds) ? seconds : undefined;
};

const retryDelayMs = (
  response: Response,
  attempt: number,
  { maxRetryDelayMs }: RetryPolicy,
): number => {
  const seconds = retryAfterSecondsOf(response);
  const delay =
    seconds === undefined ? 2 ** (attempt - 1) * 500 : seconds * 1000;
  return Math.min(delay, maxRetryDelayMs);
};

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/** Repeats a request while Spotify answers 429, then reports any failure. */
export const fetchWithRetry = async (
  url: URL | string,
  init: RequestInit,
  policy: RetryPolicy,
): Promise<Response> => {
  for (let attempt = 1; ; attempt += 1) {
    const response = await fetch(url, init);
    if (response.ok) return response;
    if (response.status !== 429 || attempt >= policy.maxAttempts) {
      throw new SpotifyApiError(
        `Spotify request failed with HTTP ${response.status}.`,
        response.status,
        retryAfterSecondsOf(response),
      );
    }
    await sleep(retryDelayMs(response, attempt, policy));
  }
};

export const readJson = async <T>(
  response: Response,
  schema: Schema<T>,
): Promise<T> => {
  try {
    return schema.parse(await response.json());
  } catch {
    throw new SpotifyApiError("Spotify returned an unexpected response.", 502);
  }
};
