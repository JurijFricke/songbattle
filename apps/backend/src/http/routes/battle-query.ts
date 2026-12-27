import {
  bracketSizes,
  decadeSchema,
  genreSchema,
  isAvailable,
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
    ({ playlistUrl, decade, genre }) => !playlistUrl || (!decade && !genre),
    "A playlist cannot be combined with a decade or genre.",
  )
  .refine(
    ({ decade, genre }) => isAvailable(genre, decade),
    "There are not enough songs for that genre in that decade.",
  )
  .transform(({ count, ...choice }) => ({
    count,
    source: toBattleSource(choice),
  }));
