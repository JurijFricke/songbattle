import { spotifyIdSchema } from "@songbattle/contracts";
import { z } from "zod";

const spotifyImageSchema = z.object({ url: z.url() });

export const spotifyTrackSchema = z.object({
  id: spotifyIdSchema.nullable(),
  name: z.string(),
  type: z.literal("track"),
  is_local: z.boolean().optional(),
  duration_ms: z.number().int().nonnegative(),
  popularity: z.number().int().min(0).max(100),
  uri: z.string(),
  external_ids: z.object({ isrc: z.string().optional() }).optional(),
  artists: z.array(z.object({ name: z.string().min(1) })),
  album: z.object({
    name: z.string().min(1),
    release_date: z.string().optional(),
    images: z.array(spotifyImageSchema),
  }),
});

// One unusable entry (podcast episode, local file, incomplete metadata) must not
// reject the whole page, so it becomes null and keeps its position.
const lenientTrackSchema = spotifyTrackSchema.nullable().catch(null);

export const spotifySearchResponseSchema = z.object({
  tracks: z.object({
    items: z.array(lenientTrackSchema),
  }),
});

export const spotifyPlaylistTracksResponseSchema = z.object({
  items: z.array(
    z
      .object({
        item: lenientTrackSchema.optional(),
        track: lenientTrackSchema.optional(),
      })
      .catch({}),
  ),
  next: z.url().nullable(),
  total: z.number().int().nonnegative(),
});

export const spotifyTokenResponseSchema = z.object({
  access_token: z.string().min(1),
  token_type: z.string().min(1),
  expires_in: z.number().int().positive(),
});

export type SpotifyTrack = z.infer<typeof spotifyTrackSchema>;
export type SpotifySearchResponse = z.infer<typeof spotifySearchResponseSchema>;
export type SpotifyPlaylistTracksResponse = z.infer<
  typeof spotifyPlaylistTracksResponseSchema
>;
