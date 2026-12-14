import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { redisFromEnv, type Redis } from "../submissions/redis.ts";
import { commitFiles, GitHubError, githubSettings, readFiles, readFolder, type GitHubSettings } from "./github.ts";

/**
 * Where the admin page reads and saves the data files. Paths are relative to the project, such as
 * data/registers/sara.json.
 *
 * - On your computer: the files themselves, which you commit with git as usual.
 * - On the live site, which can't change its files: saves wait in Redis, on top of what's on
 *   GitHub, until you press Push on the admin page. Then they all go to GitHub in one commit, and
 *   the host redeploys from it.
 */

export type WriteFailure = "read_only" | "github" | "failed";

export class WriteError extends Error {
  reason: WriteFailure;
  constructor(reason: WriteFailure, message: string = reason) {
    super(message);
    this.reason = reason;
  }
}

/** A fingerprint of a file's text, to notice if it changes between reading and saving. */
export function fingerprint(text: string): string {
  return createHash("sha256").update(text).digest("hex").slice(0, 16);
}

export interface DataFiles {
  where: "disk" | "staged";
  /** The text of each path, or null where there's no such file. */
  read(paths: string[]): Promise<Array<string | null>>;
  /** Every file directly in a folder. */
  readFolder(folder: string): Promise<Array<{ name: string; text: string }>>;
  /** Saves the files. `label` says what changed, such as "Edit Tansu", for the commit. Throws WriteError. */
  write(changes: Array<{ path: string; text: string }>, label: string): Promise<void>;
}

const onDisk = (file: string) => path.join(/* turbopackIgnore: true */ process.cwd(), ...file.split("/"));

export const diskFiles: DataFiles = {
  where: "disk",
  async read(paths) {
    return paths.map((file) => (fs.existsSync(onDisk(file)) ? fs.readFileSync(onDisk(file), "utf8") : null));
  },
  async readFolder(folder) {
    const dir = onDisk(folder);
    const names = fs.existsSync(dir) ? fs.readdirSync(dir).filter((name) => fs.statSync(path.join(dir, name)).isFile()) : [];
    return names.map((name) => ({ name, text: fs.readFileSync(path.join(dir, name), "utf8") }));
  },
  async write(changes) {
    try {
      for (const change of changes) fs.writeFileSync(onDisk(change.path), change.text);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code ?? "";
      throw new WriteError(["EROFS", "EACCES", "EPERM"].includes(code) ? "read_only" : "failed", code);
    }
  },
};

/** A save waiting to be pushed. */
export interface PendingChange {
  path: string;
  text: string;
  /** What the change was made on top of: the fingerprint of GitHub's file then, or "" if it was new. */
  original: string;
  label: string;
  saved_at: string;
}

export type PushResult =
  | { ok: true; commit: string | null; pushed: string[] }
  /** "conflict": these files changed on GitHub since they were saved here, perhaps from your computer. */
  | { ok: false; reason: "conflict"; paths: string[] }
  | { ok: false; reason: "github" | "failed" };

export const PENDING_KEY = "pratnakosha:admin:pending";

/** Deletes each field only if it still holds the text that was pushed, so a save made meanwhile stays. */
export const CLEAR_PUSHED_SCRIPT = `local cleared = 0
for i = 1, #ARGV, 2 do
  if redis.call("HGET", KEYS[1], ARGV[i]) == ARGV[i + 1] then
    redis.call("HDEL", KEYS[1], ARGV[i])
    cleared = cleared + 1
  end
end
return cleared`;

/** GitHub's refusals as save failures: "github" when the token or repository is wrong. */
async function fromGitHub<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof GitHubError) {
      console.error("GitHub:", error.message);
      throw new WriteError(error.kind === "auth" ? "github" : "failed", error.message);
    }
    throw error;
  }
}

const parsePending = (field: string, value: unknown): PendingChange | null => {
  try {
    return { ...(JSON.parse(String(value)) as Omit<PendingChange, "path">), path: field };
  } catch {
    return null;
  }
};

/** Redis answers HGETALL with [field, value, field, value, ...]. */
function pairs(result: unknown): Array<[string, string]> {
  const list = Array.isArray(result) ? result.map(String) : [];
  const out: Array<[string, string]> = [];
  for (let index = 0; index + 1 < list.length; index += 2) out.push([list[index], list[index + 1]]);
  return out;
}

/** One line for the commit: a single change's own label, or how many there were, with each one below. */
function commitMessage(labels: string[]): { headline: string; body: string } {
  const unique = [...new Set(labels)];
  return {
    headline: unique.length === 1 ? `${unique[0]} (admin page)` : `${unique.length} changes from the admin page`,
    body: unique.length === 1 ? "" : unique.map((label) => `- ${label}`).join("\n"),
  };
}

export type StagedFiles = DataFiles & {
  pending(): Promise<PendingChange[]>;
  push(): Promise<PushResult>;
  discard(path: string): Promise<void>;
};

