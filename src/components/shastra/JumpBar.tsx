"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import T from "@/components/i18n/T";
import { useLang } from "@/components/i18n/LanguageProvider";
import type { JumpContents } from "@/app/api/shastra/contents/[work]/route";

const MENU = "h-8 min-w-0 cursor-pointer border border-stone-300 bg-ground px-2 text-sm text-ink hover:border-accent dark:border-stone-700";

/**
 * Over a chapter, menus to go straight to another part and chapter of the same work: choosing a part opens its
 * first chapter, choosing a chapter opens it. The work's list of chapters is fetched once, from a file built
 * ahead (/api/shastra/contents/[work]); until it comes, the menus show where the reader is.
 */
export default function JumpBar({
  work,
  current,
  section,
  label,
  sectionLabel,
}: {
  work: string;
  /** The chapter's address under the work, such as "6/23". */
  current: string;
  section: string;
  label: { bn: string; en: string };
  sectionLabel: { bn: string; en: string };
}) {
  const router = useRouter();
  const { lang } = useLang();
  const [contents, setContents] = useState<JumpContents | null>(null);

  useEffect(() => {
    let live = true;
    fetch(`/api/shastra/contents/${work}`)
      .then((reply) => (reply.ok ? reply.json() : null))
      .then((list) => live && setContents(list))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [work]);

  const go = (ref: string) => router.push(`/shastra/${work}/${ref}`);
  const sections: JumpContents = contents ?? [{ id: section, bn: sectionLabel.bn, en: sectionLabel.en, chapters: [[current, label.bn, label.en]] }];
  const here = sections.find((each) => each.id === section) ?? sections[0];
  // Chapters under divisions of their book (a nikāya's vaggas, the nipātas) are grouped by them in the menu.
  const groups: Array<{ label: string; chapters: JumpContents[number]["chapters"] }> = [];
  for (const chapter of here.chapters) {
    const group = (lang === "bn" ? chapter[3] : chapter[4]) ?? "";
    if (!groups.length || groups.at(-1)!.label !== group) groups.push({ label: group, chapters: [] });
    groups.at(-1)!.chapters.push(chapter);
  }
  const options = (chapters: JumpContents[number]["chapters"]) =>
    chapters.map(([ref, bn, en]) => (
      <option key={ref} value={ref}>
        {lang === "bn" ? bn : en}
      </option>
    ));

  return (
    <nav aria-label={lang === "bn" ? "এই গ্রন্থের অন্য অধ্যায়ে যান" : "Go to another chapter of this work"} className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-muted">
        <T bn="যান" en="Go to" />
      </span>
      {sections.length > 1 && (
        <select
          value={here.id}
          onChange={(event) => {
            const chosen = sections.find((each) => each.id === event.target.value);
            if (chosen?.chapters[0]) go(chosen.chapters[0][0]);
          }}
          aria-label={lang === "bn" ? "খণ্ড" : "Part"}
          className={`${MENU} max-w-[14rem]`}
        >
          {sections.map((each) => (
            <option key={each.id} value={each.id}>
              {each[lang]}
            </option>
          ))}
        </select>
      )}
      <select value={current} onChange={(event) => go(event.target.value)} aria-label={lang === "bn" ? "অধ্যায়" : "Chapter"} className={`${MENU} max-w-[16rem]`}>
        {groups.map((group, index) =>
          group.label ? (
            <optgroup key={`${index}-${group.label}`} label={group.label}>
              {options(group.chapters)}
            </optgroup>
          ) : (
            options(group.chapters)
          )
        )}
      </select>
    </nav>
  );
}
