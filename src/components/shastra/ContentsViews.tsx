"use client";

import { type ReactNode, useState } from "react";
import T from "@/components/i18n/T";
import type { Bilingual } from "@/lib/shastra/types";

const BUTTON = "inline-flex h-8 items-center border px-3 text-sm transition-colors";

/**
 * A work's contents two ways, such as the Zohar's by parashah and by daf: a switch between them, the first shown at
 * first. Both are drawn by the server; the switch only shows one.
 */
export default function ContentsViews({ views }: { views: Array<{ title: Bilingual; contents: ReactNode }> }) {
  const [shown, setShown] = useState(0);
  return (
    <div>
      <div role="group" className="mb-5 flex gap-1.5">
        {views.map((view, index) => (
          <button
            key={view.title.en}
            type="button"
            aria-pressed={shown === index}
            onClick={() => setShown(index)}
            className={`${BUTTON} ${shown === index ? "border-accent bg-accent text-ground" : "border-stone-300 text-stone-600 hover:text-accent dark:border-stone-700 dark:text-stone-400"}`}
          >
            <T bn={view.title.bn} en={view.title.en} />
          </button>
        ))}
      </div>
      {views.map((view, index) => (
        <div key={view.title.en} hidden={shown !== index}>
          {view.contents}
        </div>
      ))}
    </div>
  );
}
