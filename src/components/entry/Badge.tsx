import type { ReactNode } from "react";
import { LABELS } from "@/lib/i18n/labels";

/** A short label set in front of the thing it describes. */
export default function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="mr-1.5 inline-block border border-accent px-1 align-middle text-xs font-normal leading-normal text-accent">
      {children}
    </span>
  );
}

/** Marks a sense as what the words literally say. Senses are listed per language, so it takes the list's own. */
export function LiteralBadge({ lang }: { lang: "bn" | "en" }) {
  return <Badge>{LABELS.badges.literal[lang]}</Badge>;
}
