"use client";

import { useEffect, useState } from "react";
import T from "@/components/i18n/T";

export interface JumpTarget {
  id: string;
  bn: string;
  en: string;
  className?: string;
  /** Listed under the section before it in the sidebar. */
  nested?: boolean;
}

/** A target can be a folded section, which has to be open before there's anything to see. */
function openIfFolded(id: string) {
  const element = document.getElementById(id);
  if (element instanceof HTMLDetailsElement) element.open = true;
}

function useOpenFoldFromHash() {
  useEffect(() => {
    const openFromHash = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id) return;
      openIfFolded(id);
    };
    openFromHash();
    // A link to a folded section can only scroll to it once it's open.
    if (window.location.hash) document.getElementById(decodeURIComponent(window.location.hash.slice(1)))?.scrollIntoView();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, []);
}

/** The section being read: the last one whose top has passed the upper part of the screen. */
export function useCurrentTarget(targets: Array<Pick<JumpTarget, "id">>): string | undefined {
  const [current, setCurrent] = useState<string>();
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      let found: string | undefined;
      for (const target of targets) {
        const top = document.getElementById(target.id)?.getBoundingClientRect().top;
        if (top !== undefined && top <= 120) found = target.id;
      }
      // Sections at the very end can't scroll up that far, so trust the link that was followed.
      const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      const linked = decodeURIComponent(window.location.hash.slice(1));
      if (atBottom && targets.some((target) => target.id === linked)) found = linked;
      setCurrent(found);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("hashchange", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("hashchange", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [targets]);
  return current;
}

/** Stays pinned at the top while the page scrolls, for screens too narrow for the sidebar. */
export function JumpBar({ targets }: { targets: JumpTarget[] }) {
  useOpenFoldFromHash();
  return (
    <nav className="sticky top-11 z-10 -mx-4 mt-4 flex items-center gap-1 overflow-x-auto whitespace-nowrap border-b border-stone-200 bg-[var(--color-ground)] px-3 text-xs text-stone-600 [scrollbar-width:none] dark:border-stone-800 dark:text-stone-400 sm:-mx-6 sm:gap-3 sm:px-5 min-[1150px]:hidden">
      {targets.map((target) => (
        <a
          key={target.id}
          href={`#${target.id}`}
          onClick={() => openIfFolded(target.id)}
          className={`inline-flex h-9 shrink-0 items-center px-1 hover:text-accent focus-visible:-outline-offset-2 ${target.className ?? ""}`}
        >
          <T bn={target.bn} en={target.en} />
        </a>
      ))}
    </nav>
  );
}

/**
 * A contents list floating at mid-height just left of the entry, which keeps its place in the middle
 * of the page. It marks the section being read.
 */
export function JumpSidebar({ targets }: { targets: JumpTarget[] }) {
  const current = useCurrentTarget(targets);
  return (
    <nav className="fixed left-[max(0.75rem,calc(50%-35rem))] top-1/2 z-10 max-h-[80vh] w-44 -translate-y-1/2 overflow-y-auto text-sm [scrollbar-width:thin]">
      <p className="mb-2 font-bengali text-base">
        <T bn="সূচিপত্র" en="Contents" />
      </p>
      <ul className="border-l border-stone-200 dark:border-stone-800">
        {targets.map((target) => {
          const isCurrent = current === target.id;
          return (
            <li key={target.id} className={target.className}>
              <a
                href={`#${target.id}`}
                aria-current={isCurrent ? "location" : undefined}
                onClick={() => openIfFolded(target.id)}
                className={`-ml-px block border-l py-1 focus-visible:-outline-offset-2 ${target.nested ? "pl-6 text-xs" : "pl-3"} ${
                  isCurrent
                    ? "border-accent text-accent"
                    : "border-transparent text-stone-600 hover:text-accent dark:text-stone-400"
                }`}
              >
                <T bn={target.bn} en={target.en} />
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
