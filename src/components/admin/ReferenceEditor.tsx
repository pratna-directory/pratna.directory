"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import type { LanguageInfo } from "@/lib/reference/languages";
import { checkLanguages, checkTerms, TERM_GROUPS, type TermGroups } from "@/lib/reference/validate";
import { saveReferenceAction } from "@/lib/admin/actions";
import { ADMIN_PATH } from "@/lib/admin/path";
import type { MissingTerm } from "@/lib/admin/reference";

interface LanguageRow {
  code: string;
  en: string;
  bn: string;
  /** The family steps, written "Indo-European > Indo-Iranian". */
  family: string;
  reconstructed: boolean;
  isNew?: boolean;
}

interface TermRow {
  group: string;
  en: string;
  bn: string;
}

const INPUT =
  "w-full border border-stone-300 bg-[var(--color-ground)] px-2 py-1.5 text-sm focus:border-accent dark:border-stone-700";
const LABEL = "mb-1 block text-xs text-muted";

const toRows = (languages: Record<string, LanguageInfo>): LanguageRow[] =>
  Object.entries(languages).map(([code, language]) => ({
    code,
    en: language.en,
    bn: language.bn,
    family: language.family.join(" > "),
    reconstructed: Boolean(language.reconstructed),
  }));

const toLanguages = (rows: LanguageRow[]): Record<string, LanguageInfo> =>
  Object.fromEntries(
    rows.map((row) => [
      row.code.trim(),
      {
        bn: row.bn.trim(),
        en: row.en.trim(),
        family: row.family.split(">").map((step) => step.trim()).filter(Boolean),
        ...(row.reconstructed && { reconstructed: true }),
      },
    ])
  );

const toTermRows = (groups: TermGroups): TermRow[] =>
  Object.entries(groups).flatMap(([group, terms]) => Object.entries(terms).map(([en, bn]) => ({ group, en, bn })));

const toTerms = (rows: TermRow[]): TermGroups => {
  const groups: TermGroups = Object.fromEntries(Object.keys(TERM_GROUPS).map((group) => [group, {}]));
  for (const row of rows) if (row.en.trim()) (groups[row.group] ??= {})[row.en.trim()] = row.bn.trim();
  return groups;
};

/** Saved rows are no longer new, so their codes lock. */
const settled = (rows: LanguageRow[]) => rows.map((row) => ({ ...row, isNew: undefined }));

const matches = (filter: string, ...texts: string[]) =>
  !filter || texts.some((text) => text.toLowerCase().includes(filter.toLowerCase()));

