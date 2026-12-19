import type { z } from "zod";
import { AppError } from "../errors.js";

/** Parses client input, turning a mismatch into a 400 response. */
export const parseRequest = <T>(
  schema: z.ZodType<T>,
  input: unknown,
  message = "Invalid request.",
): T => {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  throw new AppError(400, message, { details: result.error.flatten() });
};