export function stagedFiles(settings: GitHubSettings, redis: Redis, fetcher: typeof fetch = fetch): StagedFiles {
  const pending = async (): Promise<PendingChange[]> =>
    pairs(await redis(["HGETALL", PENDING_KEY]))
      .map(([field, value]) => parsePending(field, value))
      .filter((change): change is PendingChange => change !== null)
      .sort((a, b) => a.saved_at.localeCompare(b.saved_at));

  return {
    where: "staged",
    pending,

    async read(paths) {
      if (paths.length === 0) return [];
      // GitHub first, so if both fail, the error is GitHub's, which is the likelier one to need fixing.
      const { texts } = await fromGitHub(() => readFiles(settings, paths, fetcher));
      const waiting = await redis(["HMGET", PENDING_KEY, ...paths]);
      const staged = Array.isArray(waiting) ? waiting : [];
      return texts.map((text, index) => (staged[index] ? parsePending(paths[index], staged[index])?.text ?? text : text));
    },

    async readFolder(folder) {
      const { files } = await fromGitHub(() => readFolder(settings, folder, fetcher));
      const waiting = await pending();
      const byName = new Map(files.map((file) => [file.name, file.text]));
      for (const change of waiting) {
        const rest = change.path.startsWith(`${folder}/`) ? change.path.slice(folder.length + 1) : null;
        if (rest && !rest.includes("/")) byName.set(rest, change.text);
      }
      return [...byName].map(([name, text]) => ({ name, text }));
    },

    async write(changes, label) {
      const paths = changes.map((change) => change.path);
      const waiting = await redis(["HMGET", PENDING_KEY, ...paths]);
      const staged = Array.isArray(waiting) ? waiting : [];
      // A file's first save here records what it was on GitHub, so Push can tell if it changed there since.
      const fresh = paths.filter((_, index) => !staged[index]);
      const onGitHub = fresh.length ? (await fromGitHub(() => readFiles(settings, fresh, fetcher))).texts : [];
      const fields: string[] = [];
      changes.forEach((change, index) => {
        const earlier = staged[index] ? parsePending(change.path, staged[index]) : null;
        const githubText = earlier ? null : onGitHub[fresh.indexOf(change.path)];
        const original = earlier ? earlier.original : githubText == null ? "" : fingerprint(githubText);
        const record: Omit<PendingChange, "path"> = { text: change.text, original, label, saved_at: new Date().toISOString() };
        fields.push(change.path, JSON.stringify(record));
      });
      try {
        await redis(["HSET", PENDING_KEY, ...fields]);
      } catch {
        throw new WriteError("failed", "Redis didn't take the save.");
      }
    },

    async discard(file) {
      await redis(["HDEL", PENDING_KEY, file]);
    },

    async push() {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const rawBefore = pairs(await redis(["HGETALL", PENDING_KEY]));
        const changes = rawBefore.map(([field, value]) => parsePending(field, value)).filter((change): change is PendingChange => change !== null);
        if (changes.length === 0) return { ok: true, commit: null, pushed: [] };

        let head: string;
        let texts: Array<string | null>;
        try {
          ({ head, texts } = await readFiles(settings, changes.map((change) => change.path), fetcher));
        } catch (error) {
          return { ok: false, reason: error instanceof GitHubError && error.kind === "auth" ? "github" : "failed" };
        }
        const changedThere = changes.filter((change, index) => (texts[index] == null ? "" : fingerprint(texts[index]!)) !== change.original);
        if (changedThere.length) return { ok: false, reason: "conflict", paths: changedThere.map((change) => change.path) };

        const message = commitMessage(changes.map((change) => change.label));
        let commit: string;
        try {
          commit = await commitFiles(settings, head, changes.map(({ path: file, text }) => ({ path: file, text })), message.headline, fetcher, message.body);
        } catch (error) {
          if (error instanceof GitHubError && error.kind === "moved") continue;
          console.error("GitHub:", (error as Error).message);
          return { ok: false, reason: error instanceof GitHubError && error.kind === "auth" ? "github" : "failed" };
        }
        const pushedPairs = rawBefore.filter(([field]) => changes.some((change) => change.path === field)).flat();
        await redis(["EVAL", CLEAR_PUSHED_SCRIPT, 1, PENDING_KEY, ...pushedPairs]).catch(() => undefined);
        return { ok: true, commit, pushed: changes.map((change) => change.path) };
      }
      return { ok: false, reason: "failed" };
    },
  };
}

/**
 * The files for this deployment: staged in Redis and pushed to GitHub on the live site, once
 * GITHUB_TOKEN, GITHUB_REPO and Redis are all set up there; the files on disk otherwise.
 */
export function dataFiles(env: Record<string, string | undefined> = process.env): DataFiles {
  const settings = githubSettings(env);
  const redis = redisFromEnv(env);
  return settings && redis ? stagedFiles(settings, redis) : diskFiles;
}

export const isStaged = (files: DataFiles): files is StagedFiles => files.where === "staged";
