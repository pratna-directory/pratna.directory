"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { signInAction } from "@/lib/admin/actions";
import { ADMIN_PATH } from "@/lib/admin/path";

const INPUT =
  "w-full border border-stone-300 bg-[var(--color-ground)] px-2 py-1.5 text-sm focus:border-accent dark:border-stone-700";
const BUTTON = "bg-accent px-4 py-1.5 text-sm text-[var(--color-ground)] disabled:opacity-40";

const SIGN_IN_ERRORS = {
  wrong_password: "That password isn't right.",
  rate_limited: "Too many attempts. Try again in an hour.",
  not_configured: "No admin password is set.",
} as const;

export function SignInForm() {
  const [state, action, pending] = useActionState(signInAction, {});
  const error = state.result && state.result !== "signed_in" ? SIGN_IN_ERRORS[state.result] : "";
  return (
    <form action={action} className="max-w-sm space-y-3">
      <label className="block">
        <span className="mb-1 block text-xs text-muted">Password</span>
        <input name="password" type="password" autoComplete="current-password" required className={INPUT} />
      </label>
      {error && <p className="text-sm text-red-700 dark:text-red-400">{error}</p>}
      <button type="submit" disabled={pending} className={BUTTON}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

/** Opens the editor on a new entry, after checking the slug is usable and free. */
export function NewEntryForm({ slugs }: { slugs: string[] }) {
  const router = useRouter();
  const [slug, setSlug] = useState("");
  const clean = slug.trim().toLowerCase();
  const error = !clean
    ? ""
    : !/^[a-z0-9-]+$/.test(clean)
      ? "Use English letters, digits and hyphens only."
      : slugs.includes(clean)
        ? "That entry exists already."
        : "";
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (clean && !error) router.push(`${ADMIN_PATH}/entry/${clean}`);
      }}
    >
      <label className="min-w-0 flex-1">
        <span className="mb-1 block text-xs text-muted">New entry: its slug, the name in lowercase English letters</span>
        <input value={slug} onChange={(event) => setSlug(event.target.value)} placeholder="mahin" className={INPUT} />
      </label>
      <button type="submit" disabled={!clean || Boolean(error)} className={BUTTON}>
        Start
      </button>
      {error && <p className="w-full text-sm text-red-700 dark:text-red-400">{error}</p>}
    </form>
  );
}