export default function ReferenceEditor({
  initialLanguages,
  initialTerms,
  initialBase,
  usage,
  missing,
}: {
  initialLanguages: Record<string, LanguageInfo>;
  initialTerms: TermGroups;
  initialBase: string;
  usage: Record<string, string[]>;
  missing: MissingTerm[];
}) {
  const [languages, setLanguages] = useState(() => toRows(initialLanguages));
  const [terms, setTerms] = useState(() => toTermRows(initialTerms));
  const [base, setBase] = useState(initialBase);
  const [saved, setSaved] = useState(() => JSON.stringify([toRows(initialLanguages), toTermRows(initialTerms)]));
  const [filter, setFilter] = useState("");
  const [message, setMessage] = useState<{ tone: "good" | "bad"; text: string } | null>(null);
  const [saving, startSaving] = useTransition();

  const dirty = JSON.stringify([languages, terms]) !== saved;
  const codes = languages.map((row) => row.code.trim());
  const problems = useMemo(
    () => [
      ...checkLanguages(toLanguages(languages)),
      ...checkTerms(toTerms(terms)),
      ...codes.filter((code, index) => codes.indexOf(code) !== index).map((code) => `The code ${code} is listed twice.`),
    ],
    [languages, terms, codes]
  );

  useEffect(() => {
    const onLeave = (event: BeforeUnloadEvent) => {
      if (dirty) event.preventDefault();
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [dirty]);

  const updateLanguage = (index: number, change: Partial<LanguageRow>) =>
    setLanguages((rows) => rows.map((row, other) => (other === index ? { ...row, ...change } : row)));
  const updateTerm = (index: number, change: Partial<TermRow>) =>
    setTerms((rows) => rows.map((row, other) => (other === index ? { ...row, ...change } : row)));
  /** A Bengali name typed for a missing term becomes a term, or updates the one it already became. */
  const setMissing = (item: MissingTerm, bn: string) =>
    setTerms((rows) => {
      const index = rows.findIndex((row) => row.en === item.english);
      if (index === -1) return [...rows, { group: item.group, en: item.english, bn }];
      return bn ? rows.map((row, other) => (other === index ? { ...row, bn } : row)) : rows.filter((_, other) => other !== index);
    });

  const save = () =>
    startSaving(async () => {
      const result = await saveReferenceAction(toLanguages(languages), toTerms(terms), base);
      if (result.ok) {
        setBase(result.base);
        setLanguages(settled(languages));
        setSaved(JSON.stringify([settled(languages), terms]));
        setMessage({
          tone: "good",
          text: result.staged ? "Saved. It goes live when you press Push on the admin page." : "Saved.",
        });
      } else {
        const text = {
          signed_out: "You've been signed out. Sign in again in another tab, then save.",
          problems: result.problems?.join(" ") ?? "Fix the problems listed first.",
          conflict: "A file changed since you opened this page, here or on GitHub. Reload to see it.",
          read_only: "This site can't save files. On the live site, saving needs Redis (Vercel's Storage tab) to hold saves, and GITHUB_TOKEN and GITHUB_REPO to push them; add them, then redeploy.",
          github: "GitHub refused the save. Check that GITHUB_TOKEN hasn't expired and can write to the repository in GITHUB_REPO.",
          failed: "Saving failed. Check the server's logs.",
        }[result.reason];
        setMessage({ tone: "bad", text });
      }
    });

  return (
    <>
      <div className="sticky top-11 z-20 -mx-4 border-b border-stone-200 bg-[var(--color-ground)] px-4 py-2 dark:border-stone-800 sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Link href={ADMIN_PATH} className="text-sm text-muted hover:text-accent">
            ← All entries
          </Link>
          <h1 className="min-w-0 flex-1 truncate text-lg text-accent">Languages and terms</h1>
          <button
            type="button"
            onClick={save}
            disabled={saving || problems.length > 0 || !dirty}
            className="bg-accent px-4 py-1.5 text-sm text-[var(--color-ground)] disabled:opacity-40"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
        <p className="mt-1 text-xs text-muted" aria-live="polite">
          {message && (
            <span className={message.tone === "bad" ? "text-red-700 dark:text-red-400" : "text-accent"}>{message.text} </span>
          )}
          {dirty ? "Unsaved changes." : "All changes saved."}
        </p>
      </div>

      {problems.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm text-red-700 dark:text-red-400">
          {problems.map((problem) => (
            <li key={problem}>Error: {problem}</li>
          ))}
        </ul>
      )}

      <label className="mt-4 block">
        <span className={LABEL}>Find</span>
        <input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Turkic, ar, সংস্কৃত…" className={INPUT} />
      </label>

      {missing.length > 0 && (
        <section className="mt-8">
          <h2 className="font-bengali text-xl">Missing Bengali names</h2>
          <p className="mb-3 text-xs text-muted">
            Names your entries show that have no Bengali yet, so Bengali mode shows them in English. Type one, and it&rsquo;s added below.
          </p>
          <ul className="space-y-3">
            {missing
              .filter((item) => matches(filter, item.english, ...item.slugs))
              .map((item) => (
                <li key={item.english} className="grid gap-1 sm:grid-cols-2 sm:items-center sm:gap-3">
                  <span className="text-sm">
                    {item.english}
                    <span className="block text-xs text-muted">
                      {TERM_GROUPS[item.group]}
                      {item.slugs.length > 0 && ` · used in ${item.slugs.join(", ")}`}
                    </span>
                  </span>
                  <input
                    aria-label={`Bengali for ${item.english}`}
                    value={terms.find((row) => row.en === item.english)?.bn ?? ""}
                    onChange={(event) => setMissing(item, event.target.value)}
                    className={`${INPUT} font-bengali text-base`}
                  />
                </li>
              ))}
          </ul>
        </section>
      )}

      <section className="mt-10">
        <h2 className="font-bengali text-xl">Languages</h2>
        <p className="mb-3 text-xs text-muted">
          The codes entries use for lang and lang_iso, with their names. A language can only be removed when no entry uses it.
        </p>
        <ul className="space-y-2">
          {languages.map((row, index) =>
            matches(filter, row.code, row.en, row.bn, row.family) ? (
              <li key={index}>
                <details open={row.isNew} className="border border-stone-200 px-3 py-2 dark:border-stone-800">
                  <summary className="cursor-pointer text-sm">
                    <span className="font-mono text-xs text-muted">{row.code || "new"}</span> {row.en}{" "}
                    <span className="font-bengali">{row.bn}</span>
                    <span className="text-xs text-muted"> · {usage[row.code]?.length ? `used in ${usage[row.code].length}` : "unused"}</span>
                  </summary>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <label>
                      <span className={LABEL}>Code</span>
                      <input
                        value={row.code}
                        readOnly={!row.isNew}
                        onChange={(event) => updateLanguage(index, { code: event.target.value.trim().toLowerCase() })}
                        className={`${INPUT} font-mono ${row.isNew ? "" : "opacity-60"}`}
                      />
                    </label>
                    <label className="flex items-center gap-2 text-sm sm:mt-5">
                      <input type="checkbox" checked={row.reconstructed} onChange={(event) => updateLanguage(index, { reconstructed: event.target.checked })} />
                      Reconstructed (no written record)
                    </label>
                    <label>
                      <span className={LABEL}>English name</span>
                      <input value={row.en} onChange={(event) => updateLanguage(index, { en: event.target.value })} className={INPUT} />
                    </label>
                    <label>
                      <span className={LABEL}>Bengali name</span>
                      <input value={row.bn} onChange={(event) => updateLanguage(index, { bn: event.target.value })} className={`${INPUT} font-bengali text-base`} />
                    </label>
                    <label className="sm:col-span-2">
                      <span className={LABEL}>Family, from the top down, with &gt; between steps</span>
                      <input
                        value={row.family}
                        onChange={(event) => updateLanguage(index, { family: event.target.value })}
                        placeholder="Indo-European > Indo-Iranian > Iranian"
                        className={INPUT}
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    disabled={Boolean(usage[row.code]?.length)}
                    title={usage[row.code]?.length ? `Used in ${usage[row.code].join(", ")}` : undefined}
                    onClick={() => setLanguages((rows) => rows.filter((_, other) => other !== index))}
                    className="mt-3 inline-flex items-center gap-1 text-sm text-muted hover:text-accent disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" /> Remove
                  </button>
                </details>
              </li>
            ) : null
          )}
        </ul>
        <button
          type="button"
          className="mt-3 inline-flex items-center gap-1 text-sm text-accent hover:underline"
          onClick={() => setLanguages((rows) => [...rows, { code: "", en: "", bn: "", family: "", reconstructed: false, isNew: true }])}
        >
          <Plus className="h-4 w-4" /> Add a language
        </button>
      </section>

      <section className="mt-10">
        <h2 className="font-bengali text-xl">Bengali names for terms</h2>
        <p className="mb-3 text-xs text-muted">
          Stage languages, families, transliteration standards and periods, as the entries write them in English.
        </p>
        {Object.entries(TERM_GROUPS).map(([group, title]) => (
          <div key={group} className="mt-6">
            <h3 className="mb-2 text-sm">{title}</h3>
            <ul className="space-y-2">
              {terms.map((row, index) =>
                row.group === group && matches(filter, row.en, row.bn) ? (
                  <li key={index} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
                    <input aria-label="English" value={row.en} onChange={(event) => updateTerm(index, { en: event.target.value })} className={INPUT} />
                    <input
                      aria-label="Bengali"
                      value={row.bn}
                      onChange={(event) => updateTerm(index, { bn: event.target.value })}
                      className={`${INPUT} font-bengali text-base`}
                    />
                    <button
                      type="button"
                      aria-label={`Remove ${row.en}`}
                      onClick={() => setTerms((rows) => rows.filter((_, other) => other !== index))}
                      className="inline-flex h-8 w-8 items-center justify-center text-muted hover:text-accent"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ) : null
              )}
            </ul>
            <button
              type="button"
              className="mt-2 inline-flex items-center gap-1 text-sm text-accent hover:underline"
              onClick={() => setTerms((rows) => [...rows, { group, en: "", bn: "" }])}
            >
              <Plus className="h-4 w-4" /> Add
            </button>
          </div>
        ))}
      </section>
    </>
  );
}
