"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import T from "@/components/i18n/T";
import { useLang } from "@/components/i18n/LanguageProvider";
import { PILLARS, type Pillar } from "@/lib/site";

const bn = (text: string) => <span className="font-bengali">{text}</span>;

/**
 * The top bar's name, which opens the four pillars: the one the page is in filled, as the tabs are, each leading to
 * its home, and the ones still being built marked. On a page of প্রত্ন as a whole the name is প্রত্ন, and none is filled. It closes on a choice, a click outside or Escape.
 * On phones it also holds the bar's `links`, which don't fit beside it there.
 */
export default function PillarMenu({ current, links = [] }: { current: Pillar | null; links?: Array<{ href: string; bn: string; en: string }> }) {
  const { lang } = useLang();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((was) => !was)}
        title={lang === "bn" ? "প্রত্নের অন্য অংশ" : "Pratna's other parts"}
        className="inline-flex h-11 items-center gap-1 font-bengali text-base font-normal text-accent focus-visible:-outline-offset-2 sm:text-lg"
      >
        {/* On the narrowest phones the arrow alone, so the links still fit. */}
        <span className="max-[374px]:sr-only">{current ? PILLARS[current].bn : "প্রত্ন"}</span>
        <ChevronDown aria-hidden="true" className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <nav
          id={listId}
          aria-label={lang === "bn" ? "প্রত্নের চার অংশ" : "Pratna's four parts"}
          className="absolute left-0 top-full z-40 w-64 border border-stone-300 bg-[var(--color-ground)] text-sm dark:border-stone-700"
        >
          <ul className="divide-y divide-stone-200 dark:divide-stone-800">
            {(Object.keys(PILLARS) as Pillar[]).map((id) => {
              const pillar = PILLARS[id];
              const here = id === current;
              return (
                <li key={id}>
                  <Link
                    href={pillar.home}
                    onClick={() => setOpen(false)}
                    aria-current={here ? "page" : undefined}
                    className={`flex h-11 items-center justify-between gap-3 px-3 focus-visible:-outline-offset-2 ${
                      here ? "bg-accent text-ground" : "text-stone-700 hover:text-accent dark:text-stone-300"
                    }`}
                  >
                    <span className="text-base">
                      <T bn={bn(pillar.bn)} en={pillar.en} />
                    </span>
                    {!pillar.open && (
                      <span className={`inline-flex h-5 shrink-0 items-center border px-1.5 text-[11px] ${here ? "border-ground text-ground" : "border-accent text-accent"}`}>
                        <T bn={bn("তৈরি হচ্ছে")} en="Being built" />
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
          {links.length > 0 && (
            <ul className="border-t border-stone-300 py-1 dark:border-stone-700 sm:hidden">
              {links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} onClick={() => setOpen(false)} className="flex h-10 items-center px-3 text-stone-700 hover:text-accent focus-visible:-outline-offset-2 dark:text-stone-300">
                    <T bn={bn(link.bn)} en={link.en} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </nav>
      )}
    </div>
  );
}
