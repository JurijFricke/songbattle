import {
  authSessionSchema,
  battleResponseSchema,
  errorResponseSchema,
  leaderboardResponseSchema,
  songStatsSchema,
  type AuthSession,
  type BattleResponse,
  type BattleSource,
  type LeaderboardEntry,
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

/** Fired when the server no longer accepts the login. */
export const sessionExpiredEvent = "songbattle:session-expired";

const requestJson = async (
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<unknown> => {
  let response: Response;
  try {
    response = await fetch(input, init);
  } catch {
    throw new ApiError("Could not reach the server. Check your connection.");
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const parsed = errorResponseSchema.safeParse(body);
    if (response.status === 401) {
      window.dispatchEvent(new Event(sessionExpiredEvent));
    }
    throw new ApiError(
      parsed.success
        ? parsed.data.error.message
        : "The server is not responding. Please try again.",
      response.status,
    );
  }
  return body;
};

export const fetchSongsAPI = async (
  count: number,
  source: BattleSource,
): Promise<BattleResponse> => {
  const params = new URLSearchParams({ count: String(count) });
  if (source.type === "playlist") params.set("playlistUrl", source.playlistUrl);
  if (source.type === "decade") params.set("decade", source.decade);
  if (source.type === "genre") params.set("genre", source.genre);
  return battleResponseSchema.parse(await requestJson(`/api/songs?${params}`));
};

export const saveBattleVoteAPI = async (vote: VoteRequest): Promise<void> => {
  await requestJson("/api/votes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(vote),
  });
};

export const completeBattleAPI = async (
  sessionId: string,
  winnerSongId: string,
): Promise<void> => {
  await requestJson(`/api/sessions/${sessionId}/complete`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ winnerSongId }),
  });
};

export const fetchStatsAPI = async (): Promise<LeaderboardEntry[]> =>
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
  username: string,
  password: string,
): Promise<AuthSession> =>
  authSessionSchema.parse(
    await requestJson("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    }),
  );

export const logoutAPI = async (): Promise<void> => {
  await requestJson("/api/auth/logout", { method: "POST" });
};
