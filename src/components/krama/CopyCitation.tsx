"use client";

import { useState } from "react";
import T from "@/components/i18n/T";
import type { Bilingual } from "@/lib/krama/types";

/** An event's citation, in the page's language, with a button that copies it. */
export default function CopyCitation({ citation }: { citation: Bilingual }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    const lang = document.documentElement.dataset.lang === "en" ? "en" : "bn";
    try {
      await navigator.clipboard.writeText(citation[lang]);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // The clipboard is blocked: the citation can still be selected.
    }
  };
  return (
    <div className="flex items-start gap-2">
      <p className="min-w-0 flex-1 break-words border border-stone-200 p-3 text-sm dark:border-stone-800">
        <T bn={<span className="font-bengali">{citation.bn}</span>} en={citation.en} />
      </p>
      <button
        type="button"
        onClick={copy}
        className="inline-flex h-8 shrink-0 items-center border border-stone-300 px-2.5 text-xs text-stone-600 transition-colors hover:text-accent dark:border-stone-700 dark:text-stone-400"
      >
        {copied ? <T bn="কপি হয়েছে" en="Copied" /> : <T bn="কপি" en="Copy" />}
      </button>
    </div>
  );
}
