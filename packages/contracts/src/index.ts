import { z } from "zod";

// Zod probes for eval, which the site's Content-Security-Policy reports as a
// violation. Parsing without generated code is fast enough in the browser.
if ("window" in globalThis) z.config({ jitless: true });

export const spotifyIdSchema = z
  .string()
  .regex(/^[A-Za-z0-9]{22}$/, "Invalid Spotify ID");
export const decadeSchema = z.enum([
  "1970s",
  "1980s",
  "1990s",
  "2000s",
  "2010s",
  "2020s",
]);
export type Decade = z.infer<typeof decadeSchema>;

export const bracketSizes = [16, 32, 64, 128] as const;
export type BracketSize = (typeof bracketSizes)[number];

export const genreSchema = z.enum([
  "pop",
  "indie-pop",
  "rock",
  "indie",
  "alternative",
  "punk",
  "metal",
  "hip-hop",
  "r-n-b",
  "soul",
  "dance",
  "electronic",
  "country",
  "folk",
  "latin",
  "reggae",
  "jazz",
  "blues",
  "j-pop",
  "german",
  "deutschrap",
  "soundtrack",
  "christmas",
]);
export type Genre = z.infer<typeof genreSchema>;

/**
 * Pairs that cannot fill five of the biggest brackets without repeating a song,
 * as measured against Spotify's search. The menu greys them out.
 */
const unavailableDecades: Partial<Record<Genre, readonly Decade[]>> = {
  deutschrap: ["1970s", "1980s", "1990s"],
  german: ["1970s"],
  "hip-hop": ["1970s"],
  metal: ["1970s"],
};

export const isAvailable = (
  genre: Genre | undefined,
  decade: Decade | undefined,
): boolean => !genre || !decade || !unavailableDecades[genre]?.includes(decade);

export const loginRequestSchema = z.object({
  username: z.string().min(1).max(100),
  password: z.string().min(1).max(200),
});
export const authSessionSchema = z.object({
  authRequired: z.boolean(),
  username: z.string().nullable(),
});
export type LoginRequest = z.infer<typeof loginRequestSchema>;
export type AuthSession = z.infer<typeof authSessionSchema>;

export const spotifyEmbedSchema = z.object({
  provider: z.literal("spotify"),
  contentType: z.literal("track"),
  spotifyId: spotifyIdSchema,
  spotifyUri: z.string().regex(/^spotify:track:[A-Za-z0-9]{22}$/),
  embedUrl: z.url(),
});

export const songSchema = z.object({
  id: spotifyIdSchema,
  title: z.string().min(1),
  artists: z.array(z.string().min(1)).min(1),
  album: z.object({
    name: z.string().min(1),
    imageUrl: z.url().optional(),
  }),
  releaseDate: z.string().min(4).optional(),
  durationMs: z.number().int().nonnegative(),
  popularity: z.number().int().min(0).max(100),
  spotify: spotifyEmbedSchema,
});

/** A playlist, or the app's own pool narrowed by any of the filters. */
export const sourceSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("playlist"), playlistUrl: z.url() }),
  z.object({
    type: z.literal("curated"),
    decade: decadeSchema.optional(),
    genre: genreSchema.optional(),
  }),
]);

export type BattleSource = z.infer<typeof sourceSchema>;

export interface SourceChoice {
  playlistUrl?: string | undefined;
  decade?: Decade | undefined;
  genre?: Genre | undefined;
}

/** A playlist wins over the filters; with nothing chosen the pool is random. */
export const toBattleSource = ({
  playlistUrl,
  decade,
  genre,
}: SourceChoice): BattleSource =>
  playlistUrl
    ? { type: "playlist", playlistUrl }
    : {
        type: "curated",
        ...(decade ? { decade } : {}),
        ...(genre ? { genre } : {}),
      };

/** The query parameters that describe a source; inverse of toBattleSource. */
export const sourceParameters = (
  source: BattleSource,
): Record<string, string> => {
  const { type: _type, ...parameters } = source;
  return Object.fromEntries(
    Object.entries(parameters).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
};

export const battleResponseSchema = z.object({
  sessionId: z.string().uuid(),
  songs: z.array(songSchema),
  requestedCount: z.number().int(),
  effectiveCount: z.number().int(),
  warning: z.string().optional(),
});

export const voteRequestSchema = z.object({
  sessionId: z.string().uuid(),
  matchupNumber: z.number().int().positive(),
  winnerSongId: spotifyIdSchema,
  loserSongId: spotifyIdSchema,
});

export const completionRequestSchema = z.object({
  winnerSongId: spotifyIdSchema,
});

export const healthResponseSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  uptimeSeconds: z.number().nonnegative(),
  database: z.object({
    connected: z.boolean(),
    songCount: z.number().int().nonnegative(),
  }),
  spotify: z.object({ configured: z.boolean(), authenticated: z.boolean() }),
});

export const songStatsSchema = z.object({
  songId: spotifyIdSchema,
  title: z.string().min(1),
  artists: z.array(z.string().min(1)).min(1),
  wins: z.number().int().nonnegative(),
  losses: z.number().int().nonnegative(),
  appearances: z.number().int().nonnegative(),
  bracketWins: z.number().int().nonnegative(),
  bracketAppearances: z.number().int().nonnegative(),
  winRate: z.number().min(0).max(1),
});

export const leaderboardResponseSchema = z.array(songStatsSchema);

export const errorResponseSchema = z.object({
  error: z.object({
    code: z.number().int(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
});

export type SpotifyEmbed = z.infer<typeof spotifyEmbedSchema>;
export type Song = z.infer<typeof songSchema>;
export type BattleResponse = z.infer<typeof battleResponseSchema>;
export type VoteRequest = z.infer<typeof voteRequestSchema>;
export type HealthResponse = z.infer<typeof healthResponseSchema>;
export type SongStats = z.infer<typeof songStatsSchema>;
export type ErrorResponse = z.infer<typeof errorResponseSchema>;
