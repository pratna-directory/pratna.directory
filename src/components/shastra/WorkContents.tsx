"use client";

import { Fragment, useEffect, useState } from "react";
import Link from "next/link";
import AncientGlyph from "@/components/brand/AncientGlyph";
import T from "@/components/i18n/T";
import { toBnDigits } from "@/lib/format";
import type { Bilingual, ShastraWithin } from "@/lib/shastra/types";

/** A name in the original's script: its font class and direction, and its font where that loads on demand. */
export interface Original {
  text: string;
  lang: string;
  dir: "ltr" | "rtl";
  cssClass: string;
  font?: { fontFamily: string; stylesheet: string };
}

export interface ContentsSection {
  id: string;
  title: Bilingual;
  /** Chapters with a name rather than a number, such as an introduction: [href, label]. */
  named: Array<[string, Bilingual]>;
  /** The numbered chapters' numbers; each is at `${base}/${number}`. */
  numbers: number[];
  /** A printed edition's pages (the Zohar's dafs), each linking to where it begins, rather than to a chapter of its own. */
  pages?: Array<{ number: number; href: string }>;
  /** The numbers under their divisions, each headed by its name; the first can link to a row partway down (#p13a:16). */
  parts?: Array<{ title: Bilingual; numbers: number[]; first?: string }>;
  base: string;
  /** Numbered chapters that belong to a text inside the work, such as the Gītā, by number. */
  marked?: Record<number, ShastraWithin>;
  /** The part of the work the section belongs to, such as the Tanakh's Torah, headed once over its sections. */
  group?: Bilingual;
  /** A part of that part, such as the Sutta Piṭaka's Khuddaka Nikāya, headed once under it. */
  subgroup?: Bilingual;
  /** The section's name in the original's script, with that script's font class and direction. */
  original?: Original;
  /** A section listed by name (the Qurʾān's sūras): each chapter's number, name and original name, in order. */
  list?: ContentsListItem[];
  /** In a long work, where that list is fetched from as the section is opened, and how long it is. */
  listFrom?: string;
  listCount?: number;
}

export interface ContentsListItem {
  href: string;
  /** Its number, or its numbers' range (72–81). */
  number: number | string;
  label: Bilingual;
  original?: Original;
  /** The divisions above the chapter, outermost first (Mūlapaṇṇāsa, Opammavagga), headed where they begin. */
  levels?: Bilingual[];
}

/** The texts inside a section, each with its first and last chapter numbers here, for the legend. */
function markedTexts(marked: Record<number, ShastraWithin>) {
  const texts = new Map<string, { title: Bilingual; first: number; last: number }>();
  for (const [key, within] of Object.entries(marked)) {
    const number = Number(key);
    const text = texts.get(within.id);
    if (!text) texts.set(within.id, { title: within.title, first: number, last: number });
    else {
      text.first = Math.min(text.first, number);
      text.last = Math.max(text.last, number);
    }
  }
  return [...texts.values()];
}

/**
 * A work's contents. Each section's grid of chapter numbers is drawn only once the section is opened: the
 * Mahābhārata alone has nearly two thousand chapters, which drawn at once made its page over a megabyte. A long
 * work's lists of named chapters (the Tipiṭaka's suttas) don't come with the page at all: each is fetched as its
 * section is opened. A short work opens with every section open.
 */
