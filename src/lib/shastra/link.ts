/**
 * A passage in প্রত্নশাস্ত্র as a কোষ attestation names it (`source.shastra`): the work's slug, its chapter's ref,
 * and the number of the verse or paragraph there, as the reader's URL has them: "rigveda/1/123#4" is ঋগ্বেদ
 * 1.123.4, "quran/69#21" Quran 69:21, "tanakh/gen/17#15" Genesis 17:15. Without a number, the chapter.
 * Plain TypeScript, as the entry checks read it in the browser and in node.
 */
export interface ShastraLink {
  work: string;
  ref: string[];
  segment?: string;
}

const LINK = /^([a-z0-9-]+)((?:\/[A-Za-z0-9.-]+)+)(?:#([^\s#/]+))?$/;

export function parseShastraLink(link: string): ShastraLink | null {
  const match = LINK.exec(link.trim());
  if (!match) return null;
  return { work: match[1], ref: match[2].slice(1).split("/"), ...(match[3] ? { segment: match[3] } : {}) };
}

/** Where a link leads in the reader: the chapter's page, at the verse (whose row's id is p and its number). */
export function shastraLinkHref(link: string): string | null {
  const parsed = parseShastraLink(link);
  if (!parsed) return null;
  return `/shastra/${parsed.work}/${parsed.ref.join("/")}${parsed.segment ? `#p${parsed.segment}` : ""}`;
}
