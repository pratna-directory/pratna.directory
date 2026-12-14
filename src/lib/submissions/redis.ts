/**
 * A small client for Upstash Redis, which Vercel's Storage tab adds. Upstash takes each command as
 * a JSON array over HTTPS, so no package or open connection is needed. Kept free of `@/` imports,
 * since next.config.ts reads `redisSettings` too.
 */

export interface RedisSettings {
  url: string;
  token: string;
}

type Env = Record<string, string | undefined>;

/**
 * The address and token, under the names Vercel's Upstash integration uses (KV_REST_API_*) or the
 * names Upstash's own dashboard gives (UPSTASH_REDIS_REST_*). Null when neither is set.
 */
export function redisSettings(env: Env = process.env): RedisSettings | null {
  const pairs: Array<[string | undefined, string | undefined]> = [
    [env.KV_REST_API_URL, env.KV_REST_API_TOKEN],
    [env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN],
  ];
  for (const [url, token] of pairs) {
    if (url?.trim() && token?.trim()) return { url: url.trim().replace(/\/+$/, ""), token: token.trim() };
  }
  return null;
}

export type Command = Array<string | number>;

/** Sends one command and gives back its result. */
export type Redis = (command: Command) => Promise<unknown>;

/** Thrown for any failure, with a message that never holds the values sent. */
export class RedisError extends Error {
  code = "REDIS";
}

export function createRedis(settings: RedisSettings, fetcher: typeof fetch = fetch): Redis {
  return async (command) => {
    let response: Response;
    try {
      response = await fetcher(settings.url, {
        method: "POST",
        headers: { Authorization: `Bearer ${settings.token}`, "Content-Type": "application/json" },
        body: JSON.stringify(command.map(String)),
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      throw new RedisError(`${command[0]}: no answer`);
    }
    const body = (await response.json().catch(() => null)) as { result?: unknown; error?: string } | null;
    if (!response.ok || !body || body.error !== undefined) {
      throw new RedisError(`${command[0]}: HTTP ${response.status}${body?.error ? `, ${body.error}` : ""}`);
    }
    return body.result;
  };
}

/** The client for this deployment, or null when no Redis is set up. */
export function redisFromEnv(env: Env = process.env): Redis | null {
  const settings = redisSettings(env);
  return settings ? createRedis(settings) : null;
}
