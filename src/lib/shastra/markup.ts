/**
 * The little markup the texts carry: italics, bold and line breaks from the sources, superscripts, which the reader
 * adds for the Sāmaveda's accent numerals in Bengali script (see indic.ts), and <s> around cuneiform signs restored
 * where a tablet is broken (scripts/cuneify.mts), shown faded. Everything else is dropped when
 * the texts are built, and what's kept is read here as tokens, so no source HTML ever reaches the page as HTML.
 */

export type MarkupToken = { kind: "text"; text: string; italic: boolean; bold: boolean; sup: boolean; lost: boolean } | { kind: "break" };

const TAG = /<(\/?)(i|b|br|sup|s)\s*\/?>/gi;

/** Keeps <i>, <b> and <br> in a normal form and removes any other tag. */
export function cleanMarkup(html: string): string {
  return html
    .replace(/<(\/?)(i|b|em|strong)\b[^>]*>/gi, (_, close: string, tag: string) => `<${close}${{ em: "i", strong: "b" }[tag.toLowerCase()] ?? tag.toLowerCase()}>`)
    .replace(/<br\s*\/?>/gi, "<br>")
    .replace(/<(?!\/?(?:i|b|br)>)[^>]*>/gi, "")
    .trim();
}

/** Text runs with their styles, and line breaks, from cleaned markup. */
export function tokenize(markup: string): MarkupToken[] {
  const tokens: MarkupToken[] = [];
  let italic = false;
  let bold = false;
  let sup = false;
  let lost = false;
  let at = 0;
  const push = (text: string) => {
    if (text) tokens.push({ kind: "text", text, italic, bold, sup, lost });
  };
  for (const match of markup.matchAll(TAG)) {
    push(markup.slice(at, match.index));
    at = match.index! + match[0].length;
    const tag = match[2].toLowerCase();
    if (tag === "br") tokens.push({ kind: "break" });
    else if (tag === "i") italic = !match[1];
    else if (tag === "sup") sup = !match[1];
    else if (tag === "s") lost = !match[1];
    else bold = !match[1];
  }
  push(markup.slice(at));
  return tokens;
}

/**
 * The text as the search sees it: without note marks (the sources' superscript letters, which would join the word
 * before them: "create<sup>a</sup>"), and with its lines run together.
 */
export function searchText(markup: string): string {
  return tokenize(markup)
    .map((token) => (token.kind === "break" ? " " : token.sup ? "" : token.text))
    .join("");
}

/** The text alone, for search and for counting. */
export function plainText(markup: string): string {
  return tokenize(markup)
    .map((token) => (token.kind === "text" ? token.text : "\n"))
    .join("");
}
