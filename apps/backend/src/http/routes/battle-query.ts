import {
  bracketSizes,
  decadeSchema,
  genreSchema,
  toBattleSource,
} from "@songbattle/contracts";
import { z } from "zod";

const defaultBracketSize = bracketSizes[0];

export const battleQuerySchema = z
  .object({
    count: z.coerce
      .number()
      .refine(
        (value) => (bracketSizes as readonly number[]).includes(value),
        "Invalid bracket size.",
      )
      .default(defaultBracketSize),
    playlistUrl: z.url().optional(),
    decade: decadeSchema.optional(),
    genre: genreSchema.optional(),
  })
  .refine(
    ({ playlistUrl, decade, genre }) =>
      [playlistUrl, decade, genre].filter(Boolean).length <= 1,
    "Choose only one of playlistUrl, decade, or genre.",
  )
  .transform(({ count, ...choice }) => ({
    count,
    source: toBattleSource(choice),
  }));
