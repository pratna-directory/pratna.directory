"use client";

import { useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { useLang } from "@/components/i18n/LanguageProvider";
import { useFitPlaceholder } from "@/components/search/useFitPlaceholder";
import { useSlashFocus } from "@/components/search/useSlashFocus";
import { ALL_CODES, type Named } from "@/lib/shastra/search-codes";

/** The search's address for a query. */
export const searchHref = (query: string) => `/shastra/search?q=${encodeURIComponent(query.trim())}`;

/**
 * প্রত্নশাস্ত্র's search bar. Typing a slash code (/mbh, /gita, /en) shows the codes that start so, with what each
 * means; ↑ ↓ choose one, Enter or Tab puts it in. `codes` adds codes of its own, such as a book's parts on the search
 * page; `initial` starts the bar with a query, such as a book's code on that book's page. On the homepage it's
 * `large`, matches প্রত্নকোষ's bar, takes `/` from anywhere on the page, and adds the codes its filters set
 * (`extra`) to what's searched.
 */
export default function ShastraSearchBar({
  initial = "",
  codes = [],
  autoFocus = false,
  placeholder,
  large = false,
  extra = [],
}: {
  initial?: string;
  codes?: Named[];
  autoFocus?: boolean;
  placeholder?: { bn: string; en: string };
  large?: boolean;
  extra?: string[];
}) {
  const router = useRouter();
  const { lang } = useLang();
  const [query, setQuery] = useState(initial);
  const [cursor, setCursor] = useState(initial.length);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  // Only the homepage's bar takes "/" from the page; elsewhere the top bar's search does.
  const slashTarget = useRef<HTMLInputElement>(null);
  useSlashFocus(large ? inputRef : slashTarget);
  const fullPlaceholder = placeholder ? placeholder[lang] : lang === "bn" ? "শব্দ বা বাক্যাংশ খুঁজুন (যেমন: অগ্নি, \"in the beginning\", /rv)..." : "Search a word or phrase (e.g. agni, \"in the beginning\", /rv)...";
  const shownPlaceholder = useFitPlaceholder(fullPlaceholder);

  // The word being typed, when it's a code: the text from the last space before the cursor.
  const start = query.lastIndexOf(" ", cursor - 1) + 1;
  const word = query.slice(start, cursor);
  const suggestions = useMemo(() => {
    if (!word.startsWith("/")) return [];
    const typed = word.slice(1).toLowerCase();
    return [...ALL_CODES, ...codes].filter((each) => each.code.startsWith(typed)).slice(0, 12);
  }, [word, codes]);
  const showing = open && suggestions.length > 0;

  const accept = (code: Named) => {
    const next = `${query.slice(0, start)}/${code.code} ${query.slice(cursor).replace(/^\S*\s?/, "")}`;
    setQuery(next);
    const at = start + code.code.length + 2;
    setCursor(at);
    setActive(0);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(at, at);
    });
  };

  return (
    <form
      role="search"
      action="/shastra/search"
      onSubmit={(event) => {
        event.preventDefault();
        if (showing) return;
        if (query.trim()) router.push(searchHref([query, ...extra.map((code) => `/${code}`)].join(" ")));
      }}
      className="relative"
    >
      <div className="flex items-stretch border border-stone-300 focus-within:border-accent dark:border-stone-700">
        <input
          ref={inputRef}
          type="text"
          name="q"
          value={query}
          autoFocus={autoFocus}
          onChange={(event) => {
            setQuery(event.target.value);
            setCursor(event.target.selectionStart ?? event.target.value.length);
            setActive(0);
            setOpen(true);
          }}
          onSelect={(event) => setCursor((event.target as HTMLInputElement).selectionStart ?? query.length)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (!showing) return;
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              setActive((current) => (current + (event.key === "ArrowDown" ? 1 : suggestions.length - 1)) % suggestions.length);
            } else if (event.key === "Enter" || event.key === "Tab") {
              event.preventDefault();
              accept(suggestions[active]);
            } else if (event.key === "Escape") setOpen(false);
          }}
          placeholder={shownPlaceholder}
          aria-label={lang === "bn" ? "প্রত্নশাস্ত্রে খুঁজুন" : "Search the scriptures"}
          role="combobox"
          aria-autocomplete="list"
          aria-controls={listId}
          aria-expanded={showing}
          aria-activedescendant={showing ? `${listId}-${active}` : undefined}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          className={`${large ? "h-12 px-4" : "h-11 px-3"} min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted`}
        />
        <button type="submit" aria-label={lang === "bn" ? "খুঁজুন" : "Search"} className={`inline-flex ${large ? "w-12" : "w-11"} shrink-0 items-center justify-center border-l border-stone-300 text-muted transition-colors hover:bg-accent hover:text-ground dark:border-stone-700`}>
          <Search className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {showing && (
        <ul id={listId} role="listbox" className="absolute inset-x-0 top-full z-20 max-h-80 overflow-y-auto border border-t-0 border-stone-300 bg-ground text-sm shadow-sm dark:border-stone-700">
          {suggestions.map((each, index) => (
            <li key={each.code} id={`${listId}-${index}`} role="option" aria-selected={index === active}>
              <button
                type="button"
                onMouseDown={(event) => {
                  event.preventDefault();
                  accept(each);
                }}
                className={`flex w-full items-baseline gap-3 px-3 py-1.5 text-left ${index === active ? "bg-accent text-ground" : "hover:text-accent"}`}
              >
                <span className="shrink-0 font-mono text-xs">/{each.code}</span>
                <span className={`truncate ${index === active ? "" : "text-muted"}`}>{each[lang]}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
