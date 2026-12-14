import { createHash } from "node:crypto";
import { redisFromEnv, type Redis } from "./redis.ts";

const HOUR_MS = 60 * 60 * 1000;

/**
 * A limit on attempts from one address, counted in this process: at most `max` within `windowMs`.
 * The returned function counts an attempt and says whether it may go ahead.
 */
export function createLimiter(max: number, windowMs = HOUR_MS) {
  const hits = new Map<string, number[]>();
  return (address: string, now = Date.now()): boolean => {
    for (const [key, times] of hits) {
      const recent = times.filter((time) => now - time < windowMs);
      if (recent.length > 0) hits.set(key, recent);
      else hits.delete(key);
    }
    const times = hits.get(address) ?? [];
    if (times.length >= max) return false;
    hits.set(address, [...times, now]);
    return true;
  };
}

const MAX_PER_HOUR = 10;

/** Counts a submission from this address in this process, and says whether it may go ahead. */
export const allowSubmission = createLimiter(MAX_PER_HOUR);

/** Addresses are kept only as a hash, so Redis never holds where anyone sent from. */
const addressKey = (address: string, hour: number) =>
  `pratnakosha:rate:${createHash("sha256").update(address).digest("hex").slice(0, 24)}:${hour}`;

/**
 * The same limit, counted in Redis when it's set up. On Vercel each request may reach a different
 * server, and a count kept in one would let the rest through. Counts per clock hour. If Redis
 * can't be reached, the count falls back to this process rather than turning people away.
 */
export async function allowSubmissionShared(
  address: string,
  redis: Redis | null = redisFromEnv(),
  now = Date.now()
): Promise<boolean> {
  if (!redis) return allowSubmission(address, now);
  const key = addressKey(address, Math.floor(now / HOUR_MS));
  try {
    const count = Number(await redis(["INCR", key]));
    if (count === 1) await redis(["EXPIRE", key, 2 * 60 * 60]);
    return count <= MAX_PER_HOUR;
  } catch {
    return allowSubmission(address, now);
  }
}
