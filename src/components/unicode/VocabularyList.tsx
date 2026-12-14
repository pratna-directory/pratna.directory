"use client";

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { UL } from "@/lib/unicode/labels";
import L, { useSay } from "./L";
import Writing from "@/components/brand/Writing";
import { filterWords, type CjkWord, type SchemaId } from "@/lib/unicode/cjk";
import { loadVocabulary } from "@/lib/unicode/load";
import HanFont from "./HanFont";
import { WordRow } from "./LearnerCards";

const STEP = 200;

/** A tier's words, filtered by spelling, reading or meaning, each character linked to the inspector. */
export default function VocabularyList({
  schema,
  tier,
  font,
  onGo,
}: {
  schema: SchemaId;
  tier: number;
  font: "Hans" | "Hant" | "Jpan";
  onGo: (cp: number) => void;
}) {
  const t = useSay();
  const [words, setWords] = useState<CjkWord[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(STEP);

  useEffect(() => {
    let current = true;
    setWords(null);
    setFailed(false);
    setLimit(STEP);
    loadVocabulary(schema, tier)
      .then((loaded) => current && setWords(loaded))
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [schema, tier]);

  const shown = useMemo(() => (words ? filterWords(words, query) : []), [words, query]);

  if (failed) {
    return (
      <p className="text-sm text-muted">
        <L of={UL.study.words_failed} />
      </p>
    );
  }
  if (!words) {
    return (
      <Writing>
        <L of={UL.page.loading} />
      </Writing>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative flex min-w-[12rem] flex-1 items-center">
          <Search aria-hidden="true" className="pointer-events-none absolute left-2 h-4 w-4 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setLimit(STEP);
            }}
            placeholder={t(UL.study.words_filter)}
            aria-label={t(UL.study.words_filter_label)}
            className="h-8 w-full border border-stone-300 bg-transparent pl-8 pr-2 text-sm outline-none focus:border-accent dark:border-stone-700"
          />
        </label>
        <span className="text-xs text-muted">
          <L of={UL.study.words_count} values={{ n: shown.length, total: words.length }} />
        </span>
      </div>
      {shown.length === 0 ? (
        <p className="mt-4 text-sm text-muted">
          <L of={UL.study.no_words} />
        </p>
      ) : (
        <HanFont script={font}>
          <ul className="mt-3 divide-y divide-stone-200 text-sm dark:divide-stone-800">
            {shown.slice(0, limit).map((word, position) => (
              <WordRow key={`${word.w}-${position}`} word={word} onGo={onGo} />
            ))}
          </ul>
        </HanFont>
      )}
      {shown.length > limit && (
        <button
          type="button"
          onClick={() => setLimit(limit + STEP)}
          className="mt-3 h-8 border border-stone-300 px-3 text-sm hover:border-accent hover:text-accent dark:border-stone-700"
        >
          <L of={UL.study.show_more} values={{ n: shown.length - limit }} />
        </button>
      )}
    </div>
  );
}
