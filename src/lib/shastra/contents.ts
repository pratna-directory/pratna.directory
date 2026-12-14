import { getScriptProfile } from "@/lib/scripts/registry";
import { onDemandFor } from "@/lib/fonts/onDemand";
import { chapterHref } from "@/lib/shastra/load";
import type { ShastraSection, ShastraWork } from "@/lib/shastra/types";
import type { ContentsListItem } from "@/components/shastra/WorkContents";
import type { ISO15924ScriptCode } from "@/types/pratnakosha";

/**
 * A section listed by name (the Qurʾān's sūras, the Tipiṭaka's suttas): each chapter's address, number, name,
 * name in the original's script and the divisions above it. For the contents page, inline in a short work, and
 * otherwise from /api/shastra/contents/[work]/[section] as the section is opened.
 */
export function contentsList(work: ShastraWork, section: ShastraSection): ContentsListItem[] {
  return section.chapters.map((chapter, index) => ({
    href: chapterHref(work, chapter.ref),
    // A chapter of several (SN 12.72–81, the nuns' Pd 2–8) shows its range, not its place in the section.
    number: chapter.number ?? chapter.ref.at(-1)?.match(/^\d+-\d+$/)?.[0].replace("-", "–") ?? index + 1,
    label: chapter.label,
    ...(chapter.levels ? { levels: chapter.levels } : {}),
    ...(chapter.original
      ? (() => {
          const profile = getScriptProfile(chapter.original.script as ISO15924ScriptCode);
          return { original: { text: chapter.original.text, lang: chapter.original.lang, dir: profile.direction, cssClass: profile.cssClass, font: onDemandFor(profile.code, chapter.original.font) } };
        })()
      : {}),
  }));
}