export default function WorkContents({ sections, openAll }: { sections: ContentsSection[]; openAll: boolean }) {
  const [open, setOpen] = useState<Set<string>>(() => new Set(openAll ? sections.map((section) => section.id) : []));
  const toggle = (id: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  // The lists fetched so far, by section; one that failed is tried again when its section is opened again.
  const [fetched, setFetched] = useState<Record<string, ContentsListItem[] | "failed">>({});
  const reopen = (id: string) => {
    if (fetched[id] === "failed" && !open.has(id))
      setFetched((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
    toggle(id);
  };
  useEffect(() => {
    for (const section of sections) {
      if (!open.has(section.id) || !section.listFrom || fetched[section.id]) continue;
      const id = section.id;
      fetch(section.listFrom)
        .then((response) => (response.ok ? (response.json() as Promise<ContentsListItem[]>) : Promise.reject(response.status)))
        .then((list) => setFetched((current) => ({ ...current, [id]: list })))
        .catch(() => setFetched((current) => ({ ...current, [id]: "failed" })));
    }
  }, [open, sections, fetched]);

  return (
    <div className="space-y-4">
      {sections.map((section, index) => {
        const isOpen = open.has(section.id);
        const got = fetched[section.id];
        const list = section.list ?? (Array.isArray(got) ? got : undefined);
        // Room for a range (৩০৮–১১৫২) where the list has one.
        const numberWidth = list?.some((each) => typeof each.number === "string") ? "w-16" : "w-8";
        const count = section.named.length + section.numbers.length + (section.pages?.length ?? 0) + (section.list?.length ?? section.listCount ?? 0);
        const newGroup = section.group && section.group.en !== sections[index - 1]?.group?.en;
        const newSubgroup = section.subgroup && (newGroup || section.subgroup.en !== sections[index - 1]?.subgroup?.en);
        return (
          <div key={section.id}>
            {newGroup && (
              <h3 className={`mb-2 border-b border-stone-200 pb-1 font-bengali text-xl font-normal dark:border-stone-800 ${index > 0 ? "mt-8" : ""}`}>
                <T bn={section.group!.bn} en={section.group!.en} />
              </h3>
            )}
            {newSubgroup && (
              <h4 className={`mb-2 font-bengali text-base font-normal text-muted ${newGroup ? "mt-3" : "mt-6"}`}>
                <T bn={section.subgroup!.bn} en={section.subgroup!.en} />
              </h4>
            )}
            <button type="button" aria-expanded={isOpen} onClick={() => reopen(section.id)} className="flex w-full items-baseline gap-2 text-left hover:text-accent">
              <span className="text-muted" aria-hidden="true">
                {isOpen ? "▾" : "▸"}
              </span>
              <span className="font-bengali text-lg">
                <T bn={section.title.bn} en={section.title.en} />
              </span>
              {section.original && (
                <span lang={section.original.lang} dir={section.original.dir} className={`${section.original.cssClass} text-lg`} style={section.original.font && { fontFamily: section.original.font.fontFamily }}>
                  {section.original.font && <link rel="stylesheet" href={section.original.font.stylesheet} precedence="default" />}
                  {section.original.text}
                </span>
              )}
              <span className="text-sm text-muted">
                <T bn={`${toBnDigits(count)}টি`} en={`${count}`} />
              </span>
            </button>
            {isOpen && (
              <div className="ml-5 mt-1">
                {section.listFrom && !list && got === "failed" && (
                  <p className="py-1.5 text-sm text-muted">
                    <T bn="তালিকা আনা গেল না; আবার খুলে দেখুন" en="The list couldn't be fetched; try opening it again" />
                  </p>
                )}
                {/* While the list is fetched, the site's mark writes itself, as the page-loading screen's does. */}
                {section.listFrom && !list && got !== "failed" && (
                  <div role="status" className="py-2">
                    <AncientGlyph state="writing" size={32} label="Loading" />
                  </div>
                )}
                {list && (
                  <ol className="divide-y divide-stone-200 dark:divide-stone-800">
                    {list.map((item, at) => {
                      // Where a division above the chapters begins (a nikāya's vagga, a nipāta), its name heads them,
                      // indented by its depth; one named as the chapter is (the Jātaka's Aṭṭhakanipāta) isn't repeated.
                      const before = list[at - 1];
                      const levels = item.levels ?? [];
                      const from = levels.findIndex((level, depth) => level.en !== before?.levels?.[depth]?.en);
                      const bare = item.label.en.replace(/\s*\(\d+\)$/, "");
                      const heads = from < 0 ? [] : levels.map((level, depth) => ({ level, depth })).slice(from).filter(({ level }) => level.en !== bare);
                      // A chapter that is itself such a division (the Jātaka's Dasakanipāta) begins one, so it's set
                      // apart as its heading would be.
                      const opens = from >= 0 && levels.slice(from).some((level) => level.en === bare);
                      return (
                        <Fragment key={item.href}>
                          {heads.map(({ level, depth }) => (
                            <li key={depth} className={`pb-1 font-bengali ${depth === 0 ? "pt-4 text-base text-accent" : "pt-3 text-sm text-muted"}`} style={{ paddingLeft: `${depth * 1.25}rem` }}>
                              <T bn={level.bn} en={level.en} />
                            </li>
                          ))}
                          <li className={opens ? "pt-3" : undefined}>
                            <Link href={item.href} className="group flex items-baseline gap-3 py-1.5">
                              <span className={`${numberWidth} shrink-0 text-right font-mono text-xs text-muted`}>
                                <T bn={toBnDigits(item.number)} en={String(item.number)} />
                              </span>
                              <span className={`min-w-0 flex-1 group-hover:text-accent ${opens ? "font-bengali text-accent" : ""}`}>
                                <T bn={item.label.bn} en={item.label.en} />
                              </span>
                              {item.original && (
                                <span lang={item.original.lang} dir={item.original.dir} className={`${item.original.cssClass} shrink-0 text-lg text-stone-600 group-hover:text-accent dark:text-stone-400`} style={item.original.font && { fontFamily: item.original.font.fontFamily }}>
                                  {item.original.font && <link rel="stylesheet" href={item.original.font.stylesheet} precedence="default" />}
                                  {item.original.text}
                                </span>
                              )}
                            </Link>
                          </li>
                        </Fragment>
                      );
                    })}
                  </ol>
                )}
                {section.named.length > 0 && (
                  <ul className="space-y-0.5">
                    {section.named.map(([href, label]) => (
                      <li key={href}>
                        <Link href={href} className="hover:text-accent">
                          <T bn={label.bn} en={label.en} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                {section.parts?.map((part) => (
                  <div key={part.title.en} className="mt-3">
                    <p className="font-bengali text-sm text-accent">
                      <T bn={part.title.bn} en={part.title.en} />
                    </p>
                    <ol className="mt-1.5 grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5 [&_a:hover]:border-accent [&_a:hover]:bg-accent [&_a:hover]:text-ground [&_a]:flex [&_a]:h-9 [&_a]:items-center [&_a]:justify-center [&_a]:border [&_a]:border-stone-300 [&_a]:text-sm [&_a]:transition-colors dark:[&_a]:border-stone-700">
                      {part.numbers.map((number, at) => (
                        <li key={number}>
                          <Link href={`${section.base}/${number}${at === 0 && part.first ? part.first : ""}`} prefetch={false}>
                            <T bn={toBnDigits(number)} en={String(number)} />
                          </Link>
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
                {section.pages && (
                  <ol className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5 [&_a:hover]:border-accent [&_a:hover]:bg-accent [&_a:hover]:text-ground [&_a]:flex [&_a]:h-9 [&_a]:items-center [&_a]:justify-center [&_a]:border [&_a]:border-stone-300 [&_a]:text-sm [&_a]:transition-colors dark:[&_a]:border-stone-700">
                    {section.pages.map((page) => (
                      <li key={page.number}>
                        <Link href={page.href} prefetch={false}>
                          <T bn={toBnDigits(page.number)} en={String(page.number)} />
                        </Link>
                      </li>
                    ))}
                  </ol>
                )}
                {!section.parts && section.numbers.length > 0 && (
                  <ol className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5 [&_a:hover]:border-accent [&_a:hover]:bg-accent [&_a:hover]:text-ground [&_a]:flex [&_a]:h-9 [&_a]:items-center [&_a]:justify-center [&_a]:border [&_a]:border-stone-300 [&_a]:text-sm [&_a]:transition-colors dark:[&_a]:border-stone-700">
                    {section.numbers.map((number) => {
                      const within = section.marked?.[number];
                      // A chapter of a text inside the work (the Gītā) is drawn in the accent, with its number there.
                      return (
                        <li key={number}>
                          <Link
                            href={`${section.base}/${number}`}
                            prefetch={false}
                            className={within ? "!border-accent text-accent" : undefined}
                            title={within ? `${within.title.en} ${within.number}${within.name ? `, ${within.name.en}` : ""}` : undefined}
                          >
                            <T bn={toBnDigits(number)} en={String(number)} />
                          </Link>
                        </li>
                      );
                    })}
                  </ol>
                )}
                {section.marked &&
                  markedTexts(section.marked).map((text) => (
                    <p key={text.title.en} className="mt-2 flex items-center gap-2 text-xs text-muted">
                      <span className="inline-block h-3 w-3 border border-accent" aria-hidden="true" />
                      <T
                        bn={`${text.title.bn}: অধ্যায় ${toBnDigits(text.first)}–${toBnDigits(text.last)}`}
                        en={`${text.title.en}: chapters ${text.first}–${text.last}`}
                      />
                    </p>
                  ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
