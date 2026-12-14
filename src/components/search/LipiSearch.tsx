"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { useLang, type Lang } from "@/components/i18n/LanguageProvider";
import T from "@/components/i18n/T";
import { loadSearch } from "@/lib/unicode/load";
import { buildSearchIndex, searchCharacters, type SearchIndex } from "@/lib/unicode/search";
import { useSlashFocus } from "./useSlashFocus";
import { useFitPlaceholder } from "./useFitPlaceholder";
import SeeAll from "./SeeAll";

const PLACEHOLDER: Record<Lang, string> = {
  bn: "অক্ষরের নাম খুঁজুন (যেমন: bengali ka, brahmi a)...",
  en: "Search a character's name (e.g. bengali ka, brahmi a)...",
};
const codePoint = (cp: number) => `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`;

/**
 * The homepage's লিপি tab: characters by their Unicode names, as the Unicode map's own search finds them. Its index
 * is a few megabytes, so it loads only once something is typed here. A single character typed is shown too. Under it,
 * the tools' links (`tools`), which /lipi leaves out, since its page lists them.
 */
export default function LipiSearch({ tools = true }: { tools?: boolean }) {
  const router = useRouter();
  const { lang } = useLang();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState<SearchIndex | null>(null);
  useSlashFocus(inputRef);
  const placeholder = useFitPlaceholder(PLACEHOLDER[lang]);

  const trimmed = query.trim();
  useEffect(() => {
    if (!trimmed || index) return;
    let live = true;
    loadSearch()
      .then(([names, han]) => live && setIndex(buildSearchIndex(names, han)))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [trimmed, index]);

  const hits = useMemo(() => {
    const typed = [...trimmed];
    const own = typed.length === 1 ? [{ cp: typed[0].codePointAt(0)!, label: trimmed }] : [];
    const named = index && trimmed ? searchCharacters(trimmed, index, 12) : [];
    return [...own, ...named.filter((hit) => hit.cp !== own[0]?.cp)].slice(0, 12);
  }, [trimmed, index]);

  return (
    <>
      <div className="w-full max-w-xl">
        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            if (hits[0]) router.push(`/unicode/${codePoint(hits[0].cp)}`);
          }}
          className="relative"
        >
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => event.key === "Escape" && setQuery("")}
            placeholder={placeholder}
            aria-label={PLACEHOLDER[lang]}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            className="h-12 w-full border border-stone-300 bg-transparent px-4 pr-11 outline-none transition-colors placeholder:text-muted focus:border-accent dark:border-stone-700"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label={lang === "bn" ? "মুছুন" : "Clear"}
              className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center text-muted hover:text-accent"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </form>
        {trimmed && (
          <ul role="status" aria-live="polite" className="mt-4 divide-y divide-stone-200 dark:divide-stone-800">
            {hits.map((hit) => (
              <li key={hit.cp}>
                <Link href={`/unicode/${codePoint(hit.cp)}`} className="group flex items-center gap-3 py-2">
                  <span className="w-10 shrink-0 text-center text-2xl text-accent">{String.fromCodePoint(hit.cp)}</span>
                  <span className="min-w-0 flex-1 truncate text-sm group-hover:text-accent">{hit.label}</span>
                  <span className="shrink-0 font-mono text-xs text-muted">{codePoint(hit.cp)}</span>
                </Link>
              </li>
            ))}
            {!index && (
              <li className="py-2 text-sm text-muted">
                <T bn="অক্ষরের তালিকা আসছে..." en="Loading the characters..." />
              </li>
            )}
          </ul>
        )}
      </div>
      {tools && <SeeAll href="/lipi" bn="সব সরঞ্জাম দেখুন" en="See all tools" />}
    </>
  );
}
