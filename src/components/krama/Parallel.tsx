import type { ElementType } from "react";
import type { Bilingual } from "@/lib/krama/types";

/**
 * A text in both languages: the page's language shows, and with both languages on (ParallelToggle) its twin
 * under it. `bnClass` and `enClass` are each language's own type.
 */
export default function Parallel({
  text,
  as: Tag = "p",
  className = "",
  bnClass = "font-bengali",
  enClass = "",
}: {
  text: Bilingual;
  as?: ElementType;
  className?: string;
  bnClass?: string;
  enClass?: string;
}) {
  return (
    <div className="parallel">
      <Tag lang="bn" className={`lang-bn ${className} ${bnClass}`}>
        {text.bn}
      </Tag>
      <Tag lang="en" className={`lang-en ${className} ${enClass}`}>
        {text.en}
      </Tag>
    </div>
  );
}
