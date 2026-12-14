"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { discardAction, pushAction } from "@/lib/admin/actions";

export interface WaitingSave {
  path: string;
  label: string;
  saved_at: string;
}

const when = (iso: string) => iso.replace("T", " ").slice(0, 16) + " UTC";

/**
 * Saves made on the live site wait here until Push sends them all to GitHub in one commit, and
 * the host redeploys from it. A save can be thrown away instead, leaving GitHub's version.
 */
export default function PushPanel({ waiting }: { waiting: WaitingSave[] }) {
  const router = useRouter();
  const [busy, startBusy] = useTransition();
  const [message, setMessage] = useState<{ tone: "good" | "bad"; text: string } | null>(null);
  const [conflicts, setConflicts] = useState<string[]>([]);

  const push = () =>
    startBusy(async () => {
      setConflicts([]);
      const result = await pushAction();
      if (result.ok) {
        setMessage({
          tone: "good",
          text: result.commit
            ? `Pushed ${result.pushed.length} file${result.pushed.length === 1 ? "" : "s"} in one commit (${result.commit.slice(0, 7)}). The live site shows them once Vercel has redeployed, in a minute or two.`
            : "Nothing was waiting.",
        });
      } else if (result.reason === "conflict") {
        setConflicts(result.paths);
        setMessage({
          tone: "bad",
          text: "Nothing was pushed: the files marked below changed on GitHub after you saved them here, perhaps pushed from your computer. Discard your save of each, reopen it and redo the edit, then push.",
        });
      } else {
        setMessage({
          tone: "bad",
          text: {
            signed_out: "You've been signed out. Sign in again, then push.",
            not_staged: "This site saves straight to its files, so there's nothing to push. Commit with git instead.",
            github: "GitHub refused the push. Check that GITHUB_TOKEN hasn't expired and can write to the repository in GITHUB_REPO.",
            failed: "The push failed. Check the server's logs, and try again.",
          }[result.reason],
        });
      }
      router.refresh();
    });

  const discard = (path: string) => {
    if (!window.confirm(`Throw away your saved changes to ${path}? GitHub's version stays.`)) return;
    startBusy(async () => {
      await discardAction(path);
      setConflicts((current) => current.filter((other) => other !== path));
      router.refresh();
    });
  };

  return (
    <section className="mb-8 border border-stone-300 p-4 dark:border-stone-700">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base">
          {waiting.length === 0 ? "Nothing waiting to be pushed" : `${waiting.length} saved file${waiting.length === 1 ? "" : "s"} waiting to be pushed`}
        </h2>
        <button
          type="button"
          onClick={push}
          disabled={busy || waiting.length === 0}
          className="bg-accent px-4 py-1.5 text-sm text-[var(--color-ground)] disabled:opacity-40"
        >
          {busy ? "Working…" : "Push to GitHub"}
        </button>
      </div>
      <p className="mt-1 text-xs text-muted">
        Saves wait here, and only go to GitHub, as one commit, when you push. The live site updates a minute or two later.
      </p>
      {waiting.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm">
          {waiting.map((save) => (
            <li key={save.path} className="flex flex-wrap items-baseline gap-x-2">
              <span className={conflicts.includes(save.path) ? "text-red-700 dark:text-red-400" : ""}>
                {save.label}
                {conflicts.includes(save.path) && " (changed on GitHub)"}
              </span>
              <span className="font-mono text-xs text-muted">{save.path}</span>
              <span className="text-xs text-muted">{when(save.saved_at)}</span>
              <button type="button" onClick={() => discard(save.path)} disabled={busy} className="text-xs text-muted hover:text-accent">
                Discard
              </button>
            </li>
          ))}
        </ul>
      )}
      {message && (
        <p aria-live="polite" className={`mt-3 text-sm ${message.tone === "bad" ? "text-red-700 dark:text-red-400" : "text-accent"}`}>
          {message.text}
        </p>
      )}
    </section>
  );
}
