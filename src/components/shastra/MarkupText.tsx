import { Fragment } from "react";
import { tokenize } from "@/lib/shastra/markup";

/** A segment's text with its italics, bold and line breaks, built as elements: no source HTML is injected. */
export default function MarkupText({ markup }: { markup: string }) {
  return (
    <>
      {tokenize(markup).map((token, index) => {
        if (token.kind === "break") return <br key={index} />;
        let node: React.ReactNode = token.text;
        if (token.italic) node = <i>{node}</i>;
        // Bold marks headings in the sources. Bengali never takes bold here, but these texts aren't Bengali.
        if (token.bold) node = <b className="font-semibold">{node}</b>;
        // The Sāmaveda's accent numerals in Bengali script: small, raised, and close to their syllable.
        if (token.sup) node = <sup className="ml-px text-[0.6em] leading-none">{node}</sup>;
        // Cuneiform signs restored where the tablet is broken: faded, so the line shows what's on the clay.
        if (token.lost) node = <span className="opacity-35">{node}</span>;
        return <Fragment key={index}>{node}</Fragment>;
      })}
    </>
  );
}
