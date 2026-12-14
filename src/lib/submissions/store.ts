import { randomUUID } from "node:crypto";
import { appendFile, mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { redisFromEnv, type Redis } from "./redis.ts";
import type { EntryRequest, Feedback } from "./validate";

/**
 * Where submissions go. With Redis set up, as on Vercel, each one is added to a list there.
 * Without it, as when working locally, it's a line in a file.
 *
 * Files: one JSON object per line, in a folder outside `public` and `data`. These hold people's
 * phone numbers and payments, so the folder stays out of git and out of the build output.
 */
export const submissionsDir = () => process.env.SUBMISSIONS_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), "submissions");

const REQUESTS = "requests.jsonl";
const FEEDBACK = "feedback.jsonl";

const newId = () => randomUUID().slice(0, 8).toUpperCase();

async function append(dir: string, file: string, record: object) {
  await mkdir(dir, { recursive: true, mode: 0o700 });
  await appendFile(path.join(dir, file), `${JSON.stringify(record)}\n`, { mode: 0o600 });
}

async function usedTransactionIds(dir: string): Promise<Set<string>> {
  let text: string;
  try {
    text = await readFile(path.join(dir, REQUESTS), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return new Set();
    throw error;
  }
  const ids = new Set<string>();
  for (const line of text.split("\n")) {
    if (!line) continue;
    try {
      ids.add(JSON.parse(line).transaction_id);
    } catch {
      // A hand-edited or cut-off line shouldn't stop new requests from arriving.
    }
  }
  return ids;
}

// Checking for a used ID and then appending has to happen as one step.
let queue: Promise<unknown> = Promise.resolve();

/** Redis keys. Each list holds one JSON record per submission, oldest first. */
export const KEYS = {
  requests: "pratnakosha:requests",
  feedback: "pratnakosha:feedback",
  /** Set once a transaction ID has paid for a request, holding that request's reference. */
  transaction: (id: string) => `pratnakosha:transaction:${id}`,
};

/**
 * Claims the transaction ID and adds the request in one step, so two requests sent at the same
 * moment with one ID can't both get through. Returns 1 if saved, 0 if the ID was used already.
 */
export const SAVE_REQUEST_SCRIPT = `if redis.call("SET", KEYS[1], ARGV[1], "NX") then
  redis.call("RPUSH", KEYS[2], ARGV[2])
  return 1
end
return 0`;

async function saveRequestToRedis(redis: Redis, request: EntryRequest): Promise<string | null> {
  const id = newId();
  const record = JSON.stringify({ id, received_at: new Date().toISOString(), ...request });
  const saved = await redis(["EVAL", SAVE_REQUEST_SCRIPT, 2, KEYS.transaction(request.transaction_id), KEYS.requests, id, record]);
  return Number(saved) === 1 ? id : null;
}

/** Returns the new reference, or null when this transaction ID has already paid for a request. */
export function saveRequest(
  request: EntryRequest,
  dir = submissionsDir(),
  redis: Redis | null = redisFromEnv()
): Promise<string | null> {
  if (redis) return saveRequestToRedis(redis, request);
  const run = queue.then(async () => {
    if ((await usedTransactionIds(dir)).has(request.transaction_id)) return null;
    const id = newId();
    await append(dir, REQUESTS, { id, received_at: new Date().toISOString(), ...request });
    return id;
  });
  queue = run.catch(() => undefined);
  return run;
}

export async function saveFeedback(
  feedback: Feedback,
  dir = submissionsDir(),
  redis: Redis | null = redisFromEnv()
): Promise<string> {
  const id = newId();
  const record = { id, received_at: new Date().toISOString(), ...feedback };
  if (redis) await redis(["RPUSH", KEYS.feedback, JSON.stringify(record)]);
  else await append(dir, FEEDBACK, record);
  return id;
}
