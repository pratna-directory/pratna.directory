import type { ReactNode } from "react";
import Link from "next/link";
import { RTL_CHARS } from "@/lib/linguistics/paleography";

/** A link to another entry. A test fails if the entry it names doesn't exist. */
export function EntryLink({ slug, children }: { slug: string; children: ReactNode }) {
  return (
    <Link href={`/entry/${slug}`} className="text-accent underline decoration-1 underline-offset-2 hover:opacity-80">
      {children}
    </Link>
  );
}

/**
 * Inline markup for prose strings from the data. Three things need it:
 * - IPA such as "(/hi.ja/)" must be set in the IPA font.
 * - Right-to-left runs must be isolated, or neighbouring runs swap places: "(ـة / ה)" would
 *   display with the Hebrew first. A slash ends a run; spaces between RTL words don't.
 * - "[[marjan|মারজান]]" links to another entry: its slug, then the text to show. Keep these
 *   out of glosses, which also go to search results and page descriptions as plain text.
 */
const IPA = String.raw`(?<=^|[\s(\[])\/[^/\s,;]+\/`;
const RTL_RUN = `[${RTL_CHARS}]+(?:\\s+[${RTL_CHARS}]+)*`;
const ENTRY_LINK = String.raw`\[\[([a-z0-9-]+)\|([^\]]+)\]\]`;
const INLINE_MARKUP = new RegExp(`(${IPA})|(${RTL_RUN})|${ENTRY_LINK}`, "gu");

export function richText(text: string): ReactNode {
  const parts: ReactNode[] = [];
  let cursor = 0;
  for (const match of text.matchAll(INLINE_MARKUP)) {
    const index = match.index;
    if (index > cursor) parts.push(text.slice(cursor, index));
    if (match[1]) {
      parts.push(
        <span key={index} className="font-ipa">
          {match[1]}
        </span>
      );
    } else if (match[2]) {
      parts.push(
        <bdi key={index} dir="rtl">
          {match[2]}
        </bdi>
      );
    } else {
      parts.push(
        <EntryLink key={index} slug={match[3]}>
          {match[4]}
        </EntryLink>
      );
    }
    cursor = index + match[0].length;
  }
  if (cursor === 0) return text;
  if (cursor < text.length) parts.push(text.slice(cursor));
  return parts;
}
