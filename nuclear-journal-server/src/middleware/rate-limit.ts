import type { Request } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

// Counts per account, or per address for visitors who are not signed in.
// Place it after the middleware that loads the user.
export function writeLimiter(limit: number) {
  return rateLimit({
    windowMs: FIFTEEN_MINUTES_MS,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (req: Request) => req.currentUser?.id ?? ipKeyGenerator(req.ip ?? ""),
    message: { error: { code: "RATE_LIMITED", message: "Too many requests. Please try again later." } },
  });
}
