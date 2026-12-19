import { createHash, timingSafeEqual } from "node:crypto";

const digest = (value: string) => createHash("sha256").update(value).digest();

/** Compares secrets in constant time. */
export const secureEquals = (left: string, right: string): boolean =>
  timingSafeEqual(digest(left), digest(right));
