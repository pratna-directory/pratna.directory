"use client";

import ScriptText from "@/components/typography/ScriptText";
import type { ISO15924ScriptCode } from "@/types/pratnakosha";
import { cellText, characterName, formatCodePoint } from "@/lib/unicode/codepoint";
import { siteScript } from "@/lib/unicode/fonts";
import type { CharRecord, UnicodeMeta } from "@/lib/unicode/types";

/**
 * One code point as a small card: its glyph (on a dotted circle if it's a mark, as a short name if it draws
 * nothing), its code and its Unicode name. Choosing it opens its details.
 */
export default function CharacterChip({
  cp,
  record,
  meta,
  script,
  invisible = false,
  selected = false,
  onSelect,
}: {
  cp: number;
  record: CharRecord | undefined;
  meta: UnicodeMeta | null;
  /** The script to draw it in when Unicode files it as common or inherited, such as a mark's. */
  script?: string;
  /** Marks a character that draws nothing, such as ZWJ. */
  invisible?: boolean;
  selected?: boolean;
  onSelect: (cp: number) => void;
}) {
  const shown = cellText(cp, record);
  const name = meta ? characterName(cp, record, meta.namedRanges) : "";
  return (
    <button
      type="button"
      onClick={() => onSelect(cp)}
      title={name ? `${formatCodePoint(cp)} ${name}` : formatCodePoint(cp)}
      aria-pressed={selected}
      className={`flex w-[6.5rem] flex-col items-center border px-1 pb-1.5 pt-1 text-center hover:border-accent ${
        selected ? "border-accent" : invisible ? "border-dashed border-stone-400 dark:border-stone-600" : "border-stone-300 dark:border-stone-700"
      }`}
    >
      <span className="flex h-10 items-center">
        {shown.stand_in ? (
          <span className="font-mono text-xs">{shown.text}</span>
        ) : (
          <ScriptText text={shown.text} script={(siteScript(record?.s) ?? script) as ISO15924ScriptCode | undefined} size="2xl" />
        )}
      </span>
      <span className="font-mono text-[0.7rem] text-accent">{formatCodePoint(cp)}</span>
      <span className="mt-0.5 line-clamp-2 min-h-[1.6em] break-words font-mono text-[0.6rem] uppercase leading-tight text-muted">{name}</span>
    </button>
  );
}
