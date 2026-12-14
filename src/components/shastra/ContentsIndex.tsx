"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import T from "@/components/i18n/T";
import { useCurrentTarget } from "@/components/entry/JumpNav";
import { useLang } from "@/components/i18n/LanguageProvider";
import { toBnDigits } from "@/lib/format";
import { matchesFilter, VIEWS, type View } from "@/lib/shastra/catalogue";

export interface IndexGroup {
  id: string;
  bn: string;
  en: string;
  count: number;
}

const BUTTON = "inline-flex h-8 shrink-0 items-center gap-1.5 border border-stone-300 px-2.5 text-sm transition-colors dark:border-stone-700";
const button = (on: boolean) => `${BUTTON} ${on ? "border-accent bg-accent text-ground" : "text-stone-600 hover:text-accent dark:text-stone-400"}`;

/**
 * The contents' controls: the views (tradition, age, language), a filter over the cards' names, and a button per
 * heading of the view, which jumps to it and is inverted while it's being read. On a phone the headings' row
 * scrolls sideways and stays under the header. The filter hides what doesn't match, in the page the server drew:
 * each card carries its folded names (data-key), each heading and shelf hides when no card in it is left.
 */
export default function ContentsIndex({ view, groups }: { view: View; groups: IndexGroup[] }) {
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState<number | null>(null);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const targets = useMemo(() => groups.map((group) => ({ id: `group-${group.id}` })), [groups]);
  const current = useCurrentTarget(targets);
  const { lang } = useLang();
  const row = useRef<HTMLElement>(null);

  // On a phone the row scrolls sideways: it brings the heading being read into sight.
  useEffect(() => {
    const nav = row.current;
    const on = nav?.querySelector<HTMLElement>("[aria-current]");
    if (!nav || !on || nav.scrollWidth <= nav.clientWidth) return;
    nav.scrollTo({ left: on.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2, behavior: "smooth" });
  }, [current]);

  useEffect(() => {
    const trimmed = query.trim();
    const cards = [...document.querySelectorAll<HTMLElement>("[data-key]")];
    let count = 0;
    for (const card of cards) {
      const on = !trimmed || matchesFilter(card.dataset.key ?? "", trimmed);
      card.hidden = !on;
      if (on) count++;
    }
    const gone = new Set<string>();
    for (const block of document.querySelectorAll<HTMLElement>("[data-block]")) {
      const any = Boolean(block.querySelector("[data-key]:not([hidden])"));
      block.hidden = !any;
      // A folded shelf opens to show what matched.
      if (trimmed && any && block instanceof HTMLDetailsElement) block.open = true;
      if (!any && block.dataset.block) gone.add(block.dataset.block);
    }
    setHidden(gone);
    setShown(trimmed ? count : null);
  }, [query]);

  return (
    // (No wrapper: the headings' row sticks only as far as its parent goes, which must be the whole list's.)
    <>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <div role="group" aria-label="View" className="flex">
          {VIEWS.map((option) => (
            <Link
              key={option.id}
              href={option.id === "tradition" ? "/shastra" : `/shastra?view=${option.id}`}
              aria-current={view === option.id ? "page" : undefined}
              className={`${button(view === option.id)} -ml-px first:ml-0`}
              scroll={false}
            >
              <T bn={option.bn} en={option.en} />
            </Link>
          ))}
        </div>
        <label className="flex min-w-[12rem] flex-1 items-center">
          <span className="sr-only">
            <T bn="তালিকায় নাম খুঁজুন" en="Find a name in the list" />
          </span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={lang === "en" ? "Find a name in the list" : "তালিকায় নাম খুঁজুন"}
            className="h-8 w-full border border-stone-300 bg-transparent px-2.5 text-sm outline-none placeholder:text-stone-400 focus:border-accent dark:border-stone-700"
          />
        </label>
      </div>
      {shown !== null && (
        <p className="mt-3 text-sm text-muted" role="status">
          {shown ? (
            <T bn={`${toBnDigits(shown)}টি গ্রন্থ মিলেছে`} en={`${shown} ${shown === 1 ? "work matches" : "works match"}`} />
          ) : (
            <>
              <T bn="কোনো গ্রন্থের নামে মেলেনি। " en="No work's name matches. " />
              <Link href={`/shastra/search?q=${encodeURIComponent(query.trim())}`} className="text-accent hover:underline">
                <T bn="গ্রন্থগুলোর ভেতরে খুঁজুন" en="Search inside the works" />
              </Link>
            </>
          )}
        </p>
      )}
      <nav ref={row} aria-label="Contents" className="sticky top-11 z-10 -mx-4 mt-3 flex gap-1 overflow-x-auto whitespace-nowrap border-b border-stone-200 bg-[var(--color-ground)] px-4 py-2 [scrollbar-width:none] dark:border-stone-800 sm:static sm:mx-0 sm:flex-wrap sm:border-0 sm:px-0 sm:py-0">
        {groups
          .filter((group) => !hidden.has(group.id))
          .map((group) => (
            <a key={group.id} href={`#group-${group.id}`} aria-current={current === `group-${group.id}` ? "location" : undefined} className={button(current === `group-${group.id}`)}>
              <T bn={group.bn} en={group.en} />
              <span className="text-xs opacity-70">
                <T bn={toBnDigits(group.count)} en={String(group.count)} />
              </span>
            </a>
          ))}
      </nav>
    </>
  );
}
