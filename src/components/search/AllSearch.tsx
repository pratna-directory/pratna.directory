"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { useLang, type Lang } from "@/components/i18n/LanguageProvider";
import T from "@/components/i18n/T";
import { filterRows, type SearchRow } from "@/lib/search";
import { KOSHA_LIST_MEANINGS } from "@/lib/site";
import type { SearchResponse } from "@/lib/shastra/search-index";
import { useSlashFocus } from "./useSlashFocus";
import Writing from "@/components/brand/Writing";

const PLACEHOLDER: Record<Lang, string> = {
  bn: "নাম, গ্রন্থ বা অক্ষর খুঁজুন...",
  en: "Search names, texts or characters...",
};

/** How many of each pillar's results show here; the rest are on its own search. */
const SHOWN = 5;
const bn = (text: string) => <span className="font-bengali">{text}</span>;
const codePoint = (cp: number) => `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`;

/** A pillar's results, under its name, with the way to all of them. */
function Group({ title, more, children }: { title: { bn: string; en: string }; more?: { href: string; label: ReactNode }; children: ReactNode }) {
  return (
    <section className="mt-6 w-full">
      <h2 className="flex items-baseline justify-between border-b border-stone-200 pb-1 text-xs font-normal text-muted dark:border-stone-800">
        <T bn={bn(title.bn)} en={title.en} />
        {more && (
          <Link href={more.href} className="hover:text-accent">
            {more.label}
          </Link>
        )}
      </h2>
      <ul className="divide-y divide-stone-200 dark:divide-stone-800">{children}</ul>
    </section>
  );
}

/**
 * The homepage's bar with no pillar chosen: it searches them all at once and shows a few of each under its name,
 * প্রত্নশাস্ত্র's passages (from its search), প্রত্নকোষ's names (here, from the rows it already has), and, for a single
 * character typed, that character in the Unicode map. Enter opens the first one shown.
 */
export default function AllSearch({ rows }: { rows: SearchRow[] }) {
  const router = useRouter();
  const { lang } = useLang();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [shastra, setShastra] = useState<SearchResponse | null>(null);
  // From the first keystroke of a search to প্রত্নশাস্ত্র's answer, which comes from the server.
  const [searching, setSearching] = useState(false);
  useSlashFocus(inputRef);

  const trimmed = query.trim();
  const names = useMemo(() => (trimmed ? filterRows(rows, { q: trimmed, concept: "", sound: "", gender: "" }).slice(0, SHOWN) : []), [rows, trimmed]);
  // One character typed, in whatever script: it's shown as a character too.
  const characters = [...trimmed];
  const character = characters.length === 1 ? characters[0].codePointAt(0)! : null;

  // প্রত্নশাস্ত্র's search runs on the server, so it waits for a pause in the typing.
  useEffect(() => {
    if (trimmed.length < 2) {
      setShastra(null);
      setSearching(false);
      return;
    }
    setSearching(true);
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/shastra/search?q=${encodeURIComponent(trimmed)}`, { signal: controller.signal })
        .then((response) => (response.ok ? (response.json() as Promise<SearchResponse>) : null))
        .then((response) => {
          setShastra(response);
          setSearching(false);
        })
        // Cut short by the next keystroke, the next search takes over; failed, it stops.
        .catch((error: Error) => error.name !== "AbortError" && setSearching(false));
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed]);

  const passages = shastra?.hits.slice(0, SHOWN) ?? [];
  const first = passages[0]?.href ?? (names[0] ? `/entry/${names[0].slug}` : character !== null ? `/unicode/${codePoint(character)}` : null);
  const nothing = trimmed && names.length === 0 && passages.length === 0 && character === null && !searching && (trimmed.length < 2 || shastra);

  return (
    <div className="w-full max-w-xl">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          if (first) router.push(first);
        }}
        className="relative"
      >
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => event.key === "Escape" && setQuery("")}
          placeholder={PLACEHOLDER[lang]}
          aria-label={PLACEHOLDER[lang]}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          className="h-12 w-full border border-stone-300 bg-transparent px-4 pr-11 outline-none transition-colors placeholder:text-muted focus:border-accent dark:border-stone-700"
        />
        {query ? (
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
        ) : (
          <kbd aria-hidden="true" className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 font-mono text-xs text-muted">
            /
          </kbd>
        )}
      </form>

      <div role="status" aria-live="polite">
        {passages.length > 0 && (
          <Group
            title={{ bn: "প্রত্নশাস্ত্র", en: "Pratnaśāstra" }}
            more={{ href: `/shastra/search?q=${encodeURIComponent(trimmed)}`, label: <T bn="সব অংশ" en="All passages" /> }}
          >
            {passages.map((hit) => (
              <li key={hit.href}>
                <Link href={hit.href} className="group flex flex-wrap items-baseline gap-x-2 py-2">
                  <span className="text-accent group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4">
                    <T bn={bn(hit.work.bn)} en={hit.work.en} />
                  </span>
                  <span className="text-sm text-muted">
                    <T bn={bn(hit.label.bn)} en={hit.label.en} />
                  </span>
                </Link>
              </li>
            ))}
          </Group>
        )}

        {names.length > 0 && (
          <Group
            title={{ bn: "প্রত্নকোষ", en: "Pratnakoṣa" }}
            more={{ href: `/kosha?q=${encodeURIComponent(trimmed)}`, label: <T bn="সব নাম" en="All names" /> }}
          >
            {names.map((row) => (
              <li key={row.slug}>
                <Link href={`/entry/${row.slug}`} className="group flex items-baseline gap-2 py-2">
                  <span className="shrink-0 font-bengali text-xl text-accent group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4">{row.bn}</span>
                  <span className="shrink-0 italic text-stone-600 dark:text-stone-400">{row.latin}</span>
                  {KOSHA_LIST_MEANINGS && (
                    <span className="min-w-0 truncate text-sm text-muted">
                      <T bn={bn(row.glossBn)} en={row.glossEn} />
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </Group>
        )}

        {character !== null && (
          <Group title={{ bn: "অক্ষর", en: "Character" }}>
            <li>
              <Link href={`/unicode/${codePoint(character)}`} className="group flex items-center gap-3 py-2">
                <span className="text-3xl text-accent">{trimmed}</span>
                <span className="font-mono text-xs text-muted group-hover:text-accent">{codePoint(character)}</span>
              </Link>
            </li>
          </Group>
        )}

        {searching && passages.length === 0 && (
          <Writing searching size={40}>
            <T bn="খোঁজা হচ্ছে…" en="Searching…" />
          </Writing>
        )}

        {nothing && (
          <p className="mt-6 text-center text-sm text-muted">
            <T bn="কিছু মেলেনি" en="Nothing found" />
          </p>
        )}
      </div>
    </div>
  );
}
