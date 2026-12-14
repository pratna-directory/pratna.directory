"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { checkEntry, type Problem } from "@/lib/data/checks";
import { isAdmin, signIn, signOut, type SignInResult } from "./auth";
import { ADMIN_PATH } from "./path";
import { contextFor, readAllEntryFiles, writeEntryFile, type RawEntry, SLUG } from "./store";
import { languageUsage, writeReference } from "./reference";
import { dataFiles, isStaged, type PushResult } from "./files";
import type { LanguageInfo } from "@/lib/reference/languages";
import { checkLanguages, checkTerms, type TermGroups } from "@/lib/reference/validate";
import { getChapter, getWork, getWorks } from "@/lib/shastra/load";

export interface SignInState {
  result?: SignInResult;
}

export async function signInAction(_previous: SignInState, form: FormData): Promise<SignInState> {
  const attempt = form.get("password");
  const result = await signIn(typeof attempt === "string" ? attempt : "");
  if (result === "signed_in") redirect(ADMIN_PATH);
  return { result };
}

export async function signOutAction(): Promise<void> {
  await signOut();
  redirect(ADMIN_PATH);
}

export type SaveFailure = "signed_out" | "invalid" | "problems" | "exists" | "missing" | "conflict" | "read_only" | "github" | "failed";

export type SaveResult =
  /** `staged`: on the live site, the save waits until it's pushed to GitHub from the admin page. */
  | { ok: true; entry: RawEntry; base: string; changed: boolean; staged: boolean; problems: Problem[] }
  | { ok: false; reason: SaveFailure; problems?: Problem[] };

/**
 * Checks and saves an entry. `base` is the fingerprint of the file as it was opened, or null for a
 * new entry. The checks run again here, whatever the page showed.
 */
export async function saveEntryAction(slug: string, entry: RawEntry, base: string | null): Promise<SaveResult> {
  if (!(await isAdmin())) return { ok: false, reason: "signed_out" };
  if (!SLUG.test(slug) || !entry || typeof entry !== "object" || entry.slug !== slug) {
    return { ok: false, reason: "invalid" };
  }

  const files = dataFiles();
  let entries: RawEntry[];
  try {
    entries = await readAllEntryFiles(files);
  } catch {
    return { ok: false, reason: files.where === "staged" ? "github" : "failed" };
  }
  // On saving, an attestation's link into প্রত্নশাস্ত্র is checked against the chapters themselves. The live site's
  // admin doesn't carry the texts (next.config.ts sends them to the reader alone), so there a link is checked only
  // for how it's written.
  const shastraChapter = getWorks().length
    ? (work: string, ref: string[]) => {
        const found = getWork(work);
        return found ? getChapter(found, ref) : null;
      }
    : undefined;
  const problems = checkEntry(entry, { ...contextFor(entries, slug), shastraChapter });
  if (problems.some((problem) => problem.level === "error")) return { ok: false, reason: "problems", problems };

  const written = await writeEntryFile(entry, base, files);
  if (!written.ok) return { ok: false, reason: written.reason };
  if (written.changed) {
    revalidatePath("/", "layout");
  }
  return { ...written, problems };
}

export type ReferenceSaveResult =
  | { ok: true; base: string; staged: boolean }
  | { ok: false; reason: "signed_out" | "problems" | "conflict" | "read_only" | "github" | "failed"; problems?: string[] };

/** Saves the language table and the Bengali terms together, after checking both. */
export async function saveReferenceAction(
  languages: Record<string, LanguageInfo>,
  terms: TermGroups,
  base: string
): Promise<ReferenceSaveResult> {
  if (!(await isAdmin())) return { ok: false, reason: "signed_out" };
  const files = dataFiles();
  let usage: Record<string, string[]>;
  try {
    usage = languageUsage(await readAllEntryFiles(files));
  } catch {
    return { ok: false, reason: files.where === "staged" ? "github" : "failed" };
  }
  const problems = [
    ...checkLanguages(languages),
    ...checkTerms(terms),
    ...Object.entries(usage)
      .filter(([code]) => !(code in languages))
      .map(([code, slugs]) => `${code} can't be removed: ${slugs.join(", ")} use it.`),
  ];
  if (problems.length) return { ok: false, reason: "problems", problems };
  const written = await writeReference(languages, terms, base, files);
  if (written.ok) revalidatePath("/", "layout");
  return written;
}

/** Sends every save waiting on the live site to GitHub, in one commit. */
export async function pushAction(): Promise<PushResult | { ok: false; reason: "signed_out" | "not_staged" }> {
  if (!(await isAdmin())) return { ok: false, reason: "signed_out" };
  const files = dataFiles();
  if (!isStaged(files)) return { ok: false, reason: "not_staged" };
  const result = await files.push();
  revalidatePath(ADMIN_PATH, "layout");
  return result;
}

/** Throws away one waiting save, so the file stays as it is on GitHub. */
export async function discardAction(path: string): Promise<{ ok: boolean }> {
  if (!(await isAdmin())) return { ok: false };
  const files = dataFiles();
  if (!isStaged(files)) return { ok: false };
  await files.discard(path);
  revalidatePath(ADMIN_PATH, "layout");
  return { ok: true };
}
