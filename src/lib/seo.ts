import type { Metadata } from "next";
import type { PratnakoshaEntry } from "@/types/pratnakosha";
import { FACES, KOSHA_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

/** What every page's link preview shares. A page that sets its own openGraph replaces this whole. */
export const OPEN_GRAPH = {
  siteName: SITE_NAME,
  locale: "bn_BD",
  alternateLocale: ["en_US"],
} satisfies Metadata["openGraph"];

/** A প্রত্নশাস্ত্র work's link preview, for its page and its chapters': its card (src/app/og/shastra/[work]). */
export function shastraOpenGraph(slug: string, title: string): Pick<Metadata, "openGraph"> {
  return { openGraph: { ...OPEN_GRAPH, type: "website", images: [{ url: `/og/shastra/${slug}`, width: 1200, height: 630, alt: title }] } };
}

/** A page's own address, for search engines. Left out until SITE_URL is set. */
export function canonical(path: string): Pick<Metadata, "alternates"> {
  return SITE_URL ? { alternates: { canonical: `${SITE_URL}${path}` } } : {};
}

/** Prose from the data as plain text: entry links become their label. */
function plain(text = ""): string {
  return text.replace(/\[\[[a-z0-9-]+\|([^\]]+)\]\]/g, "$1").replace(/\s+/g, " ").trim();
}

/** Ends with a full stop or দাঁড়ি, so that sentences joined after it read properly. */
function sentence(text: string, stop: string): string {
  return text && !/[।.!?]$/u.test(text) ? `${text}${stop}` : text;
}

/** Cut at a word, short enough for a search result, which shows about 160 characters. */
function shorten(text: string, limit = 300): string {
  if (text.length <= limit) return text;
  return `${text.slice(0, limit).replace(/\s+\S*$/, "")}…`;
}

/**
 * The search result text for an entry: its name, its first meaning in both languages, then the
 * English summary of where it comes from.
 */
export function entryDescription(entry: PratnakoshaEntry): string {
  const { text: bn } = entry.headword.target_script;
  const latin = entry.headword.latin_script;
  const name = latin && latin !== bn ? `${bn} (${latin})` : bn;
  const parts = [
    sentence(plain(entry.definitions.bn.lexical[0]?.gloss), "।"),
    sentence(plain(entry.definitions.en.lexical[0]?.gloss), "."),
    sentence(plain(entry.editorial_verdict.summary.en), "."),
  ].filter(Boolean);
  return parts.length ? shorten(`${name}: ${parts.join(" ")}`) : KOSHA_DESCRIPTION;
}

/** The entry described for search engines, as a term in the dictionary (schema.org). */
export function entryStructuredData(entry: PratnakoshaEntry) {
  const { headword } = entry;
  const alternateNames = [
    headword.latin_script,
    ...(headword.orthography?.variants ?? []).map((variant) => variant.text),
  ].filter((name) => name && name !== headword.target_script.text);
  return {
    "@context": "https://schema.org",
    "@type": "DefinedTerm",
    name: headword.target_script.text,
    ...(alternateNames.length && { alternateName: [...new Set(alternateNames)] }),
    description: entryDescription(entry),
    inLanguage: "bn",
    ...(SITE_URL && { url: `${SITE_URL}/entry/${entry.slug}` }),
    inDefinedTermSet: {
      "@type": "DefinedTermSet",
      name: FACES.kosha.bn,
      description: KOSHA_DESCRIPTION,
      ...(SITE_URL && { url: `${SITE_URL}${FACES.kosha.home}` }),
    },
  };
}

/** JSON for a script tag, with "<" escaped so that no text in it can close the tag. */
export function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
