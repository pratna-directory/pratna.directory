"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import T from "@/components/i18n/T";
import { useCurrentTarget } from "@/components/entry/JumpNav";
import { useLang } from "@/components/i18n/LanguageProvider";
import { toBnDigits } from "@/lib/format";
import { matchesFilter } from "@/lib/shastra/catalogue";

interface Option {
  id: string;
  bn: string;
  en: string;
}

const BUTTON = "inline-flex h-8 shrink-0 items-center gap-1.5 border border-stone-300 px-2.5 text-sm transition-colors dark:border-stone-700";
const button = (on: boolean) => `${BUTTON} ${on ? "border-accent bg-accent text-ground" : "text-stone-600 hover:text-accent dark:text-stone-400"}`;

/**
 * প্রত্নক্রম's controls over the list the server drew (EpochTimeline): a filter over the events' words, a domain
 * to keep, a button that opens or closes every record, and a button per epoch, which jumps to it and is inverted
 * while it's being read. On a phone the epochs' row scrolls sideways and stays under the header.
 */
export default function KramaFilter({ domains, epochs }: { domains: Option[]; epochs: Array<Option & { count: number }> }) {
  const [query, setQuery] = useState("");
  const [domain, setDomain] = useState<string | null>(null);
  const [shown, setShown] = useState<number | null>(null);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState(false);
  const targets = useMemo(() => epochs.map((epoch) => ({ id: `epoch-${epoch.id}` })), [epochs]);
  const current = useCurrentTarget(targets);
  const { lang } = useLang();
  const row = useRef<HTMLElement>(null);

  useEffect(() => {
    const nav = row.current;
    const on = nav?.querySelector<HTMLElement>("[aria-current]");
    if (!nav || !on || nav.scrollWidth <= nav.clientWidth) return;
    nav.scrollTo({ left: on.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2, behavior: "smooth" });
  }, [current]);

  useEffect(() => {
    const trimmed = query.trim();
    let count = 0;
    for (const item of document.querySelectorAll<HTMLElement>("[data-key]")) {
      const on = (!trimmed || matchesFilter(item.dataset.key ?? "", trimmed)) && (!domain || item.dataset.domain === domain);
      item.hidden = !on;
      if (on) count++;
    }
    const gone = new Set<string>();
    for (const block of document.querySelectorAll<HTMLElement>("[data-block]")) {
      const any = Boolean(block.querySelector("[data-key]:not([hidden])"));
      block.hidden = !any;
      if (!any && block.dataset.block) gone.add(block.dataset.block);
    }
    setHidden(gone);
    setShown(trimmed || domain ? count : null);
  }, [query, domain]);

  const toggleAll = () => {
    const next = !open;
    for (const item of document.querySelectorAll<HTMLDetailsElement>("[data-krama-item]")) item.open = next;
    setOpen(next);
  };

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <label className="flex min-w-[12rem] flex-1 items-center">
          <span className="sr-only">
            <T bn="ঘটনা খুঁজুন" en="Find an event" />
          </span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={lang === "en" ? "Find an event, a place, a source" : "ঘটনা, জায়গা বা উৎস খুঁজুন"}
            className="h-8 w-full border border-stone-300 bg-transparent px-2.5 text-sm outline-none placeholder:text-stone-400 focus:border-accent dark:border-stone-700"
          />
        </label>
        <button type="button" onClick={toggleAll} aria-pressed={open} className={button(open)}>
          <T bn="সব বিবরণ খুলুন" en="Open every record" />
        </button>
      </div>
      <div role="group" aria-label={lang === "en" ? "Domain" : "ক্ষেত্র"} className="mt-2 flex flex-wrap gap-1">
        <button type="button" onClick={() => setDomain(null)} aria-pressed={!domain} className={button(!domain)}>
          <T bn="সব ক্ষেত্র" en="Every domain" />
        </button>
        {domains.map((option) => (
          <button key={option.id} type="button" onClick={() => setDomain(domain === option.id ? null : option.id)} aria-pressed={domain === option.id} className={button(domain === option.id)}>
            <T bn={option.bn} en={option.en} />
          </button>
        ))}
      </div>
      {shown !== null && (
        <p className="mt-3 text-sm text-muted" role="status">
          {shown ? (
            <T bn={`${toBnDigits(shown)}টি ঘটনা মিলেছে`} en={`${shown} ${shown === 1 ? "event matches" : "events match"}`} />
          ) : (
            <T bn="কোনো ঘটনা মেলেনি।" en="No event matches." />
          )}
        </p>
      )}
      <nav ref={row} aria-label={lang === "en" ? "Epochs" : "যুগ"} className="sticky top-11 z-10 -mx-4 mt-3 flex gap-1 overflow-x-auto whitespace-nowrap border-b border-stone-200 bg-[var(--color-ground)] px-4 py-2 [scrollbar-width:none] dark:border-stone-800 sm:static sm:mx-0 sm:flex-wrap sm:border-0 sm:px-0 sm:py-0">
        {epochs
          .filter((epoch) => !hidden.has(epoch.id))
          .map((epoch) => (
            <a key={epoch.id} href={`#epoch-${epoch.id}`} aria-current={current === `epoch-${epoch.id}` ? "location" : undefined} className={button(current === `epoch-${epoch.id}`)}>
              <T bn={epoch.bn} en={epoch.en} />
              <span className="text-xs opacity-70">
                <T bn={toBnDigits(epoch.count)} en={String(epoch.count)} />
              </span>
            </a>
          ))}
      </nav>
    </>
  );
}
