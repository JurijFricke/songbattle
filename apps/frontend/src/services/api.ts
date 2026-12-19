import {
  authSessionSchema,
  battleResponseSchema,
  errorResponseSchema,
  leaderboardResponseSchema,
  songStatsSchema,
  sourceParameters,
  type AuthSession,
  type BattleResponse,
  type BattleSource,
  type LoginRequest,
  type SongStats,
  type VoteRequest,
} from "@songbattle/contracts";

/** An error whose message is meant to be shown to the player. */
export class ApiError extends Error {
  public constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const errorMessage = (error: unknown): string =>
  error instanceof ApiError
    ? error.message
    : "Something went wrong. Please try again.";

/** Fired when the server no longer accepts the login. */
export const sessionExpiredEvent = "songbattle:session-expired";

const send = async (path: string, init?: RequestInit): Promise<Response> => {
  try {
    return await fetch(path, init);
  } catch {
    throw new ApiError("Could not reach the server. Check your connection.");
  }
};

const toApiError = (status: number, body: unknown): ApiError => {
  const parsed = errorResponseSchema.safeParse(body);
  return new ApiError(
    parsed.success
      ? parsed.data.error.message
      : "The server is not responding. Please try again.",
    status,
  );
};

const requestJson = async (
  path: string,
  init?: RequestInit,
): Promise<unknown> => {
  const response = await send(path, init);
  const body: unknown = await response.json().catch(() => null);
  if (response.ok) return body;
  if (response.status === 401) {
    window.dispatchEvent(new Event(sessionExpiredEvent));
  }
  throw toApiError(response.status, body);
};

const postJson = (path: string, payload?: object): Promise<unknown> =>
  requestJson(path, {
    method: "POST",
    ...(payload
      ? {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      : {}),
  });

export const fetchSongsAPI = async (
  count: number,
  source: BattleSource,
): Promise<BattleResponse> => {
  const query = new URLSearchParams({
    count: String(count),
    ...sourceParameters(source),
  });
  return battleResponseSchema.parse(await requestJson(`/api/songs?${query}`));
};

export const saveBattleVoteAPI = async (vote: VoteRequest): Promise<void> => {
  await postJson("/api/votes", vote);
};

export const completeBattleAPI = async (
  sessionId: string,
  winnerSongId: string,
): Promise<void> => {
  await postJson(`/api/sessions/${sessionId}/complete`, { winnerSongId });
};

export const fetchStatsAPI = async (): Promise<SongStats[]> =>
  leaderboardResponseSchema.parse(await requestJson("/api/stats"));

export const fetchSongStatsAPI = async (
  songId: string,
): Promise<SongStats | null> => {
  try {
    return songStatsSchema.parse(await requestJson(`/api/stats/${songId}`));
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
};

export const fetchSessionAPI = async (): Promise<AuthSession> =>
  authSessionSchema.parse(await requestJson("/api/auth/session"));

export const loginAPI = async (
  credentials: LoginRequest,
): Promise<AuthSession> =>
  authSessionSchema.parse(await postJson("/api/auth/login", credentials));

export const logoutAPI = async (): Promise<void> => {
  await postJson("/api/auth/logout");
};
