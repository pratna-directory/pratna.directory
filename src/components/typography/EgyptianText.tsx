import {
  EGYPTIAN_WORD_LAYOUTS,
  flattenSigns,
  mdcToQuadratLayout,
  mdcToUnicodeQuadrats,
  parseMdc,
  type QuadratLayout,
} from "@/lib/linguistics/paleography";

/** A block fits two rows of signs in the height of one line of text, so it needs extra size to stay legible. */
const BLOCK_SCALE = "1.7em";

const BOX_CLASSES: Record<Exclude<QuadratLayout["kind"], "sign">, string> = {
  stack: "inline-flex flex-col items-center justify-center",
  row: "inline-flex items-center justify-center",
  cartouche:
    "inline-flex items-center gap-[0.1em] rounded-full border border-current px-[0.3em] py-[0.1em]",
};

function Quadrat({ layout }: { layout: QuadratLayout }) {
  const style = { fontSize: `${layout.scale}em`, lineHeight: 1 };
  if (layout.kind === "sign") {
    return (
      <span className="inline-block" style={style}>
        {layout.char}
      </span>
    );
  }
  return (
    <span className={BOX_CLASSES[layout.kind]} style={style}>
      {layout.children.map((child, index) => (
        <Quadrat key={index} layout={child} />
      ))}
    </span>
  );
}

function arrangementFor(word: string, mdc?: string): string | undefined {
  if (mdc && flattenSigns(parseMdc(mdc).nodes) === word) return mdc;
  return EGYPTIAN_WORD_LAYOUTS[word];
}

/**
 * Hieroglyphs stacked into quadrat blocks, using CSS because fonts handle the Unicode format
 * controls unevenly. Words with no known arrangement stay in linear order. The controlled
 * Unicode string is kept in data-unicode for anything that needs the encoded form.
 */
export default function EgyptianText({ text, mdc }: { text: string; mdc?: string }) {
  return (
    <>
      {text.split(/(\s+)/).map((word, index) => {
        const arrangement = arrangementFor(word, mdc);
        if (!arrangement) return <span key={index}>{word}</span>;
        return (
          <span
            key={index}
            role="img"
            aria-label={arrangement}
            data-unicode={mdcToUnicodeQuadrats(arrangement)}
            className="inline-flex items-center gap-[0.12em] align-middle"
            style={{ fontSize: BLOCK_SCALE }}
          >
            {mdcToQuadratLayout(arrangement).map((layout, position) => (
              <Quadrat key={position} layout={layout} />
            ))}
          </span>
        );
      })}
    </>
  );
}
