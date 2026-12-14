import { createHash } from "node:crypto";
import { isBlank, pruneBlanks } from "./prune.ts";

/**
 * Entry dates and versions kept up to date by `npm run stamp`, which `npm test` runs first.
 * Each entry stores a fingerprint of its content. When the content no longer matches it, the
 * entry has been edited, and its date moves to now. Changes in layout, key order or blank fields
 * don't count, since the fingerprint is taken from the content alone.
 */

export interface Stamp {
  created_at?: string;
  updated_at?: string;
  version?: string;
  content_hash?: string;
}

const STAMP_FIELDS = new Set(["created_at", "updated_at", "version", "content_hash"]);

/**
 * The same value with every object's keys in order and blank fields left out, so that reordering
 * keys or adding an empty field changes nothing.
 */
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.filter((item) => !isBlank(item)).map(canonical);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .filter((key) => !isBlank((value as Record<string, unknown>)[key]))
        .map((key) => [key, canonical((value as Record<string, unknown>)[key])])
    );
  }
  return value;
}

/** A fingerprint of an entry and its satellite files, leaving out the fields this stamping sets. */
export function contentHash(entry: Record<string, unknown>, satellites: unknown[] = []): string {
  const { editorial, ...rest } = entry;
  const notes = Object.fromEntries(
    Object.entries((editorial ?? {}) as Record<string, unknown>).filter(([key]) => !STAMP_FIELDS.has(key))
  );
  const content = pruneBlanks({ ...rest, editorial: notes, satellites });
  return createHash("sha256").update(JSON.stringify(canonical(content))).digest("hex").slice(0, 16);
}

/** "1.0.4" becomes "1.0.5". Anything else starts again at 1.0.0. */
export function bumpPatch(version?: string): string {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version?.trim() ?? "");
  return match ? `${match[1]}.${match[2]}.${Number(match[3]) + 1}` : "1.0.0";
}

/** The current time as stored in entries: 2026-11-07T12:00:00Z. */
export function stampTime(date = new Date()): string {
  return date.toISOString().replace(/\.\d{3}Z$/, "Z");
}

/**
 * The stamp an entry should have, or null if it's already current.
 * - A new entry, with no created_at, is dated now at version 1.0.0, or the version it was given.
 * - An entry dated before stamping existed keeps its dates and version, and only gets a fingerprint.
 * - An edited entry is dated now. Its version goes up once per day, so a day's edits are one revision.
 */
export function nextStamp(current: Stamp, hash: string, now: string): Stamp | null {
  if (current.content_hash === hash) return null;
  if (!current.created_at?.trim()) {
    return { created_at: now, updated_at: now, version: current.version?.trim() || "1.0.0", content_hash: hash };
  }
  if (!current.content_hash?.trim()) return { ...current, content_hash: hash };
  const sameDay = current.updated_at?.slice(0, 10) === now.slice(0, 10);
  return {
    ...current,
    updated_at: now,
    version: sameDay && current.version?.trim() ? current.version : bumpPatch(current.version),
    content_hash: hash,
  };
}
