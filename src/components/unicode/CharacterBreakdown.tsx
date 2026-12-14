"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import T from "@/components/i18n/T";
import ScriptText from "@/components/typography/ScriptText";
import type { ISO15924ScriptCode } from "@/types/pratnakosha";
import { bnTerm } from "@/lib/i18n/terms";
import { LANGUAGES } from "@/lib/reference/languages";
import { recordIn } from "@/lib/unicode/codepoint";
import { formCharacters, isNfc, type EntryForm } from "@/lib/unicode/entryForms";
import { UL } from "@/lib/unicode/labels";
import CharacterChip from "./CharacterChip";
import CharacterDrawer from "./CharacterDrawer";
import L from "./L";
import { loadMeta, loadPage } from "@/lib/unicode/load";
import type { UnicodeMeta, UnicodePage } from "@/lib/unicode/types";

const ROLES: Record<EntryForm["role"], { bn: string; en: string }> = {
  headword: UL.breakdown.headword,
  source: UL.breakdown.source,
  variant: UL.breakdown.variant,
  stage: UL.breakdown.stage,
  sound_alike: UL.breakdown.sound_alike,
  false_etymology: UL.breakdown.false_etymology,
  cognate: UL.breakdown.cognate,
  confused: UL.breakdown.confused,
};

/** What a form is: a stage by its language alone, anything else by its role, then its language if known. */
function roleOf(form: EntryForm): { bn: string; en: string } {
  const language = form.language
    ? { bn: bnTerm(form.language), en: form.language }
    : form.lang && LANGUAGES[form.lang]
      ? { bn: LANGUAGES[form.lang].bn, en: LANGUAGES[form.lang].en }
      : null;
  if (form.role === "stage") return language ?? ROLES.stage;
  const role = ROLES[form.role];
  return language ? { bn: `${role.bn} · ${language.bn}`, en: `${role.en} · ${language.en}` } : role;
}

/**
 * Each written form in the entry, taken apart into its code points with their Unicode names: Bengali vowel
 * signs, Hebrew points, Vedic accents and the like, one by one. The names load only when the section is opened.
 */
export default function CharacterBreakdown({ forms }: { forms: EntryForm[] }) {
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [meta, setMeta] = useState<UnicodeMeta | null>(null);
  const [pages, setPages] = useState<Map<number, UnicodePage | undefined>>(new Map());
  const [drawer, setDrawer] = useState<number | null>(null);
  const closeDrawer = useCallback(() => setDrawer(null), []);

  // Inside a folded section, wait until it's opened.
  useEffect(() => {
    const details = root.current?.closest("details");
    if (!details) return setOpen(true);
    const onToggle = () => {
      if (details.open) setOpen(true);
    };
    onToggle();
    details.addEventListener("toggle", onToggle);
    return () => details.removeEventListener("toggle", onToggle);
  }, []);

  useEffect(() => {
    if (!open || meta) return;
    let current = true;
    loadMeta()
      .then(async (loaded) => {
        const wanted = [...new Set(forms.flatMap((form) => formCharacters(form.text)).map((cp) => cp >> 8))];
        const found = await Promise.all(wanted.map((page) => loadPage(loaded, page << 8).catch(() => undefined)));
        if (!current) return;
        setPages(new Map(wanted.map((page, index) => [page, found[index]])));
        setMeta(loaded);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [open, meta, forms]);

  return (
    <div ref={root}>
      <p className="mb-4 text-sm text-stone-600 dark:text-stone-400">
        <L of={UL.breakdown.intro} />
      </p>
      <ul className="space-y-5">
        {forms.map((form) => {
          const role = roleOf(form);
          return (
            <li key={form.text}>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <ScriptText text={form.text} script={form.script as ISO15924ScriptCode | undefined} size="xl" />
                <span className="text-xs text-muted">
                  <T bn={role.bn} en={role.en} />
                </span>
                {!isNfc(form.text) && (
                  <span className="text-xs text-muted" title="Unicode Normalization Form C">
                    <L of={UL.breakdown.not_nfc} />
                  </span>
                )}
                <Link
                  href={`/unicode?text=${encodeURIComponent(form.text)}`}
                  className="text-xs underline decoration-1 underline-offset-2 hover:text-accent"
                >
                  <L of={UL.breakdown.in_map} />
                </Link>
              </div>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {formCharacters(form.text).map((cp, index) => (
                  <li key={index}>
                    <CharacterChip cp={cp} record={recordIn(pages.get(cp >> 8), cp)} meta={meta} script={form.script} selected={cp === drawer} onSelect={setDrawer} />
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
      <CharacterDrawer cp={drawer} onClose={closeDrawer} />
    </div>
  );
}
